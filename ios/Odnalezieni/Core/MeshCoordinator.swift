import Combine
import Foundation
import UIKit

// Jedno miejsce, które spina bazę, GPS, beacon BLE, Multipeer i skrzynkę online.
// Widoki biorą stąd stan, logi do Diagnostyki i toasty trybu demo.
@MainActor
final class MeshCoordinator: ObservableObject {

    struct LogEntry: Identifiable {
        enum Kind { case info, beacon, mesh, error }

        let id = UUID()
        let date: Date
        let kind: Kind
        let text: String
    }

    struct Toast: Identifiable, Equatable {
        let id = UUID()
        let title: String
        let subtitle: String?
    }

    static let logLimit = 100
    // dłuższe tło niż tyle sekund traktujemy jak zerwane połączenia
    static let shortBackgroundSeconds: TimeInterval = 5

    @Published private(set) var profile: MeProfile
    @Published private(set) var followed: [FollowedPerson]
    @Published private(set) var log: [LogEntry] = []
    @Published var toast: Toast?
    // ostatni status wysłany przyciskiem „Daj znać bliskim”: co i kiedy
    @Published private(set) var lastSentStatus: (status: PersonStatus, at: Int)?

    let store: SightingStore
    let location: LocationManager
    let beacon: BeaconManager
    let mesh: MeshSyncManager
    let gatt: GattSyncManager
    let online: OnlineBox

    private var started = false
    private var cancellables = Set<AnyCancellable>()
    private var toastTask: Task<Void, Never>?
    private var matchTimer: Timer?
    // id osoby → jej hashe z ostatnich 48 h, przeliczane co okno
    private var matchIndex: [String: Set<String>] = [:]
    private var matchIndexWindow = -1
    private var backgroundSince: Date?

    init() {
        let store = SightingStore()
        let location = LocationManager()
        let profile = Self.loadProfile()
        let followed = Self.loadFollowed()

        self.store = store
        self.location = location
        self.profile = profile
        self.followed = followed
        self.beacon = BeaconManager(store: store, location: location)
        self.mesh = MeshSyncManager(store: store)
        self.gatt = GattSyncManager(store: store)

        // OnlineBox pyta o bliskich i tryb demo w chwili synchronizacji
        var followedProvider: () -> [FollowedPerson] = { [] }
        var demoProvider: () -> Bool = { false }
        self.online = OnlineBox(store: store, followed: { followedProvider() }, demoMode: { demoProvider() })
        followedProvider = { [weak self] in self?.followed ?? [] }
        demoProvider = { [weak self] in self?.profile.demoMode ?? false }

        beacon.secret = profile.secret
        beacon.demoMode = profile.demoMode

        wireCallbacks()
        forwardChanges()
    }

    // MARK: - Start

    func start() {
        guard !started else { return }
        started = true
        addLog(.info, "Start, peer \(mesh.myName), w bazie \(store.count) wpisów")
        location.start()
        beacon.start()
        mesh.start()
        gatt.start()
        online.start()
        applyDemoMode()
        rebuildMatchIndex(force: true)
        matchTimer = Timer.scheduledTimer(withTimeInterval: 10, repeats: true) { [weak self] _ in
            Task { @MainActor in self?.rebuildMatchIndex(force: false) }
        }
        observeAppLifecycle()
    }

    // MARK: - Tło i powrót do apki

    // iOS wstrzymuje Bluetooth, Multipeer i GPS, gdy apka idzie w tło (blokada ekranu, inna apka).
    // Po powrocie nic nie wznawia ich samo, więc robimy to tutaj.
    private func observeAppLifecycle() {
        let center = NotificationCenter.default
        center.publisher(for: UIApplication.didEnterBackgroundNotification)
            .receive(on: RunLoop.main)
            .sink { [weak self] _ in Task { @MainActor in self?.wentToBackground() } }
            .store(in: &cancellables)
        center.publisher(for: UIApplication.willEnterForegroundNotification)
            .receive(on: RunLoop.main)
            .sink { [weak self] _ in Task { @MainActor in self?.resumeAfterBackground() } }
            .store(in: &cancellables)
    }

    private func wentToBackground() {
        backgroundSince = Date()
        addLog(.info, "Apka w tle: iOS wstrzymuje Bluetooth i Multipeer")
    }

