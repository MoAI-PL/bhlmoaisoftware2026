import Foundation
import Network

// Szczebel 3: skrzynka śladów online.
// Gdy telefon złapie internet, wysyła swoje ślady i pyta o hashe bliskich.
// Serwer dostaje tylko wpisy z hashami, sekret i imiona zostają w telefonie.
@MainActor
final class OnlineBox: ObservableObject {
    // adres ustawiamy po wdrożeniu na Render
    static let serverURL = URL(string: "https://odnalezieni-skrzynka.onrender.com")!

    static let uploadLimit = 1000
    static let lookupLimit = 6000
    // w trybie demo pytamy o okna 30 s tylko z ostatnich 2 h, żeby zmieścić się w limicie
    static let demoLookbackSeconds = 2 * 3600
    static let autoSyncEverySeconds: TimeInterval = 120

    struct SyncSummary {
        var uploaded: Int
        var found: Int
        var added: Int
    }

    @Published private(set) var isOnline = false
    @Published private(set) var isSyncing = false
    @Published private(set) var lastSync: Date?
    @Published private(set) var lastError: String?

    // do Diagnostyki
    var onLog: ((String) -> Void)?
    // wywoływane, gdy z serwera przyszły nowe wpisy
    var onNewSightings: (([Sighting]) -> Void)?

    private let store: SightingStore
    private let followed: () -> [FollowedPerson]
    private let demoMode: () -> Bool
    private let session: URLSession
    private let monitor = NWPathMonitor()
    private var timer: Timer?

    init(
        store: SightingStore,
        followed: @escaping () -> [FollowedPerson],
        demoMode: @escaping () -> Bool
    ) {
        self.store = store
        self.followed = followed
        self.demoMode = demoMode
        let config = URLSessionConfiguration.ephemeral
        // darmowy Render usypia serwer, pierwsze żądanie potrafi trwać pół minuty
        config.timeoutIntervalForRequest = 60
        config.waitsForConnectivity = false
        self.session = URLSession(configuration: config)
    }

    func start() {
        monitor.pathUpdateHandler = { [weak self] path in
            let online = path.status == .satisfied
            Task { @MainActor in self?.setOnline(online) }
        }
        monitor.start(queue: DispatchQueue(label: "pl.moai.odnalezieni.network"))
        timer = Timer.scheduledTimer(withTimeInterval: Self.autoSyncEverySeconds, repeats: true) { [weak self] _ in
            Task { @MainActor in
                guard let self, self.isOnline else { return }
                await self.sync()
            }
        }
    }

    func stop() {
        monitor.cancel()
        timer?.invalidate()
        timer = nil
    }

    private func setOnline(_ online: Bool) {
        let wasOnline = isOnline
        isOnline = online
        guard online != wasOnline else { return }
        onLog?(online ? "Internet dostępny, synchronizuję ze skrzynką" : "Brak internetu, skrzynka online niedostępna")
        if online {
            Task { await sync() }
        }
    }

    // Przycisk „Sprawdź online” i automat. Najpierw wysyłka, potem pytanie o bliskich.
    @discardableResult
    func sync() async -> SyncSummary? {
        guard !isSyncing else { return nil }
        isSyncing = true
        defer { isSyncing = false }

        do {
            let uploaded = try await upload()
            let found = try await lookup()
            let result = store.merge(found)
            if !result.added.isEmpty || !result.improved.isEmpty {
                onNewSightings?(result.added + result.improved)
            }
            lastSync = Date()
            lastError = nil
            let summary = SyncSummary(uploaded: uploaded, found: found.count, added: result.added.count + result.improved.count)
            onLog?("Skrzynka: wysłano \(summary.uploaded), znaleziono \(summary.found), nowych \(summary.added)")
            return summary
        } catch {
            lastError = error.localizedDescription
            onLog?("Skrzynka: błąd, \(error.localizedDescription)")
            return nil
        }
    }

    // Przekazanie do skrzynki liczy się jak skok, tak samo jak batch w siatce
    private func upload() async throws -> Int {
        // własny wybór zamiast store.batches, bo paczka w siatce ma limit 200, a skrzynka przyjmuje 1000
        let now = Clock.now
        let toSend: [Sighting] = store.book.newestFirst()
            .filter { $0.expiresAt > now && $0.hops < Proto.maxHops }
            .prefix(Self.uploadLimit)
            .map { item in
                var copy = item
                copy.hops += 1
                return copy
            }
        guard !toSend.isEmpty else { return 0 }
        let _: UploadResponse = try await post("sightings", body: UploadRequest(sightings: toSend))
        return toSend.count
    }

    private func lookup() async throws -> [Sighting] {
        let ids = lookupIds()
        guard !ids.isEmpty else { return [] }
        let response: LookupResponse = try await post("lookup", body: LookupRequest(beaconIds: ids))
        return response.sightings.compactMap(\.value)
    }

    // Hashe bliskich: okna 900 s z 48 h, w trybie demo także okna 30 s z ostatnich 2 h, plus tokeny ratownika
    private func lookupIds(now: Int = Clock.now) -> [String] {
        var ids = Set<String>()
        for person in followed() {
            if let base64 = person.secretBase64, let secret = CryptoEngine.secret(fromBase64URL: base64) {
                ids.formUnion(CryptoEngine.beaconIds(
                    secret: secret,
                    from: now - Proto.matchHistorySeconds,
                    to: now + Proto.windowSeconds,
                    windowSeconds: Proto.windowSeconds
                ))
                if demoMode() {
                    ids.formUnion(CryptoEngine.beaconIds(
                        secret: secret,
                        from: now - Self.demoLookbackSeconds,
                        to: now + Proto.demoWindowSeconds,
                        windowSeconds: Proto.demoWindowSeconds
                    ))
                }
            }
            if let tokens = person.rescueTokens, person.expiresAt.map({ $0 > now }) ?? true {
                ids.formUnion(tokens)
            }
        }
        return Array(ids.prefix(Self.lookupLimit))
    }

    private func post<Body: Encodable, Response: Decodable>(_ path: String, body: Body) async throws -> Response {
        var request = URLRequest(url: Self.serverURL.appendingPathComponent(path))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(body)

        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw OnlineBoxError.badResponse }
        guard (200..<300).contains(http.statusCode) else { throw OnlineBoxError.status(http.statusCode) }
        return try JSONDecoder().decode(Response.self, from: data)
    }
}

enum OnlineBoxError: LocalizedError {
    case badResponse
    case status(Int)

    var errorDescription: String? {
        switch self {
        case .badResponse: return "serwer nie odpowiedział poprawnie"
        case .status(let code): return "serwer zwrócił kod \(code)"
        }
    }
}

private struct UploadRequest: Encodable {
    let sightings: [Sighting]
}

private struct UploadResponse: Decodable {
    let saved: Int
    let duplicates: Int
    let rejected: Int
}

private struct LookupRequest: Encodable {
    let beaconIds: [String]
}

private struct LookupResponse: Decodable {
    let sightings: [Lossy<Sighting>]
}
