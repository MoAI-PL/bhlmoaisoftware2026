import CoreBluetooth
import Foundation

// Szczebel 2 drabiny: ta sama wymiana digest → batch → done przez czysty Bluetooth (GATT),
// gdy Wi-Fi jest wyłączone albo Multipeer zawiedzie.
// Każdy telefon jest serwerem GATT i centralą. Łączy się centrala o mniejszym beaconIdHex.
// Używać z głównego wątku.
final class GattSyncManager: NSObject, ObservableObject {
    static let serviceUUID = CBUUID(string: "6F646E31-0000-4000-8000-000000000001")
    static let rxUUID = CBUUID(string: "6F646E31-0000-4000-8000-000000000002")
    static let txUUID = CBUUID(string: "6F646E31-0000-4000-8000-000000000003")

    static let connectTimeout: TimeInterval = 15

    @Published private(set) var isRunning = false
    @Published private(set) var activeLinks = 0
    @Published private(set) var exchangeCount = 0
    @Published private(set) var lastExchangeAt: Date?

    // Ustawia koordynator
    var myBeaconIdHex: () -> String? = { nil }
    var demoMode = false
    var onEvent: ((MeshEvent) -> Void)?
    // Nowe wpisy z GATT, np. żeby puścić je dalej przez Multipeer
    var onNewSightings: (([Sighting]) -> Void)?

    private let store: SightingStore
    private var peripheralManager: CBPeripheralManager?
    private var centralManager: CBCentralManager?
    private var txCharacteristic: CBMutableCharacteristic?
    private var serviceAdded = false
    private var nextMsgId: UInt8 = 0

    // Jedna wymiana z jednym telefonem, w którąkolwiek stronę
    private final class Link {
        let name: String
        let reassembler = Reassembler()
        var sentDone = false
        var gotDone = false
        // czy w tej wymianie przeszedł choć jeden wpis
        var moved = false
        var finished: Bool { sentDone && gotDone }

        // tylko gdy my jesteśmy centralą
        var peripheral: CBPeripheral?
        var rx: CBCharacteristic?
        var writeQueue: [Data] = []
        var writing = false
        var frameSize = 20

        // tylko gdy my jesteśmy peryferium
        var central: CBCentral?

        init(name: String) {
            self.name = name
        }
    }

    private var outgoing: [UUID: Link] = [:]
    private var incoming: [UUID: Link] = [:]
    // najwcześniejsza pora kolejnego połączenia z danym telefonem
    private var nextAttempt: [UUID: Date] = [:]
    // błędy z rzędu, do wydłużania przerwy
    private var failures: [UUID: Int] = [:]
    private var notifyQueue: [(central: CBCentral, frame: Data)] = []

    // Po błędzie albo gdy coś przeszło: krótko, bo może być więcej do wymiany
    private var shortRetry: TimeInterval { demoMode ? 10 : 120 }
    // Po pustej wymianie: dłużej, żeby nie łączyć się w kółko i nie jeść baterii
    private var quietRetry: TimeInterval { demoMode ? 30 : 300 }
    // Górna granica przerwy przy błędach z rzędu
    private var maxRetry: TimeInterval { demoMode ? 60 : 600 }

    private func retryDelay(after link: Link, id: UUID) -> TimeInterval {
        if !link.finished {
            let n = (failures[id] ?? 0) + 1
            failures[id] = n
            // 10 s, 20 s, 40 s… do granicy
            return min(shortRetry * pow(2, Double(min(n, 8) - 1)), maxRetry)
        }
        failures[id] = nil
        return link.moved ? shortRetry : quietRetry
    }

    init(store: SightingStore) {
        self.store = store
        super.init()
    }

    func start() {
        if peripheralManager == nil {
            peripheralManager = CBPeripheralManager(delegate: self, queue: nil)
        }
        if centralManager == nil {
            centralManager = CBCentralManager(delegate: self, queue: nil)
        }
        isRunning = true
    }

    func stop() {
        centralManager?.stopScan()
        for link in outgoing.values {
            if let p = link.peripheral { centralManager?.cancelPeripheralConnection(p) }
        }
        outgoing.removeAll()
        incoming.removeAll()
        notifyQueue.removeAll()
        updateCounts()
        isRunning = false
    }