    func resumeAfterBackground() {
        guard started else { return }
        let seconds = backgroundSince.map { Date().timeIntervalSince($0) } ?? 0
        backgroundSince = nil

        // applyDemoMode odświeża beacon: nadawanie wraca, jeśli iOS je zatrzymał.
        // Skanowanie CoreBluetooth wznawia się samo po powrocie na pierwszy plan.
        applyDemoMode()
        rebuildMatchIndex(force: true)

        // Krótkie wyjście (Centrum sterowania, zrzut ekranu) nie zrywa połączeń, więc ich nie ruszamy
        let shortBreak = seconds <= Self.shortBackgroundSeconds
        if shortBreak && !mesh.connectedPeers.isEmpty {
            addLog(.info, "Powrót do apki po \(Int(seconds)) s, połączenia zostają")
            return
        }

        addLog(.info, "Powrót do apki po \(Int(seconds)) s: wznawiam Bluetooth, Multipeer i GPS")
        location.resume()
        // Multipeer po tle zostaje z zerwaną sesją i wyłączonym wyszukiwaniem, więc startujemy od nowa
        mesh.stop()
        mesh.start()
        if online.isOnline { syncOnline() }
    }

    // MARK: - Profil i tryb demo

    var demoMode: Bool { profile.demoMode }

    func setDemoMode(_ on: Bool) {
        guard profile.demoMode != on else { return }
        profile.demoMode = on
        saveProfile()
        applyDemoMode()
        rebuildMatchIndex(force: true)
        addLog(.info, on ? "Tryb demo włączony, okno 30 s" : "Tryb demo wyłączony, okno 15 min")
    }

    func setDisplayName(_ name: String) {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        profile.displayName = trimmed
        saveProfile()
    }

    private func applyDemoMode() {
        beacon.demoMode = profile.demoMode
        beacon.refresh()
        gatt.demoMode = profile.demoMode
        // iOS ogranicza Bluetooth po wygaszeniu ekranu, więc w demo ekran nie gaśnie
        UIApplication.shared.isIdleTimerDisabled = profile.demoMode
    }

    // Kod QR, który dajemy bliskim
    var myQrPayload: QrPayload {
        .person(name: profile.displayName, secret: profile.secretBase64)
    }

    // MARK: - Bliscy

    enum AddResult {
        case added
        case updated
        // token pominięty, bo osoba jest już dodana z kodu QR (sekret obejmuje każdy token)
        case alreadyFollowed(name: String)
    }

    @discardableResult
    func addFollowed(_ person: FollowedPerson) -> AddResult {
        let now = Clock.now
        let newIds = Self.knownIds(of: person, now: now)

        // osoba z sekretem obejmuje wszystkie swoje tokeny, więc stare tokeny tej osoby są zbędne
        if person.secretBase64 != nil {
            let dropped = followed.filter { $0.secretBase64 == nil && !newIds.isDisjoint(with: $0.rescueTokens ?? []) }
            followed.removeAll { old in dropped.contains { $0.id == old.id } }
        }

        // ta sama osoba już jest: podmieniamy ją w tym samym miejscu listy
        if let index = followed.firstIndex(where: { $0.id == person.id || Self.isSamePerson($0, person, newIds: newIds, now: now) }) {
            let old = followed[index]
            if old.secretBase64 != nil && person.secretBase64 == nil {
                addLog(.info, "\(old.name) już jest w Bliskich, token pominięty")
                return .alreadyFollowed(name: old.name)
            }
            followed[index] = Self.merged(old, person)
            addLog(.info, "Zaktualizowano bliską osobę: \(person.name)")
            saveFollowed()
            rebuildMatchIndex(force: true)
            return .updated
        }
        followed.append(person)
        addLog(.info, "Dodano bliską osobę: \(person.name)")
        saveFollowed()
        rebuildMatchIndex(force: true)
        return .added
    }

    // Hashe, po których rozpoznajemy osobę: z sekretu albo z tokenu (demo daje oba rozmiary okna)
    private static func knownIds(of person: FollowedPerson, now: Int) -> Set<String> {
        var ids = Set(person.rescueTokens ?? [])
        if let base64 = person.secretBase64, let secret = CryptoEngine.secret(fromBase64URL: base64) {
            ids.formUnion(CryptoEngine.candidateBeaconIds(secret: secret, now: now, demo: true))
        }
        return ids
    }

    private static func isSamePerson(_ old: FollowedPerson, _ new: FollowedPerson, newIds: Set<String>, now: Int) -> Bool {
        if let a = old.secretBase64, let b = new.secretBase64 { return a == b }
        return !knownIds(of: old, now: now).isDisjoint(with: newIds)
    }

