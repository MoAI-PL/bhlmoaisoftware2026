import Foundation

// Stałe protokołu, takie same jak w shared/src
enum Proto {
    static let windowSeconds = 900
    static let demoWindowSeconds = 30
    static let secretBytes = 32
    static let beaconIdBytes = 14
    static let uuidPrefixHex = "0da1"
    static let matchHistorySeconds = 48 * 3600
    static let sightingTTLSeconds = 48 * 3600
    static let maxHops = 10
    static let maxFutureSkewSeconds = 5 * 60
    static let storeLimit = 5000
    static let digestLimit = 200
    static let batchLimit = 50
    static let qrBatchLimit = 10
    static let rescueWindows = 24
    static let rescueWindowsDemo = 61

    static func windowSeconds(demo: Bool) -> Int {
        demo ? demoWindowSeconds : windowSeconds
    }
}

// MARK: - Wpis „widziałem”

// Status, który szukana osoba wysyła sama („Daj znać bliskim”)
enum PersonStatus: String, Codable, CaseIterable, Hashable {
    case ok
    case help
    case medical

    // Przycisk u osoby, która wysyła
    var buttonTitle: String {
        switch self {
        case .ok: return "Wszystko w porządku"
        case .help: return "Potrzebuję pomocy"
        case .medical: return "Potrzebna pomoc medyczna"
        }
    }

    // Tekst u bliskich
    var familyText: String {
        switch self {
        case .ok: return "Daje znać: wszystko w porządku"
        case .help: return "Prosi o pomoc"
        case .medical: return "Potrzebna pomoc medyczna"
        }
    }

    var isUrgent: Bool { self != .ok }
}

struct Sighting: Codable, Hashable, Identifiable {
    var id: String
    var beaconIdHex: String
    var seenAt: Int
    var lat: Double
    var lon: Double
    var accuracyM: Double
    var rssi: Double
    var hops: Int
    var expiresAt: Int
    // tylko we wpisie, który osoba wysłała sama; starsze wersje apki to pole pomijają
    var status: PersonStatus?

    static func make(
        beaconIdHex: String,
        seenAt: Int,
        lat: Double,
        lon: Double,
        accuracyM: Double,
        rssi: Double,
        hops: Int = 0,
        status: PersonStatus? = nil
    ) -> Sighting {
        // wpis ze statusem ma inne id niż „widziałem” z tej samej minuty, żeby się nie nadpisały
        let idSource = beaconIdHex + (status?.rawValue ?? "")
        return Sighting(
            id: CryptoEngine.sightingId(beaconIdHex: idSource, seenAt: seenAt),
            beaconIdHex: beaconIdHex,
            seenAt: seenAt,
            lat: lat,
            lon: lon,
            accuracyM: accuracyM,
            rssi: rssi,
            hops: hops,
            expiresAt: seenAt + Proto.sightingTTLSeconds,
            status: status
        )
    }

    var distanceMeters: Double { CryptoEngine.distanceMeters(rssi: rssi) }
    var hasLocation: Bool { accuracyM >= 0 }
}

// Pomija elementy tablicy, których nie da się odczytać, zamiast wywalać całą wiadomość
struct Lossy<T: Decodable>: Decodable {
    let value: T?

    init(from decoder: Decoder) throws {
        value = try? T(from: decoder)
    }
}

// MARK: - Profile

// Tylko lokalnie, nigdy nie opuszcza telefonu
struct MeProfile: Codable, Equatable {
    var displayName: String
    var secretBase64: String
    var demoMode: Bool

    static func create(displayName: String) -> MeProfile {
        MeProfile(
            displayName: displayName,
            secretBase64: CryptoEngine.base64URL(CryptoEngine.randomSecret()),
            demoMode: false
        )
    }

    var secret: Data? { CryptoEngine.secret(fromBase64URL: secretBase64) }
}

struct FollowedPerson: Codable, Identifiable, Equatable {
    var id: String
    var name: String
    var secretBase64: String?
    var rescueTokens: [String]?
    var expiresAt: Int?