    private static func shortName(_ id: UUID) -> String {
        "ble-" + id.uuidString.prefix(4).lowercased()
    }

    private func updateCounts() {
        activeLinks = outgoing.count + incoming.count
    }

    private func emit(_ event: MeshEvent) {
        onEvent?(event)
    }

    // MARK: - Wymiana (wspólna dla obu ról)

    private func handle(_ message: SyncMessage, on link: Link) {
        switch message {
        case .digest(let ids):
            let batches = store.batches(theirIds: ids)
            for batch in batches { send(.batch(sightings: batch), on: link) }
            let total = batches.reduce(0) { $0 + $1.count }
            if total > 0 {
                link.moved = true
                emit(.sent(to: link.name, sightings: total))
            }
            send(.done, on: link)
            link.sentDone = true
            finishIfDone(link)

        case .batch(let sightings):
            let result = store.merge(sightings)
            emit(.received(from: link.name, added: result.added, improved: result.improved.count, rejected: result.rejected.count))
            if result.changed {
                link.moved = true
                onNewSightings?(result.added + result.improved)
            }

        case .done:
            link.gotDone = true
            finishIfDone(link)
        }
    }

    private func finishIfDone(_ link: Link) {
        guard link.finished else { return }
        // licznik i log tylko za wymiany, w których coś przeszło, jak w Multipeer
        if link.moved {
            exchangeCount += 1
            lastExchangeAt = Date()
            emit(.exchangeDone(link.name))
        }
        // centrala rozłącza się, gdy wyśle ostatnią ramkę
        pumpWrites(link)
    }

    private func send(_ message: SyncMessage, on link: Link) {
        nextMsgId &+= 1
        let payload = message.encoded()
        if let central = link.central {
            for frame in Framing.split(msgId: nextMsgId, payload: payload, frameSize: central.maximumUpdateValueLength) {
                notifyQueue.append((central, frame))
            }
            pumpNotifications()
        } else {
            link.writeQueue += Framing.split(msgId: nextMsgId, payload: payload, frameSize: link.frameSize)
            pumpWrites(link)
        }
    }

    private func receive(_ frame: Data, on link: Link) {
        guard let data = link.reassembler.push(frame) else { return }
        guard let message = SyncMessage.decode(data) else {
            emit(.error("nieczytelna wiadomość GATT od \(link.name)"))
            return
        }
        handle(message, on: link)
    }

    // MARK: - Rola centrali: zapis ramek do rx, odbiór z tx

    private func pumpWrites(_ link: Link) {
        guard let peripheral = link.peripheral, !link.writing else { return }
        guard let rx = link.rx, !link.writeQueue.isEmpty else {
            if link.finished { centralManager?.cancelPeripheralConnection(peripheral) }
            return
        }
        link.writing = true
        peripheral.writeValue(link.writeQueue.removeFirst(), for: rx, type: .withResponse)
    }