    // Sekret wygrywa z tokenem; dwa tokeny tej samej osoby łączymy w jeden
    private static func merged(_ old: FollowedPerson, _ new: FollowedPerson) -> FollowedPerson {
        if new.secretBase64 != nil { return FollowedPerson(id: old.id, name: new.name, secretBase64: new.secretBase64) }
        var person = old
        person.name = new.name
        person.rescueTokens = Array(Set(old.rescueTokens ?? []).union(new.rescueTokens ?? [])).sorted()
        person.expiresAt = max(old.expiresAt ?? 0, new.expiresAt ?? 0)
        return person
    }

    // Osoby dodane tylko z tokenu znikają, gdy token wygaśnie, bo nie da się ich już rozpoznać
    private func removeExpiredTokens() {
        let now = Clock.now
        let expired = followed.filter { $0.secretBase64 == nil && ($0.expiresAt ?? .max) <= now }
        guard !expired.isEmpty else { return }
        followed.removeAll { person in expired.contains { $0.id == person.id } }
        saveFollowed()
        for person in expired { addLog(.info, "Token ratownika wygasł, usunięto: \(person.name)") }
    }

    func removeFollowed(id: String) {
        followed.removeAll { $0.id == id }
        saveFollowed()
        rebuildMatchIndex(force: true)
    }

    func latestSighting(for person: FollowedPerson) -> Sighting? {
        if let ids = matchIndex[person.id] {
            return store.book.latest(matching: ids)
        }
        return store.latest(for: person, demo: profile.demoMode)
    }

    // Najświeższy ślad z pozycją GPS, do mapy i prowadzenia do miejsca.
    // Najnowszy ślad bywa bez GPS, a starszy z pozycją nadal pomaga w szukaniu.
    func latestLocatedSighting(for person: FollowedPerson) -> Sighting? {
        guard let ids = matchIndex[person.id] else {
            return latestSighting(for: person).flatMap { $0.hasLocation ? $0 : nil }
        }
        return store.book.byId.values
            .filter { ids.contains($0.beaconIdHex) && $0.hasLocation }
            .max { ($0.seenAt, -$0.hops) < ($1.seenAt, -$1.hops) }
    }

    // Najświeższy status, który osoba wysłała sama (może być starszy niż ostatnie „widziano”)
    func latestStatus(for person: FollowedPerson) -> Sighting? {
        guard let ids = matchIndex[person.id] else { return nil }
        return store.book.latest(matching: ids, withStatusOnly: true)
    }

    // Sygnał osoby słyszany teraz bezpośrednio przez ten telefon, do „Szukaj w pobliżu”.
    // nil, gdy od 10 s nic nie słychać.
    func liveSignal(for person: FollowedPerson) -> (meters: Double, rssi: Double, secondsAgo: Double)? {
        guard let ids = matchIndex[person.id] else { return nil }
        let now = Date()
        let heard = beacon.liveSignal
            .filter { ids.contains($0.key) && now.timeIntervalSince($0.value.at) < 10 }
            .max { $0.value.at < $1.value.at }
        guard let signal = heard?.value else { return nil }
        return (CryptoEngine.distanceMeters(rssi: signal.rssi), signal.rssi, now.timeIntervalSince(signal.at))
    }

    // „Daj znać bliskim”: wpis z moim bieżącym hashem, moją pozycją i statusem.
    // Idzie siatką jak każdy ślad, więc po drodze nikt nie wie, czyj to status.
    @discardableResult
    func sendStatus(_ status: PersonStatus) -> Bool {
        guard let hex = beacon.currentBeaconIdHex else {
            addLog(.error, "Status nie wysłany: beacon jeszcze nie nadaje")
            showToast("Nie wysłano", "Włącz Bluetooth i spróbuj za chwilę", haptic: .error)
            return false
        }
        let fix = location.currentFix
        let now = Clock.now
        let sighting = Sighting.make(
            beaconIdHex: hex,
            seenAt: now,
            lat: fix.lat,
            lon: fix.lon,
            accuracyM: fix.accuracyM,
            rssi: -40,
            status: status
        )
        guard store.addOwn(sighting) != nil else {
            // ten sam status w tej samej minucie ma to samo id i już jest w bazie
            showToast("Już wysłane", "Ten status poszedł przed chwilą")
            return true
        }
        lastSentStatus = (status, now)
        addLog(.info, "Wysłano status „\(status.buttonTitle)” #\(hex.prefix(4))")
        showToast("Status wysłany", "Pójdzie do bliskich przez telefony obok")
        mesh.broadcastDigest()
        if online.isOnline { syncOnline() }
        return true
    }

