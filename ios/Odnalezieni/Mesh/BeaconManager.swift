import CoreBluetooth
import Foundation

// Nadaje rotujący UUID 0DA1… i zapisuje cudze beacony jako wpisy „widziałem”.
// iOS nie pozwala reklamować własnych danych producenta, więc hash siedzi w UUID serwisu.
// Używać z głównego wątku.
final class BeaconManager: NSObject, ObservableObject {
    @Published private(set) var isAdvertising = false
    @Published private(set) var isScanning = false
    @Published private(set) var bluetoothState: CBManagerState = .unknown
    @Published private(set) var currentBeaconIdHex: String?
    @Published private(set) var nearbyCount = 0

    // Ustawia koordynator. Zmiana sekretu albo trybu demo wchodzi przy najbliższym sprawdzeniu okna.
    var secret: Data?
    var demoMode = false

    // Nowy wpis w bazie po własnym wykryciu, np. żeby wysłać digest do peerów
    var onNewSighting: ((Sighting) -> Void)?
    var onLog: ((String) -> Void)?

    private let store: SightingStore
    private let location: LocationManager

    private var peripheral: CBPeripheralManager?
    private var central: CBCentralManager?
    private var windowTimer: Timer?

    // beaconIdHex → kiedy ostatnio zapisany (najwyżej raz na 60 s)
    private var lastSaved: [String: Date] = [:]
    // beaconIdHex → kiedy ostatnio słyszany, do licznika „telefony obok”
    private var lastHeard: [String: Date] = [:]

    // beaconIdHex → wygładzone RSSI i czas ostatniego odczytu, do ekranu „Szukaj w pobliżu”
    private(set) var liveSignal: [String: (rssi: Double, at: Date)] = [:]

    private let saveInterval: TimeInterval = 60
    private let nearbyWindow: TimeInterval = 30

    init(store: SightingStore, location: LocationManager) {
        self.store = store
        self.location = location
        super.init()
    }

    func start() {
        if peripheral == nil {
            peripheral = CBPeripheralManager(delegate: self, queue: nil)
        }
        if central == nil {
            central = CBCentralManager(delegate: self, queue: nil)
        }
        windowTimer?.invalidate()
        windowTimer = Timer.scheduledTimer(withTimeInterval: 5, repeats: true) { [weak self] _ in
            self?.tick()
        }
    }

    func stop() {
        windowTimer?.invalidate()
        windowTimer = nil
        peripheral?.stopAdvertising()
        central?.stopScan()
        isAdvertising = false
        isScanning = false
    }

    // Wymusza natychmiastowe sprawdzenie okna, np. po przełączeniu trybu demo
    func refresh() {
        tick()
    }

    // MARK: - Nadawanie

    private func expectedBeaconIdHex(now: Int) -> String? {
        guard let secret = secret else { return nil }
        return CryptoEngine.currentBeaconIdHex(secret: secret, now: now, demo: demoMode)
    }

    private func tick() {
        updateNearby()
        guard let peripheral = peripheral, peripheral.state == .poweredOn else { return }
        let expected = expectedBeaconIdHex(now: Clock.now)
        if expected != currentBeaconIdHex || (expected != nil && !peripheral.isAdvertising) {
            restartAdvertising()
        }
    }

    private func restartAdvertising() {
        guard let peripheral = peripheral, peripheral.state == .poweredOn else { return }
        peripheral.stopAdvertising()
        isAdvertising = false

        guard let hex = expectedBeaconIdHex(now: Clock.now),
              let uuid = CryptoEngine.beaconUUID(beaconIdHex: hex) else {
            currentBeaconIdHex = nil
            return
        }
        currentBeaconIdHex = hex
        peripheral.startAdvertising([
            CBAdvertisementDataServiceUUIDsKey: [CBUUID(nsuuid: uuid)],
            CBAdvertisementDataLocalNameKey: "ODN",
        ])
    }

    // MARK: - Skanowanie

    private func startScanning() {
        guard let central = central, central.state == .poweredOn else { return }
        central.scanForPeripherals(
            withServices: nil,
            options: [CBCentralManagerScanOptionAllowDuplicatesKey: true]
        )
        isScanning = true
        onLog?("Skanuję Bluetooth")
    }

