import Foundation
import MultipeerConnectivity

// Szczebel 1 drabiny: telefon ↔ telefon przez Multipeer (Bluetooth i Wi-Fi bez routera).
// Wymiana: digest → batch → done, wiadomości JSON jak w docs/protokol.md.
enum MeshEvent {
    case peerFound(String)
    case peerLost(String)
    case connected(String)
    case disconnected(String)
    case sent(to: String, sightings: Int)
    case received(from: String, added: [Sighting], improved: Int, rejected: Int)
    case exchangeDone(String)
    case error(String)
}

final class MeshSyncManager: NSObject, ObservableObject {
    static let serviceType = "odnalezieni-msh"

    @Published private(set) var isRunning = false
    @Published private(set) var connectedPeers: [String] = []
    @Published private(set) var nearbyPeers: [String] = []
    @Published private(set) var exchangeCount = 0
    @Published private(set) var lastExchangeAt: Date?

    // Wołane na głównym wątku; koordynator robi z tego logi, toasty i wibracje
    var onEvent: ((MeshEvent) -> Void)?

    let myName: String

    private let store: SightingStore
    private let myPeer: MCPeerID
    private let session: MCSession
    private let advertiser: MCNearbyServiceAdvertiser
    private let browser: MCNearbyServiceBrowser

    private var nearby: [String: MCPeerID] = [:]
    private var invited: Set<String> = []
    private var sentDone: Set<String> = []
    private var gotDone: Set<String> = []
    // Id, o które ostatnio prosiliśmy danego peera swoim digestem; ten sam brak nie wywołuje drugiej prośby
    private var lastAsked: [String: Set<String>] = [:]
    // Peery, z którymi w bieżącej wymianie przeszedł choć jeden wpis
    private var moved: Set<String> = []
    // Zmiany z jednej sekundy idą jednym digestem; nil, gdy nic nie czeka
    private var pendingExcluded: Set<String>?
    static let broadcastDelay: TimeInterval = 1

    init(store: SightingStore) {
        self.store = store
        // losowa nazwa, nigdy nazwa telefonu
        let hex = String(UInt16.random(in: .min ... .max), radix: 16)
        myName = "w-" + String(repeating: "0", count: 4 - hex.count) + hex
        myPeer = MCPeerID(displayName: myName)
        session = MCSession(peer: myPeer, securityIdentity: nil, encryptionPreference: .required)
        advertiser = MCNearbyServiceAdvertiser(peer: myPeer, discoveryInfo: nil, serviceType: Self.serviceType)
        browser = MCNearbyServiceBrowser(peer: myPeer, serviceType: Self.serviceType)
        super.init()
        session.delegate = self
        advertiser.delegate = self
        browser.delegate = self
    }

    func start() {
        guard !isRunning else { return }
        advertiser.startAdvertisingPeer()
        browser.startBrowsingForPeers()
        isRunning = true
    }

    func stop() {
        advertiser.stopAdvertisingPeer()
        browser.stopBrowsingForPeers()
        session.disconnect()
        nearby.removeAll()
        invited.removeAll()
        resetExchanges()
        refreshPeers()
        isRunning = false
    }

    // Po nowym własnym wykryciu BLE albo po nowych wpisach od kogoś innego.
    // Wywołania z jednej sekundy łączą się w jeden digest do każdego telefonu.
    func broadcastDigest(except excluded: String? = nil) {
        let skip: Set<String> = excluded.map { Set([$0]) } ?? Set()
        if let waiting = pendingExcluded {
            // pomijamy tylko telefon, który był źródłem wszystkich zebranych zmian
            pendingExcluded = waiting.intersection(skip)
            return
        }
        pendingExcluded = skip
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.broadcastDelay) { [weak self] in
            guard let self, let skipNow = self.pendingExcluded else { return }
            self.pendingExcluded = nil
            for peer in self.session.connectedPeers where !skipNow.contains(peer.displayName) {
                self.sendDigest(to: peer)
            }
        }
    }

    // MARK: - Wymiana

    private func sendDigest(to peer: MCPeerID) {
        sentDone.remove(peer.displayName)
        gotDone.remove(peer.displayName)
        send(.digest(ids: store.digest()), to: peer)
    }

    private func handle(_ message: SyncMessage, from peer: MCPeerID) {
        let name = peer.displayName
        switch message {
        case .digest(let ids):
            // Swoim digestem odpowiadamy tylko wtedy, gdy tamci mają wpisy, których nam brakuje,
            // i nie prosiliśmy już o dokładnie te same. Zgodne bazy milkną, więc nie ma pętli,
            // nawet gdy jakiegoś wpisu nie da się przesłać (np. hops >= 10).
            let missing = Set(ids.filter { store.book.byId[$0] == nil })
            if missing.isEmpty {
                lastAsked[name] = nil
            } else if missing != lastAsked[name] {
                lastAsked[name] = missing
                sendDigest(to: peer)
            }
            let batches = store.batches(theirIds: ids)
            for batch in batches {
                send(.batch(sightings: batch), to: peer)
            }
            let total = batches.reduce(0) { $0 + $1.count }
            if total > 0 {
                moved.insert(name)
                emit(.sent(to: name, sightings: total))
            }
            send(.done, to: peer)
            sentDone.insert(name)
            finishIfDone(name)

        case .batch(let sightings):
            let result = store.merge(sightings)
            emit(.received(from: name, added: result.added, improved: result.improved.count, rejected: result.rejected.count))
            if result.changed {
                moved.insert(name)
                // nowe ślady idą dalej do pozostałych połączonych telefonów
                broadcastDigest(except: name)
            }

        case .done:
            gotDone.insert(name)
            finishIfDone(name)
        }
    }

    private func finishIfDone(_ name: String) {
        guard sentDone.contains(name), gotDone.contains(name) else { return }
        sentDone.remove(name)
        gotDone.remove(name)
        // licznik rośnie tylko za wymiany, w których coś przeszło
        guard moved.remove(name) != nil else { return }
        exchangeCount += 1
        lastExchangeAt = Date()
        emit(.exchangeDone(name))
    }

    private func send(_ message: SyncMessage, to peer: MCPeerID) {
        do {
            try session.send(message.encoded(), toPeers: [peer], with: .reliable)
        } catch {
            emit(.error("wysyłka do \(peer.displayName): \(error.localizedDescription)"))
        }
    }

    // MARK: - Łączenie

    // Zaprasza tylko węzeł o mniejszej nazwie, więc dwa telefony nie zapraszają się nawzajem
    private func inviteIfNeeded(_ peer: MCPeerID) {
        let name = peer.displayName
        guard myName < name,
              !invited.contains(name),
              !session.connectedPeers.contains(peer) else { return }
        invited.insert(name)
        browser.invitePeer(peer, to: session, withContext: nil, timeout: 15)
    }

    private func resetExchanges(for name: String? = nil) {
        if let name = name {
            sentDone.remove(name)
            gotDone.remove(name)
            lastAsked[name] = nil
            moved.remove(name)
        } else {
            sentDone.removeAll()
            gotDone.removeAll()
            lastAsked.removeAll()
            moved.removeAll()
        }
    }

    private func refreshPeers() {
        connectedPeers = session.connectedPeers.map(\.displayName).sorted()
        nearbyPeers = nearby.keys.sorted()
    }

    private func emit(_ event: MeshEvent) {
        onEvent?(event)
    }
}