    func statusText(for person: FollowedPerson) -> String {
        Labels.status(latestSighting(for: person), now: Clock.now)
    }

    private func rebuildMatchIndex(force: Bool) {
        removeExpiredTokens()
        let window = CryptoEngine.windowIndex(unixSeconds: Clock.now, windowSeconds: Proto.windowSeconds(demo: profile.demoMode))
        guard force || window != matchIndexWindow else { return }
        matchIndexWindow = window
        let now = Clock.now
        var index: [String: Set<String>] = [:]
        for person in followed {
            index[person.id] = person.beaconIds(now: now, demo: profile.demoMode)
        }
        matchIndex = index
    }

    private func followedMatching(_ sightings: [Sighting]) -> [(FollowedPerson, Sighting)] {
        var found: [(FollowedPerson, Sighting)] = []
        for person in followed {
            guard let ids = matchIndex[person.id] else { continue }
            let hits = sightings.filter { ids.contains($0.beaconIdHex) }
            if let best = hits.max(by: { $0.seenAt < $1.seenAt }) {
                found.append((person, best))
            }
        }
        return found
    }

    // MARK: - Przyciski Diagnostyki

    // Wpis z losowym hashem, żeby sprawdzić wymianę bez drugiego beaconu
    func addTestSighting() {
        let hex = Hex.string(CryptoEngine.randomSecret().prefix(Proto.beaconIdBytes))
        let fix = location.currentFix
        let sighting = Sighting.make(
            beaconIdHex: hex,
            seenAt: Clock.now,
            lat: fix.lat,
            lon: fix.lon,
            accuracyM: fix.accuracyM,
            rssi: -60
        )
        if store.addOwn(sighting) != nil {
            addLog(.info, "Testowy wpis #\(hex.prefix(4)) zapisany")
            mesh.broadcastDigest()
        }
    }

    func clearStore() {
        store.clear()
        addLog(.info, "Baza wyczyszczona")
    }

    func checkVectors() -> [VectorCheckResult] {
        var results = CryptoEngine.checkBundledVectors()
        if let url = Bundle.main.url(forResource: "vectors", withExtension: "json"),
           let data = try? Data(contentsOf: url) {
            results += Framing.checkVectors(data)
        }
        let failed = results.filter { !$0.ok }.count
        addLog(failed == 0 ? .info : .error, "Wektory testowe: \(results.count - failed)/\(results.count) zgodnych")
        return results
    }

    func syncOnline() {
        Task { await online.sync() }
    }

    // MARK: - Log i toasty

    func addLog(_ kind: LogEntry.Kind, _ text: String) {
        log.insert(LogEntry(date: Date(), kind: kind, text: text), at: 0)
        if log.count > Self.logLimit {
            log.removeLast(log.count - Self.logLimit)
        }
    }