    private func handleAdvertisement(_ data: [String: Any], rssi: NSNumber) {
        var uuids = data[CBAdvertisementDataServiceUUIDsKey] as? [CBUUID] ?? []
        uuids += data[CBAdvertisementDataOverflowServiceUUIDsKey] as? [CBUUID] ?? []

        for uuid in uuids where uuid.data.count == 16 {
            guard let hex = CryptoEngine.beaconIdHex(fromUUIDString: uuid.uuidString) else { continue }
            if hex == currentBeaconIdHex { continue }
            heard(beaconIdHex: hex, rssi: rssi.doubleValue)
        }
    }

    private func heard(beaconIdHex hex: String, rssi: Double) {
        // 127 to „brak odczytu” w CoreBluetooth
        guard rssi < 0 else { return }
        let now = Date()
        lastHeard[hex] = now
        // średnia krocząca, bo pojedyncze odczyty RSSI skaczą o kilka dBm
        if let prev = liveSignal[hex], now.timeIntervalSince(prev.at) < 5 {
            liveSignal[hex] = (prev.rssi * 0.7 + rssi * 0.3, now)
        } else {
            liveSignal[hex] = (rssi, now)
        }

        if let last = lastSaved[hex], now.timeIntervalSince(last) < saveInterval { return }
        lastSaved[hex] = now

        let fix = location.currentFix
        let sighting = Sighting.make(
            beaconIdHex: hex,
            seenAt: Int(now.timeIntervalSince1970),
            lat: fix.lat,
            lon: fix.lon,
            accuracyM: fix.accuracyM,
            rssi: rssi.rounded(),
            hops: 0
        )

        let label = Labels.distance(meters: sighting.distanceMeters)
        onLog?("Odebrano \(CryptoEngine.beaconUUIDString(beaconIdHex: hex)), \(Int(rssi)) dBm, \(label)")

        if let saved = store.addOwn(sighting) {
            if fix.accuracyM < 0 { onLog?("Wpis zapisany bez pozycji GPS") }
            onNewSighting?(saved)
        }
        updateNearby()
    }

    private func updateNearby() {
        let now = Date()
        lastHeard = lastHeard.filter { now.timeIntervalSince($0.value) < nearbyWindow }
        lastSaved = lastSaved.filter { now.timeIntervalSince($0.value) < saveInterval }
        liveSignal = liveSignal.filter { now.timeIntervalSince($0.value.at) < nearbyWindow }
        if nearbyCount != lastHeard.count { nearbyCount = lastHeard.count }
    }

    private func describe(_ state: CBManagerState) -> String {
        switch state {
        case .poweredOn: return "włączony"
        case .poweredOff: return "wyłączony"
        case .unauthorized: return "brak zgody"
        case .unsupported: return "nieobsługiwany"
        case .resetting: return "restart"
        default: return "nieznany"
        }
    }
}

// MARK: - CBPeripheralManagerDelegate

extension BeaconManager: CBPeripheralManagerDelegate {
    func peripheralManagerDidUpdateState(_ peripheral: CBPeripheralManager) {
        bluetoothState = peripheral.state
        if peripheral.state == .poweredOn {
            restartAdvertising()
        } else {
            isAdvertising = false
            onLog?("Bluetooth (nadawanie): \(describe(peripheral.state))")
        }
    }

    func peripheralManagerDidStartAdvertising(_ peripheral: CBPeripheralManager, error: Error?) {
        if let error = error {
            isAdvertising = false
            onLog?("Błąd nadawania: \(error.localizedDescription)")
            return
        }
        isAdvertising = true
        if let hex = currentBeaconIdHex {
            onLog?("Nadaję \(CryptoEngine.beaconUUIDString(beaconIdHex: hex))")
        }
    }
}

// MARK: - CBCentralManagerDelegate

extension BeaconManager: CBCentralManagerDelegate {
    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        bluetoothState = central.state
        if central.state == .poweredOn {
            startScanning()
        } else {
            isScanning = false
            onLog?("Bluetooth (skanowanie): \(describe(central.state))")
        }
    }

    func centralManager(
        _ central: CBCentralManager,
        didDiscover peripheral: CBPeripheral,
        advertisementData: [String: Any],
        rssi RSSI: NSNumber
    ) {
        handleAdvertisement(advertisementData, rssi: RSSI)
    }
}
