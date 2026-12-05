import Foundation

// Dzielenie wiadomości na ramki BLE, wzorzec w shared/src/framing.ts.
// Nagłówek 6 bajtów: [msgId u8][flags u8][index u16 BE][count u16 BE], potem dane.
enum Framing {
    static let headerBytes = 6
    static let flagLast: UInt8 = 0x01
    static let reassemblyTimeout: TimeInterval = 10

    struct Header: Equatable {
        let msgId: UInt8
        let last: Bool
        let index: Int
        let count: Int
    }

    static func split(msgId: UInt8, payload: Data, frameSize: Int) -> [Data] {
        let chunk = frameSize - headerBytes
        guard chunk >= 1 else { return [] }
        let bytes = [UInt8](payload)
        let count = max(1, (bytes.count + chunk - 1) / chunk)
        guard count <= 0xffff else { return [] }

        return (0..<count).map { index in
            let start = index * chunk
            let end = min(start + chunk, bytes.count)
            var frame: [UInt8] = [
                msgId,
                index == count - 1 ? flagLast : 0,
                UInt8(index >> 8), UInt8(index & 0xff),
                UInt8(count >> 8), UInt8(count & 0xff),
            ]
            if start < end { frame += bytes[start..<end] }
            return Data(frame)
        }
    }

    static func readHeader(_ frame: Data) -> Header? {
        let b = [UInt8](frame.prefix(headerBytes))
        guard b.count == headerBytes else { return nil }
        return Header(
            msgId: b[0],
            last: b[1] & flagLast != 0,
            index: Int(b[2]) << 8 | Int(b[3]),
            count: Int(b[4]) << 8 | Int(b[5])
        )
    }

    // Sprawdza część "frames" z vectors.json, do przycisku w Diagnostyce
    static func checkVectors(_ data: Data) -> [VectorCheckResult] {
        struct File: Decodable {
            struct Frames: Decodable {
                let msgId: UInt8
                let frameSize: Int
                let payloadText: String
                let framesHex: [String]
            }
            let frames: Frames
        }
        guard let v = try? JSONDecoder().decode(File.self, from: data).frames else {
            return [VectorCheckResult(name: "ramki BLE", ok: false, detail: "brak wektora w pliku")]
        }
        let frames = split(msgId: v.msgId, payload: Data(v.payloadText.utf8), frameSize: v.frameSize)
        let splitOk = frames.map(Hex.string) == v.framesHex

        let reassembler = Reassembler()
        var joined: Data?
        for frame in frames.reversed() { joined = reassembler.push(frame) ?? joined }
        let joinOk = joined.map { String(decoding: $0, as: UTF8.self) } == v.payloadText

        return [
            VectorCheckResult(name: "ramki BLE: podział", ok: splitOk, detail: "\(frames.count) ramki"),
            VectorCheckResult(name: "ramki BLE: składanie", ok: joinOk, detail: joinOk ? v.payloadText : "niezgodne"),
        ]
    }
}

// Składa ramki po msgId i index. Niepełną wiadomość porzuca po 10 s.
final class Reassembler {
    private struct Pending {
        let count: Int
        var parts: [Int: Data]
        let startedAt: Date
    }

    private var pending: [UInt8: Pending] = [:]

    var pendingCount: Int { pending.count }

    func push(_ frame: Data, now: Date = Date()) -> Data? {
        dropStale(now: now)
        guard let header = Framing.readHeader(frame),
              header.count > 0, header.index < header.count else { return nil }

        var entry = pending[header.msgId]
        if entry == nil || entry?.count != header.count {
            entry = Pending(count: header.count, parts: [:], startedAt: now)
        }
        entry!.parts[header.index] = Data(frame.dropFirst(Framing.headerBytes))

        guard entry!.parts.count == entry!.count else {
            pending[header.msgId] = entry
            return nil
        }
        pending[header.msgId] = nil
        var out = Data()
        for i in 0..<entry!.count {
            guard let part = entry!.parts[i] else { return nil }
            out.append(part)
        }
        return out
    }

    func dropStale(now: Date = Date()) {
        pending = pending.filter { now.timeIntervalSince($0.value.startedAt) <= Framing.reassemblyTimeout }
    }
}