    // Hashe, po których rozpoznajemy tę osobę w bazie
    func beaconIds(now: Int, demo: Bool) -> Set<String> {
        var ids = Set<String>()
        if let base64 = secretBase64, let secret = CryptoEngine.secret(fromBase64URL: base64) {
            ids.formUnion(CryptoEngine.candidateBeaconIds(secret: secret, now: now, demo: demo))
        }
        let tokensValid = expiresAt.map { $0 > now } ?? true
        if let tokens = rescueTokens, tokensValid {
            ids.formUnion(tokens)
        }
        return ids
    }
}

// MARK: - Wiadomości wymiany

enum SyncMessage: Equatable {
    case digest(ids: [String])
    case batch(sightings: [Sighting])
    case done

    func encoded() -> Data {
        (try? JSONEncoder().encode(self)) ?? Data()
    }

    static func decode(_ data: Data) -> SyncMessage? {
        try? JSONDecoder().decode(SyncMessage.self, from: data)
    }
}

// Własne Codable, bo domyślne kodowanie enuma daje inny JSON niż {"type": ...}
extension SyncMessage: Codable {
    private enum CodingKeys: String, CodingKey {
        case type, ids, sightings
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        let type = try c.decode(String.self, forKey: .type)
        switch type {
        case "digest":
            let ids = try c.decode([String].self, forKey: .ids)
            guard ids.count <= Proto.digestLimit, ids.allSatisfy({ Hex.isHex($0, length: 16) }) else {
                throw DecodingError.dataCorruptedError(forKey: .ids, in: c, debugDescription: "zły digest")
            }
            self = .digest(ids: ids)
        case "batch":
            let items = try c.decode([Lossy<Sighting>].self, forKey: .sightings)
            guard items.count <= Proto.batchLimit else {
                throw DecodingError.dataCorruptedError(forKey: .sightings, in: c, debugDescription: "za duży batch")
            }
            self = .batch(sightings: items.compactMap(\.value))
        case "done":
            self = .done
        default:
            throw DecodingError.dataCorruptedError(forKey: .type, in: c, debugDescription: "nieznany typ \(type)")
        }
    }

    func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        switch self {
        case .digest(let ids):
            try c.encode("digest", forKey: .type)
            try c.encode(ids, forKey: .ids)
        case .batch(let sightings):
            try c.encode("batch", forKey: .type)
            try c.encode(sightings, forKey: .sightings)
        case .done:
            try c.encode("done", forKey: .type)
        }
    }
}

// MARK: - Kody QR

enum QrPayload: Equatable {
    case person(name: String, secret: String)
    case rescue(label: String, expiresAt: Int, tokens: [String])
    case batch(sightings: [Sighting])

    func encodedString() -> String {
        guard let data = try? JSONEncoder().encode(self) else { return "" }
        return String(decoding: data, as: UTF8.self)
    }

    // nil, gdy kod nie jest nasz albo jest uszkodzony
    static func decode(_ text: String) -> QrPayload? {
        try? JSONDecoder().decode(QrPayload.self, from: Data(text.utf8))
    }
}

extension QrPayload: Codable {
    private enum CodingKeys: String, CodingKey {
        case v, type, name, secret, label, expiresAt, tokens, sightings
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        guard try c.decode(Int.self, forKey: .v) == 1 else {
            throw DecodingError.dataCorruptedError(forKey: .v, in: c, debugDescription: "nieznana wersja")
        }
        let type = try c.decode(String.self, forKey: .type)
        switch type {
        case "person":
            let name = try c.decode(String.self, forKey: .name).trimmingCharacters(in: .whitespacesAndNewlines)
            let secret = try c.decode(String.self, forKey: .secret)
            guard !name.isEmpty, CryptoEngine.secret(fromBase64URL: secret) != nil else {
                throw DecodingError.dataCorruptedError(forKey: .secret, in: c, debugDescription: "zły sekret")
            }
            self = .person(name: name, secret: secret)
        case "rescue":
            let tokens = try c.decode([String].self, forKey: .tokens)
            guard tokens.allSatisfy({ Hex.isHex($0, length: 28) }) else {
                throw DecodingError.dataCorruptedError(forKey: .tokens, in: c, debugDescription: "zły token")
            }
            self = .rescue(
                label: try c.decode(String.self, forKey: .label),
                expiresAt: try c.decode(Int.self, forKey: .expiresAt),
                tokens: tokens
            )
        case "batch":
            let items = try c.decode([Lossy<Sighting>].self, forKey: .sightings)
            guard items.count <= Proto.qrBatchLimit else {
                throw DecodingError.dataCorruptedError(forKey: .sightings, in: c, debugDescription: "za dużo wpisów")
            }
            self = .batch(sightings: items.compactMap(\.value))
        default:
            throw DecodingError.dataCorruptedError(forKey: .type, in: c, debugDescription: "nieznany typ \(type)")
        }
    }