    // Toasty i wibracje tylko w trybie demo, żeby nie przeszkadzać na co dzień
    private func showToast(_ title: String, _ subtitle: String? = nil, haptic: UINotificationFeedbackGenerator.FeedbackType = .success) {
        guard profile.demoMode else { return }
        toast = Toast(title: title, subtitle: subtitle)
        UINotificationFeedbackGenerator().notificationOccurred(haptic)
        toastTask?.cancel()
        toastTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 4_000_000_000)
            guard !Task.isCancelled else { return }
            self?.toast = nil
        }
    }

    // MARK: - Spięcie modułów

    private func wireCallbacks() {
        location.onLog = { [weak self] in self?.addLog(.info, $0) }

        beacon.onLog = { [weak self] in self?.addLog(.beacon, $0) }
        beacon.onNewSighting = { [weak self] sighting in
            guard let self else { return }
            let label = Labels.distance(meters: sighting.distanceMeters)
            self.showToast("Zapisano anonimowy ślad #\(sighting.beaconIdHex.prefix(4))", label)
            self.notifyIfFollowed([sighting])
            // po każdym własnym wykryciu nowy digest do połączonych telefonów
            self.mesh.broadcastDigest()
        }

        mesh.onEvent = { [weak self] event in self?.handle(event) }

        // szczebel 2: czysty Bluetooth, te same zdarzenia co Multipeer
        gatt.myBeaconIdHex = { [weak self] in self?.beacon.currentBeaconIdHex }
        gatt.onEvent = { [weak self] event in self?.handle(event) }
        gatt.onNewSightings = { [weak self] _ in self?.mesh.broadcastDigest() }

        online.onLog = { [weak self] in self?.addLog(.info, $0) }
        online.onNewSightings = { [weak self] sightings in
            guard let self else { return }
            self.showToast("Skrzynka online: \(sightings.count) nowych śladów")
            self.notifyIfFollowed(sightings)
            self.mesh.broadcastDigest()
        }
    }

    private func handle(_ event: MeshEvent) {
        switch event {
        case .peerFound(let name):
            addLog(.mesh, "Telefon w zasięgu: \(name)")
        case .peerLost(let name):
            addLog(.mesh, "Telefon poza zasięgiem: \(name)")
        case .connected(let name):
            addLog(.mesh, "Połączono z \(name)")
        case .disconnected(let name):
            addLog(.mesh, "Rozłączono z \(name)")
        case .sent(let name, let count):
            addLog(.mesh, "Wysłano \(count) śladów do \(name)")
        case .received(let name, let added, let improved, let rejected):
            var text = "Od \(name): nowych \(added.count)"
            if improved > 0 { text += ", krótsza droga \(improved)" }
            if rejected > 0 { text += ", odrzuconych \(rejected)" }
            addLog(.mesh, text)
            if !added.isEmpty {
                showToast("Wymiana śladów", "\(added.count) nowych od \(name)")
                notifyIfFollowed(added)
            }
        case .exchangeDone(let name):
            addLog(.mesh, "Wymiana z \(name) zakończona, w bazie \(store.count)")
        case .error(let text):
            addLog(.error, "Błąd: \(text)")
        }
    }

    private func notifyIfFollowed(_ sightings: [Sighting]) {
        for (person, sighting) in followedMatching(sightings) {
            // status od samej osoby ma pierwszeństwo przed zwykłym „widziano” z tej samej paczki
            let ids = matchIndex[person.id] ?? []
            let statusHit = sightings
                .filter { ids.contains($0.beaconIdHex) && $0.status != nil }
                .max { $0.seenAt < $1.seenAt }
            let shown = statusHit ?? sighting
            let text = Labels.status(shown, now: Clock.now)
            addLog(.info, "\(person.name): \(text)")
            showToast(person.name, text, haptic: shown.status?.isUrgent == true ? .warning : .success)
        }
    }

    // Zmiany w modułach odświeżają widoki, które obserwują koordynatora
    private func forwardChanges() {
        let publishers: [ObservableObjectPublisher] = [
            store.objectWillChange,
            location.objectWillChange,
            beacon.objectWillChange,
            mesh.objectWillChange,
            online.objectWillChange,
        ]
        for publisher in publishers {
            publisher
                .receive(on: RunLoop.main)
                .sink { [weak self] _ in self?.objectWillChange.send() }
                .store(in: &cancellables)
        }
    }

    // MARK: - Zapis profilu i bliskich

    private static var documents: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    }

    private static var profileURL: URL { documents.appendingPathComponent("profile.json") }
    private static var followedURL: URL { documents.appendingPathComponent("followed.json") }

    private static func loadProfile() -> MeProfile {
        if let data = try? Data(contentsOf: profileURL),
           let profile = try? JSONDecoder().decode(MeProfile.self, from: data),
           profile.secret != nil {
            return profile
        }
        let profile = MeProfile.create(displayName: "Ja")
        if let data = try? JSONEncoder().encode(profile) {
            try? data.write(to: profileURL, options: [.atomic, .completeFileProtection])
        }
        return profile
    }

    private static func loadFollowed() -> [FollowedPerson] {
        guard let data = try? Data(contentsOf: followedURL) else { return [] }
        return (try? JSONDecoder().decode([FollowedPerson].self, from: data)) ?? []
    }

    private func saveProfile() {
        beacon.secret = profile.secret
        guard let data = try? JSONEncoder().encode(profile) else { return }
        try? data.write(to: Self.profileURL, options: [.atomic, .completeFileProtection])
    }

    private func saveFollowed() {
        guard let data = try? JSONEncoder().encode(followed) else { return }
        try? data.write(to: Self.followedURL, options: [.atomic, .completeFileProtection])
    }
}