// Delegaty Multipeer działają na wątkach w tle, a baza i UI na głównym
extension MeshSyncManager: MCSessionDelegate {
    func session(_ session: MCSession, peer peerID: MCPeerID, didChange state: MCSessionState) {
        DispatchQueue.main.async {
            let name = peerID.displayName
            switch state {
            case .connected:
                self.invited.remove(name)
                self.refreshPeers()
                self.lastAsked[name] = nil
                self.emit(.connected(name))
                // obie strony zaczynają od digestu
                self.sendDigest(to: peerID)
            case .notConnected:
                self.invited.remove(name)
                self.resetExchanges(for: name)
                self.refreshPeers()
                self.emit(.disconnected(name))
                // telefon dalej obok? spróbuj jeszcze raz za chwilę
                DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
                    if self.isRunning, let peer = self.nearby[name] { self.inviteIfNeeded(peer) }
                }
            case .connecting:
                break
            @unknown default:
                break
            }
        }
    }

    func session(_ session: MCSession, didReceive data: Data, fromPeer peerID: MCPeerID) {
        DispatchQueue.main.async {
            guard let message = SyncMessage.decode(data) else {
                self.emit(.error("nieczytelna wiadomość od \(peerID.displayName)"))
                return
            }
            self.handle(message, from: peerID)
        }
    }

    func session(_ session: MCSession, didReceive stream: InputStream, withName streamName: String, fromPeer peerID: MCPeerID) {}

    func session(_ session: MCSession, didStartReceivingResourceWithName resourceName: String, fromPeer peerID: MCPeerID, with progress: Progress) {}

    func session(_ session: MCSession, didFinishReceivingResourceWithName resourceName: String, fromPeer peerID: MCPeerID, at localURL: URL?, withError error: Error?) {}
}

extension MeshSyncManager: MCNearbyServiceAdvertiserDelegate {
    func advertiser(_ advertiser: MCNearbyServiceAdvertiser, didReceiveInvitationFromPeer peerID: MCPeerID, withContext context: Data?, invitationHandler: @escaping (Bool, MCSession?) -> Void) {
        // zaproszenia przyjmujemy automatycznie, sesja i tak jest szyfrowana
        DispatchQueue.main.async {
            invitationHandler(true, self.session)
        }
    }

    func advertiser(_ advertiser: MCNearbyServiceAdvertiser, didNotStartAdvertisingPeer error: Error) {
        DispatchQueue.main.async {
            self.emit(.error("nadawanie Multipeer: \(error.localizedDescription)"))
        }
    }
}

extension MeshSyncManager: MCNearbyServiceBrowserDelegate {
    func browser(_ browser: MCNearbyServiceBrowser, foundPeer peerID: MCPeerID, withDiscoveryInfo info: [String: String]?) {
        DispatchQueue.main.async {
            let name = peerID.displayName
            guard name != self.myName else { return }
            let isNew = self.nearby[name] == nil
            self.nearby[name] = peerID
            self.refreshPeers()
            if isNew { self.emit(.peerFound(name)) }
            self.inviteIfNeeded(peerID)
        }
    }

    func browser(_ browser: MCNearbyServiceBrowser, lostPeer peerID: MCPeerID) {
        DispatchQueue.main.async {
            let name = peerID.displayName
            guard self.nearby.removeValue(forKey: name) != nil else { return }
            self.invited.remove(name)
            self.refreshPeers()
            self.emit(.peerLost(name))
        }
    }

    func browser(_ browser: MCNearbyServiceBrowser, didNotStartBrowsingForPeers error: Error) {
        DispatchQueue.main.async {
            self.emit(.error("szukanie Multipeer: \(error.localizedDescription)"))
        }
    }
}