    func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(1, forKey: .v)
        switch self {
        case .person(let name, let secret):
            try c.encode("person", forKey: .type)
            try c.encode(name, forKey: .name)
            try c.encode(secret, forKey: .secret)
        case .rescue(let label, let expiresAt, let tokens):
            try c.encode("rescue", forKey: .type)
            try c.encode(label, forKey: .label)
            try c.encode(expiresAt, forKey: .expiresAt)
            try c.encode(tokens, forKey: .tokens)
        case .batch(let sightings):
            try c.encode("batch", forKey: .type)
            try c.encode(Array(sightings.prefix(Proto.qrBatchLimit)), forKey: .sightings)
        }
    }
}

// MARK: - Teksty dla ludzi

enum Labels {
    static let noSignal = "Brak sygnału w siatce (nie znaleziono nie znaczy zaginęła)"

    static func distance(meters: Double) -> String {
        if meters < 2 { return "< 2 m" }
        if meters <= 10 { return "ok. 5 m" }
        if meters <= 30 { return "ok. 15 m" }
        return "> 30 m"
    }

    static func hops(_ hops: Int) -> String {
        if hops == 0 { return "bezpośrednio" }
        if hops == 1 { return "1 skok" }
        let last = hops % 10
        let lastTwo = hops % 100
        if (2...4).contains(last) && !(12...14).contains(lastTwo) { return "\(hops) skoki" }
        return "\(hops) skoków"
    }

    static func ago(seconds: Int) -> String {
        if seconds < 60 { return "przed chwilą" }
        let minutes = seconds / 60
        if minutes < 60 { return "\(minutes) min temu" }
        return "\(minutes / 60) h \(minutes % 60) min temu"
    }

    // np. „Widziano 12 min temu, ok. 15 m (1 skok)”, forma neutralna, bo bliskim może być każdy
    static func status(_ sighting: Sighting?, now: Int) -> String {
        guard let s = sighting else { return noSignal }
        let when = ago(seconds: max(0, now - s.seenAt))
        if let personStatus = s.status {
            return "\(personStatus.familyText), \(when) (\(hops(s.hops)))"
        }
        return "Widziano \(when), \(distance(meters: s.distanceMeters)) (\(hops(s.hops)))"
    }
}

enum Hex {
    private static let digits = Array("0123456789abcdef")

    static func string(_ data: Data) -> String {
        var out = ""
        out.reserveCapacity(data.count * 2)
        for byte in data {
            out.append(digits[Int(byte >> 4)])
            out.append(digits[Int(byte & 0x0f)])
        }
        return out
    }

    static func data(_ hex: String) -> Data? {
        guard hex.count % 2 == 0 else { return nil }
        var out = Data(capacity: hex.count / 2)
        var index = hex.startIndex
        while index < hex.endIndex {
            let next = hex.index(index, offsetBy: 2)
            guard let byte = UInt8(hex[index..<next], radix: 16) else { return nil }
            out.append(byte)
            index = next
        }
        return out
    }

    // Tylko małe litery, tak jak w protokole
    static func isHex(_ value: String, length: Int) -> Bool {
        value.count == length && value.unicodeScalars.allSatisfy { (48...57).contains($0.value) || (97...102).contains($0.value) }
    }
}