    private func connectIfNeeded(_ peripheral: CBPeripheral, theirHex: String) {
        guard let mine = myBeaconIdHex(), mine < theirHex else { return }
        let id = peripheral.identifier
        guard outgoing[id] == nil, incoming[id] == nil else { return }
        if let next = nextAttempt[id], Date() < next { return }

        let link = Link(name: Self.shortName(id))
        link.peripheral = peripheral
        outgoing[id] = link
        updateCounts()
        peripheral.delegate = self
        centralManager?.connect(peripheral, options: nil)

        // po 15 s rozłączamy niezależnie od wyniku
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.connectTimeout) { [weak self] in
            guard let self = self, self.outgoing[id] === link else { return }
            if !link.finished { self.emit(.error("GATT \(link.name): koniec czasu")) }
            self.centralManager?.cancelPeripheralConnection(peripheral)
            self.dropOutgoing(id)
        }
    }

    private func dropOutgoing(_ id: UUID) {
        guard let link = outgoing.removeValue(forKey: id) else { return }
        nextAttempt[id] = Date().addingTimeInterval(retryDelay(after: link, id: id))
        updateCounts()
    }

    private func outgoingLink(for peripheral: CBPeripheral) -> Link? {
        outgoing[peripheral.identifier]
    }

    // MARK: - Rola peryferium: powiadomienia na tx

    private func pumpNotifications() {
        guard let manager = peripheralManager, let tx = txCharacteristic else { return }
        while let next = notifyQueue.first {
            // false = kolejka systemu pełna, czekamy na peripheralManagerIsReady
            guard manager.updateValue(next.frame, for: tx, onSubscribedCentrals: [next.central]) else { return }
            notifyQueue.removeFirst()
        }
    }

    private func addServiceIfNeeded() {
        guard let manager = peripheralManager, manager.state == .poweredOn, !serviceAdded else { return }
        let rx = CBMutableCharacteristic(type: Self.rxUUID, properties: [.write], value: nil, permissions: [.writeable])
        let tx = CBMutableCharacteristic(type: Self.txUUID, properties: [.notify], value: nil, permissions: [.readable])
        let service = CBMutableService(type: Self.serviceUUID, primary: true)
        service.characteristics = [rx, tx]
        txCharacteristic = tx
        serviceAdded = true
        // serwisu nie reklamujemy, druga strona odkrywa go po połączeniu
        manager.add(service)
    }

    private func incomingLink(for central: CBCentral) -> Link {
        if let link = incoming[central.identifier] { return link }
        let link = Link(name: Self.shortName(central.identifier))
        link.central = central
        incoming[central.identifier] = link
        updateCounts()
        return link
    }
}

// MARK: - CBCentralManagerDelegate

extension GattSyncManager: CBCentralManagerDelegate {
    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        guard central.state == .poweredOn else {
            outgoing.removeAll()
            updateCounts()
            return
        }
        central.scanForPeripherals(withServices: nil, options: [CBCentralManagerScanOptionAllowDuplicatesKey: true])
    }

    func centralManager(_ central: CBCentralManager, didDiscover peripheral: CBPeripheral, advertisementData: [String: Any], rssi RSSI: NSNumber) {
        var uuids = advertisementData[CBAdvertisementDataServiceUUIDsKey] as? [CBUUID] ?? []
        uuids += advertisementData[CBAdvertisementDataOverflowServiceUUIDsKey] as? [CBUUID] ?? []
        for uuid in uuids where uuid.data.count == 16 {
            if let hex = CryptoEngine.beaconIdHex(fromUUIDString: uuid.uuidString) {
                connectIfNeeded(peripheral, theirHex: hex)
                return
            }
        }
    }

    func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
        guard let link = outgoingLink(for: peripheral) else { return }
        emit(.connected(link.name))
        // wszystkie serwisy, żeby w Diagnostyce było widać, co druga strona wystawia
        peripheral.discoverServices(nil)
    }

    func centralManager(_ central: CBCentralManager, didFailToConnect peripheral: CBPeripheral, error: Error?) {
        if let link = outgoingLink(for: peripheral) {
            emit(.error("GATT \(link.name): nie połączono \(error?.localizedDescription ?? "")"))
        }
        dropOutgoing(peripheral.identifier)
    }

    func centralManager(_ central: CBCentralManager, didDisconnectPeripheral peripheral: CBPeripheral, error: Error?) {
        if let link = outgoingLink(for: peripheral) { emit(.disconnected(link.name)) }
        dropOutgoing(peripheral.identifier)
    }
}

// MARK: - CBPeripheralDelegate (my jako centrala)

extension GattSyncManager: CBPeripheralDelegate {
    func peripheral(_ peripheral: CBPeripheral, didDiscoverServices error: Error?) {
        guard let service = peripheral.services?.first(where: { $0.uuid == Self.serviceUUID }) else {
            if let link = outgoingLink(for: peripheral) {
                let seen = (peripheral.services ?? []).map(\.uuid.uuidString).joined(separator: ", ")
                let reason = error.map { " (\($0.localizedDescription))" } ?? ""
                emit(.error("GATT \(link.name): brak serwisu Odnalezieni\(reason), widać: \(seen.isEmpty ? "nic" : seen)"))
            }
            centralManager?.cancelPeripheralConnection(peripheral)
            return
        }
        peripheral.discoverCharacteristics([Self.rxUUID, Self.txUUID], for: service)
    }

