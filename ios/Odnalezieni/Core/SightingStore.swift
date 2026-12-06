import Foundation
#if canImport(Combine)
import Combine
#endif

struct MergeResult {
    var added: [Sighting] = []
    var improved: [Sighting] = []
    var rejected: [(sighting: Sighting, reason: String)] = []

    var changed: Bool { !added.isEmpty || !improved.isEmpty }
}

enum SightingRules {
    // Powód odrzucenia albo nil, gdy wpis jest poprawny
    static func problem(_ s: Sighting, now: Int) -> String? {
        if !Hex.isHex(s.id, length: 16) { return "zły format id" }
        if !Hex.isHex(s.beaconIdHex, length: 28) { return "zły format beaconIdHex" }
        if ![s.lat, s.lon, s.accuracyM, s.rssi].allSatisfy(\.isFinite) { return "liczba nie jest skończona" }
        if s.expiresAt <= now { return "wpis wygasł" }
        if s.seenAt + Proto.sightingTTLSeconds <= now { return "wpis wygasł" }
        if s.seenAt > now + Proto.maxFutureSkewSeconds { return "czas z przyszłości" }
        if s.hops < 0 || s.hops > Proto.maxHops { return "zła liczba skoków" }
        if abs(s.lat) > 90 || abs(s.lon) > 180 { return "współrzędne spoza zakresu" }
        return nil
    }
}

// Logika bazy bez plików i bez UI, ta sama co w shared/src/sighting.ts i sync.ts
struct SightingBook {
    private(set) var byId: [String: Sighting] = [:]

    init(_ sightings: [Sighting] = []) {
        for s in sightings { byId[s.id] = s }
    }

    var count: Int { byId.count }

    // Przy duplikacie (to samo id) zostaje wersja z mniejszym hops
    mutating func merge(_ incoming: [Sighting], now: Int) -> MergeResult {
        var result = MergeResult()
        for s in incoming {
            if let reason = SightingRules.problem(s, now: now) {
                result.rejected.append((s, reason))
                continue
            }
            if let existing = byId[s.id] {
                if s.hops < existing.hops {
                    byId[s.id] = s
                    result.improved.append(s)
                }
            } else {
                byId[s.id] = s
                result.added.append(s)
            }
        }
        return result
    }

    // Usuwa wygasłe i przycina do limitu, najstarsze wypadają
    @discardableResult
    mutating func prune(now: Int, limit: Int = Proto.storeLimit) -> Int {
        let before = byId.count
        byId = byId.filter { $0.value.expiresAt > now }
        if byId.count > limit {
            let oldest = byId.values.sorted { $0.seenAt < $1.seenAt }.prefix(byId.count - limit)
            for s in oldest { byId[s.id] = nil }
        }
        return before - byId.count
    }

    mutating func removeAll() {
        byId.removeAll()
    }

    func newestFirst() -> [Sighting] {
        byId.values.sorted { $0.seenAt != $1.seenAt ? $0.seenAt > $1.seenAt : $0.id < $1.id }
    }

    // digest: id niewygasłych wpisów, maks. 200 najnowszych
    func digest(now: Int) -> [String] {
        Array(newestFirst().filter { $0.expiresAt > now }.prefix(Proto.digestLimit).map(\.id))
    }

    // Odpowiedź na cudzy digest: czego tamci nie mają, z hops + 1, po 50 w paczce, razem maks. 200 najnowszych.
    // Pełny digest (200 id) to tylko najnowsze wpisy drugiej strony, więc starszych od najstarszego
    // znanego z niego wpisu nie wysyłamy: pewnie już je ma. Jak makeBatches w shared/src/sync.ts.
    func batches(theirIds: [String], now: Int) -> [[Sighting]] {
        let known = Set(theirIds)
        let all = newestFirst()
        var cutoff = Int.min
        if known.count >= Proto.digestLimit {
            for item in all where known.contains(item.id) {
                cutoff = item.seenAt
            }
        }
        let toSend: [Sighting] = all
            .filter { !known.contains($0.id) && $0.expiresAt > now && $0.hops < Proto.maxHops && $0.seenAt >= cutoff }
            .prefix(Proto.digestLimit)
            .map { var s = $0; s.hops += 1; return s }
        return stride(from: 0, to: toSend.count, by: Proto.batchLimit).map {
            Array(toSend[$0..<min($0 + Proto.batchLimit, toSend.count)])
        }
    }

    // Najświeższy ślad osoby. Przy tym samym czasie wygrywa mniej skoków.
    func latest(matching ids: Set<String>, withStatusOnly: Bool = false) -> Sighting? {
        var best: Sighting?
        for s in byId.values where ids.contains(s.beaconIdHex) && (!withStatusOnly || s.status != nil) {
            guard let b = best else { best = s; continue }
            if s.seenAt > b.seenAt || (s.seenAt == b.seenAt && s.hops < b.hops) { best = s }
        }
        return best
    }
}

#if canImport(Combine)
// Baza wpisów w telefonie: plik JSON w Documents, zapis atomowy.
// Używać z głównego wątku.
final class SightingStore: ObservableObject {
    @Published private(set) var book = SightingBook()

    private let fileURL: URL
    private let ioQueue = DispatchQueue(label: "pl.moai.odnalezieni.store")
    private var pruneTimer: Timer?

    static var defaultURL: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("sightings.json")
    }

    init(fileURL: URL = SightingStore.defaultURL) {
        self.fileURL = fileURL
        load()
        prune()
        pruneTimer = Timer.scheduledTimer(withTimeInterval: 5 * 60, repeats: true) { [weak self] _ in
            self?.prune()
        }
    }

    deinit {
        pruneTimer?.invalidate()
    }

    var count: Int { book.count }
    var all: [Sighting] { book.newestFirst() }

    @discardableResult
    func merge(_ incoming: [Sighting], now: Int = Clock.now) -> MergeResult {
        var updated = book
        let result = updated.merge(incoming, now: now)
        if result.changed {
            updated.prune(now: now)
            book = updated
            save()
        }
        return result
    }

    // Własne wykrycie z BLE (hops = 0). Zwraca wpis, gdy jest nowy albo lepszy.
    @discardableResult
    func addOwn(_ sighting: Sighting, now: Int = Clock.now) -> Sighting? {
        let result = merge([sighting], now: now)
        return result.added.first ?? result.improved.first
    }

    func digest(now: Int = Clock.now) -> [String] {
        book.digest(now: now)
    }

    func batches(theirIds: [String], now: Int = Clock.now) -> [[Sighting]] {
        book.batches(theirIds: theirIds, now: now)
    }

    func latest(for person: FollowedPerson, demo: Bool, now: Int = Clock.now) -> Sighting? {
        book.latest(matching: person.beaconIds(now: now, demo: demo))
    }

    func prune(now: Int = Clock.now) {
        var updated = book
        if updated.prune(now: now) > 0 {
            book = updated
            save()
        }
    }

    func clear() {
        book.removeAll()
        save()
    }

    private func load() {
        guard let data = try? Data(contentsOf: fileURL) else { return }
        // pojedynczy zepsuty wpis nie kasuje całej bazy
        let items = (try? JSONDecoder().decode([Lossy<Sighting>].self, from: data)) ?? []
        book = SightingBook(items.compactMap(\.value))
    }

    private func save() {
        let snapshot = book.newestFirst()
        let url = fileURL
        ioQueue.async {
            guard let data = try? JSONEncoder().encode(snapshot) else { return }
            try? data.write(to: url, options: .atomic)
        }
    }
}
#endif

enum Clock {
    static var now: Int { Int(Date().timeIntervalSince1970) }
}
