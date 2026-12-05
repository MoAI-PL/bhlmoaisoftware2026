import Foundation
#if canImport(CryptoKit)
import CryptoKit
#else
import Crypto // swift-crypto, to samo API, do sprawdzania wektorów poza iOS
#endif

// Haszowanie i rotujący identyfikator, zgodnie z docs/protokol.md
enum CryptoEngine {

    // MARK: - Sekret

    static func randomSecret() -> Data {
        var rng = SystemRandomNumberGenerator()
        return Data((0..<Proto.secretBytes).map { _ in UInt8.random(in: .min ... .max, using: &rng) })
    }

    static func base64URL(_ data: Data) -> String {
        data.base64EncodedString()
            .replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
    }

    static func data(base64URL text: String) -> Data? {
        var b64 = text
            .replacingOccurrences(of: "-", with: "+")
            .replacingOccurrences(of: "_", with: "/")
        while b64.count % 4 != 0 { b64 += "=" }
        return Data(base64Encoded: b64)
    }

    static func secret(fromBase64URL text: String) -> Data? {
        guard let secret = data(base64URL: text), secret.count == Proto.secretBytes else { return nil }
        return secret
    }

    // MARK: - Okna i beaconId

    static func windowIndex(unixSeconds: Int, windowSeconds: Int) -> Int {
        floorDiv(unixSeconds, windowSeconds)
    }

    // beaconId = pierwsze 14 bajtów HMAC-SHA256(sekret, uint64_be(windowIndex))
    static func beaconId(secret: Data, windowIndex: Int) -> Data {
        beaconId(key: SymmetricKey(data: secret), windowIndex: windowIndex)
    }

    private static func beaconId(key: SymmetricKey, windowIndex: Int) -> Data {
        var bigEndian = UInt64(bitPattern: Int64(windowIndex)).bigEndian
        let message = withUnsafeBytes(of: &bigEndian) { Data($0) }
        let mac = HMAC<SHA256>.authenticationCode(for: message, using: key)
        return Data(Data(mac).prefix(Proto.beaconIdBytes))
    }

    static func beaconIdHex(secret: Data, windowIndex: Int) -> String {
        Hex.string(beaconId(secret: secret, windowIndex: windowIndex))
    }

    static func currentBeaconIdHex(secret: Data, now: Int, demo: Bool) -> String {
        let index = windowIndex(unixSeconds: now, windowSeconds: Proto.windowSeconds(demo: demo))
        return beaconIdHex(secret: secret, windowIndex: index)
    }

    // Wszystkie beaconId z okien od `from` do `to` włącznie, jednym kluczem
    static func beaconIds(secret: Data, from: Int, to: Int, windowSeconds: Int) -> [String] {
        let key = SymmetricKey(data: secret)
        let first = windowIndex(unixSeconds: from, windowSeconds: windowSeconds)
        let last = windowIndex(unixSeconds: to, windowSeconds: windowSeconds)
        guard first <= last else { return [] }
        return (first...last).map { Hex.string(beaconId(key: key, windowIndex: $0)) }
    }

    // Hashe, których rodzina szuka w bazie: od now − 48 h do now + 1 okno.
    // Zawsze okna 900 s, a w trybie demo dodatkowo 30 s.
    static func candidateBeaconIds(secret: Data, now: Int, demo: Bool) -> Set<String> {
        let sizes = demo ? [Proto.windowSeconds, Proto.demoWindowSeconds] : [Proto.windowSeconds]
        var all = Set<String>()
        for size in sizes {
            all.formUnion(beaconIds(secret: secret, from: now - Proto.matchHistorySeconds, to: now + size, windowSeconds: size))
        }
        return all
    }

    // Token ratownika: hashe z ostatnich okien kończących się na `end`. Sekret zostaje u rodziny.
    static func rescueTokens(secret: Data, end: Int, demo: Bool) -> [String] {
        let size = Proto.windowSeconds(demo: demo)
        let count = demo ? Proto.rescueWindowsDemo : Proto.rescueWindows
        return beaconIds(secret: secret, from: end - (count - 1) * size, to: end, windowSeconds: size)
    }

    // MARK: - UUID beaconu

    // 0DA1 + 14 bajtów beaconId, wielkimi literami
    static func beaconUUIDString(beaconIdHex: String) -> String {
        let hex = Array((Proto.uuidPrefixHex + beaconIdHex).uppercased())
        let parts = [0..<8, 8..<12, 12..<16, 16..<20, 20..<hex.count].map { String(hex[$0]) }
        return parts.joined(separator: "-")
    }

    static func beaconUUID(beaconIdHex: String) -> UUID? {
        UUID(uuidString: beaconUUIDString(beaconIdHex: beaconIdHex))
    }