    func peripheral(_ peripheral: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
        guard let link = outgoingLink(for: peripheral) else { return }
        let characteristics = service.characteristics ?? []
        link.rx = characteristics.first { $0.uuid == Self.rxUUID }
        guard link.rx != nil, let tx = characteristics.first(where: { $0.uuid == Self.txUUID }) else {
            emit(.error("GATT \(link.name): brak charakterystyk"))
            centralManager?.cancelPeripheralConnection(peripheral)
            return
        }
        link.frameSize = peripheral.maximumWriteValueLength(for: .withResponse)
        peripheral.setNotifyValue(true, for: tx)
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateNotificationStateFor characteristic: CBCharacteristic, error: Error?) {
        guard let link = outgoingLink(for: peripheral), characteristic.uuid == Self.txUUID else { return }
        guard characteristic.isNotifying, error == nil else {
            emit(.error("GATT \(link.name): brak subskrypcji"))
            centralManager?.cancelPeripheralConnection(peripheral)
            return
        }
        send(.digest(ids: store.digest()), on: link)
    }

    func peripheral(_ peripheral: CBPeripheral, didWriteValueFor characteristic: CBCharacteristic, error: Error?) {
        guard let link = outgoingLink(for: peripheral) else { return }
        link.writing = false
        if let error = error {
            emit(.error("GATT \(link.name): zapis \(error.localizedDescription)"))
            centralManager?.cancelPeripheralConnection(peripheral)
            return
        }
        pumpWrites(link)
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateValueFor characteristic: CBCharacteristic, error: Error?) {
        guard let link = outgoingLink(for: peripheral), characteristic.uuid == Self.txUUID, let value = characteristic.value else { return }
        receive(value, on: link)
    }
}

// MARK: - CBPeripheralManagerDelegate (my jako peryferium)

extension GattSyncManager: CBPeripheralManagerDelegate {
    func peripheralManagerDidUpdateState(_ peripheral: CBPeripheralManager) {
        if peripheral.state == .poweredOn {
            addServiceIfNeeded()
        } else {
            emit(.error("GATT: Bluetooth serwera w stanie \(peripheral.state.rawValue)"))
            serviceAdded = false
            txCharacteristic = nil
            incoming.removeAll()
            notifyQueue.removeAll()
            updateCounts()
        }
    }

    func peripheralManager(_ peripheral: CBPeripheralManager, didAdd service: CBService, error: Error?) {
        if let error = error {
            serviceAdded = false
            emit(.error("GATT: serwis nie dodany \(error.localizedDescription)"))
        } else {
            // w logu: „Połączono z serwerem GATT (gotowy)”
            emit(.connected("serwerem GATT (gotowy)"))
        }
    }

    func peripheralManager(_ peripheral: CBPeripheralManager, central: CBCentral, didSubscribeTo characteristic: CBCharacteristic) {
        guard characteristic.uuid == Self.txUUID else { return }
        // nowa subskrypcja to nowa wymiana, stary stan wyrzucamy
        incoming[central.identifier] = nil
        let link = incomingLink(for: central)
        emit(.connected(link.name))
        send(.digest(ids: store.digest()), on: link)
    }

    func peripheralManager(_ peripheral: CBPeripheralManager, central: CBCentral, didUnsubscribeFrom characteristic: CBCharacteristic) {
        guard let link = incoming.removeValue(forKey: central.identifier) else { return }
        notifyQueue.removeAll { $0.central.identifier == central.identifier }
        updateCounts()
        emit(.disconnected(link.name))
    }

    func peripheralManager(_ peripheral: CBPeripheralManager, didReceiveWrite requests: [CBATTRequest]) {
        for request in requests where request.characteristic.uuid == Self.rxUUID {
            guard let value = request.value else { continue }
            receive(value, on: incomingLink(for: request.central))
        }
        if let first = requests.first {
            peripheral.respond(to: first, withResult: .success)
        }
    }

    func peripheralManagerIsReady(toUpdateSubscribers peripheral: CBPeripheralManager) {
        pumpNotifications()
    }
}