    // beaconIdHex albo nil, gdy to nie nasz beacon
    static func beaconIdHex(fromUUIDString uuid: String) -> String? {
        let hex = uuid.replacingOccurrences(of: "-", with: "").lowercased()
        guard Hex.isHex(hex, length: 32), hex.hasPrefix(Proto.uuidPrefixHex) else { return nil }
        return String(hex.dropFirst(Proto.uuidPrefixHex.count))
    }

    // MARK: - Wpisy

    // id = pierwsze 16 znaków hex z SHA-256(beaconIdHex + "_" + minuta)
    static func sightingId(beaconIdHex: String, seenAt: Int) -> String {
        let input = "\(beaconIdHex)_\(floorDiv(seenAt, 60))"
        let digest = SHA256.hash(data: Data(input.utf8))
        return String(Hex.string(Data(digest)).prefix(16))
    }

    // Model log-distance: 10 ^ ((-59 - rssi) / 25) metrów
    static func distanceMeters(rssi: Double) -> Double {
        pow(10, (-59 - rssi) / 25)
    }

    private static func floorDiv(_ a: Int, _ b: Int) -> Int {
        let q = a / b
        return (a % b != 0 && (a < 0) != (b < 0)) ? q - 1 : q
    }
}

// MARK: - Sprawdzanie wektorów testowych z shared/test/vectors.json

struct VectorCheckResult: Identifiable {
    let id = UUID()
    let name: String
    let ok: Bool
    let detail: String
}

extension CryptoEngine {
    private struct Vectors: Decodable {
        struct Beacon: Decodable {
            let name: String
            let secretHex: String
            let secretBase64Url: String
            let unixSeconds: Int
            let windowSeconds: Int
            let windowIndex: Int
            let beaconIdHex: String
            let beaconUuid: String
        }
        struct SightingId: Decodable {
            let beaconIdHex: String
            let seenAt: Int
            let id: String
        }
        struct Distance: Decodable {
            let rssi: Double
            let meters: Double
            let label: String
        }
        let beacons: [Beacon]
        let sightingIds: [SightingId]
        let distances: [Distance]
    }

    static func checkBundledVectors() -> [VectorCheckResult] {
        guard let url = Bundle.main.url(forResource: "vectors", withExtension: "json"),
              let data = try? Data(contentsOf: url) else {
            return [VectorCheckResult(name: "vectors.json", ok: false, detail: "brak pliku w apce")]
        }
        return checkVectors(data)
    }

    static func checkVectors(_ data: Data) -> [VectorCheckResult] {
        let vectors: Vectors
        do {
            vectors = try JSONDecoder().decode(Vectors.self, from: data)
        } catch {
            return [VectorCheckResult(name: "vectors.json", ok: false, detail: "nie da się odczytać: \(error)")]
        }

        var results: [VectorCheckResult] = []

        for v in vectors.beacons {
            var problems: [String] = []
            let decoded = secret(fromBase64URL: v.secretBase64Url)
            if decoded.map(Hex.string) != v.secretHex { problems.append("sekret Base64URL") }
            let index = windowIndex(unixSeconds: v.unixSeconds, windowSeconds: v.windowSeconds)
            if index != v.windowIndex { problems.append("windowIndex \(index)") }
            if let decoded = decoded {
                let hex = beaconIdHex(secret: decoded, windowIndex: index)
                if hex != v.beaconIdHex { problems.append("beaconId \(hex)") }
                if beaconUUIDString(beaconIdHex: hex) != v.beaconUuid { problems.append("UUID") }
            }
            if beaconIdHex(fromUUIDString: v.beaconUuid) != v.beaconIdHex { problems.append("odczyt UUID") }
            results.append(VectorCheckResult(
                name: "beacon: \(v.name)",
                ok: problems.isEmpty,
                detail: problems.isEmpty ? v.beaconIdHex : problems.joined(separator: ", ")
            ))
        }

        for v in vectors.sightingIds {
            let id = sightingId(beaconIdHex: v.beaconIdHex, seenAt: v.seenAt)
            results.append(VectorCheckResult(name: "id wpisu \(v.seenAt)", ok: id == v.id, detail: id))
        }

        for v in vectors.distances {
            let meters = distanceMeters(rssi: v.rssi)
            let label = Labels.distance(meters: meters)
            let ok = abs(meters - v.meters) < 0.001 && label == v.label
            results.append(VectorCheckResult(
                name: "odległość \(Int(v.rssi)) dBm",
                ok: ok,
                detail: "\(String(format: "%.3f", meters)) m, \(label)"
            ))
        }

        return results
    }
}
