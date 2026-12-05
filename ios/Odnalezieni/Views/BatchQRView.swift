import AVFoundation
import SwiftUI
import UIKit

// Szczebel 4: paczka śladów w kodach QR, gdy nie działa nic innego.
// Jeden telefon pokazuje kolejne kody, drugi je skanuje i zapisuje wpisy jak z siatki.

enum BatchQR {
    // mniej niż limit 10 z protokołu, żeby kod był rzadszy i łapał się z ekranu
    static let perCode = 5
    static let maxCodes = 10

    // Jak przy wymianie: wpisy niewygasłe, bez hops >= 10, z hops + 1
    static func pages(from book: SightingBook, now: Int) -> [String] {
        let toSend: [Sighting] = book.newestFirst()
            .filter { $0.expiresAt > now && $0.hops < Proto.maxHops }
            .prefix(perCode * maxCodes)
            .map { item in
                var copy = item
                copy.hops += 1
                return copy
            }
        return stride(from: 0, to: toSend.count, by: perCode).map { start in
            let chunk = Array(toSend[start..<min(start + perCode, toSend.count)])
            return QrPayload.batch(sightings: chunk).encodedString()
        }
    }
}

// Sekcja do wstawienia w listę, np. w Diagnostyce
struct BatchQRSection: View {
    @State private var showCodes = false
    @State private var scanCodes = false

    var body: some View {
        Section {
            Button {
                showCodes = true
            } label: {
                Label("Pokaż ślady w kodach QR", systemImage: "qrcode")
            }
            Button {
                scanCodes = true
            } label: {
                Label("Zeskanuj ślady z kodów QR", systemImage: "qrcode.viewfinder")
            }
        } header: {
            Text("Paczka śladów w QR")
        } footer: {
            Text("Gdy nie działa Bluetooth ani internet: jeden telefon pokazuje kody, drugi je skanuje.")
        }
        .sheet(isPresented: $showCodes) { BatchQRShowSheet() }
        .sheet(isPresented: $scanCodes) { BatchQRScanSheet() }
    }
}

// MARK: - Pokazywanie

struct BatchQRShowSheet: View {
    @EnvironmentObject private var coordinator: MeshCoordinator
    @Environment(\.dismiss) private var dismiss

    @State private var pages: [String] = []
    @State private var current = 0
    @State private var autoPlay = true
    @State private var savedBrightness: CGFloat?

    private let ticker = Timer.publish(every: 2.5, on: .main, in: .common).autoconnect()

    var body: some View {
        NavigationStack {
            VStack(spacing: 16) {
                if pages.isEmpty {
                    Spacer()
                    Label("Brak śladów do przekazania", systemImage: "tray")
                        .font(.title3)
                        .foregroundStyle(.secondary)
                    Spacer()
                } else {
                    TabView(selection: $current) {
                        ForEach(pages.indices, id: \.self) { index in
                            QRCodeImage(text: pages[index])
                                .padding(.horizontal, 8)
                                .tag(index)
                        }
                    }
                    .tabViewStyle(.page(indexDisplayMode: .never))
                    .frame(maxHeight: 420)

                    Text("Kod \(current + 1) z \(pages.count)")
                        .font(.title2.bold())
                        .monospacedDigit()

                    Toggle(isOn: $autoPlay) {
                        Label("Przełączaj kody same", systemImage: "play.fill")
                    }
                    .tint(.orange)

                    Text("Drugi telefon skanuje po kolei wszystkie kody. Przesuń palcem, żeby zmienić kod ręcznie.")
                        .font(.callout)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                }
                Spacer(minLength: 0)
            }
            .padding(20)
            .navigationTitle("Ślady w QR")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Gotowe") { dismiss() }
                }
            }
            .onReceive(ticker) { _ in
                guard autoPlay, pages.count > 1 else { return }
                withAnimation { current = (current + 1) % pages.count }
            }
            .onAppear {
                pages = BatchQR.pages(from: coordinator.store.book, now: Clock.now)
                current = 0
                coordinator.addLog(.info, "QR: pokazuję \(pages.count) kodów ze śladami")
                // jasny ekran łatwiej zeskanować
                savedBrightness = UIScreen.main.brightness
                UIScreen.main.brightness = 1
            }
            .onDisappear {
                if let level = savedBrightness {
                    UIScreen.main.brightness = level
                }
            }
        }
    }
}

// MARK: - Skanowanie

struct BatchQRScanSheet: View {
    @EnvironmentObject private var coordinator: MeshCoordinator
    @Environment(\.dismiss) private var dismiss

    @State private var scannedCodes = Set<String>()
    @State private var addedTotal = 0
    @State private var improvedTotal = 0
    @State private var rejectedTotal = 0
    @State private var message: String?
    @State private var found: [String] = []
    @State private var cameraDenied = false
    // id osoby → jej hashe, liczone raz przy otwarciu
    @State private var followedIds: [(name: String, ids: Set<String>)] = []

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    if cameraDenied {
                        Label("Brak dostępu do aparatu. Włącz go w Ustawienia → Odnalezieni → Aparat.", systemImage: "camera.fill")
                            .font(.title3)
                            .multilineTextAlignment(.center)
                            .padding()
                    } else {
                        QRScannerView { text in handle(text) }
                            .clipShape(RoundedRectangle(cornerRadius: 20))
                            .overlay(RoundedRectangle(cornerRadius: 20).stroke(Color.orange, lineWidth: 3))
                            .aspectRatio(1, contentMode: .fit)
                    }

                    ForEach(found, id: \.self) { line in
                        Text(line)
                            .font(.title3.bold())
                            .foregroundStyle(.black)
                            .padding(14)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(Color.orange, in: RoundedRectangle(cornerRadius: 16))
                    }

                    VStack(spacing: 6) {
                        Text("Zeskanowane kody: \(scannedCodes.count)")
                            .font(.title3.bold())
                        Text("Nowe ślady: \(addedTotal)")
                            .font(.title3)
                        if improvedTotal > 0 {
                            Text("Krótsza droga: \(improvedTotal)")
                        }
                        if rejectedTotal > 0 {
                            Text("Odrzucone: \(rejectedTotal)")
                                .foregroundStyle(.red)
                        }
                    }
                    .monospacedDigit()

                    Text(message ?? "Celuj w kody na drugim telefonie, aż zeskanujesz wszystkie.")
                        .font(.callout)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                }
                .padding(20)
            }
            .navigationTitle("Skanuj ślady")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Gotowe") { dismiss() }
                }
            }
            .task { await checkCamera() }
            .onAppear { prepareFollowed() }
        }
    }

    private func prepareFollowed() {
        let now = Clock.now
        let demo = coordinator.demoMode
        followedIds = coordinator.followed.map { person in
            (name: person.name, ids: person.beaconIds(now: now, demo: demo))
        }
    }

    private func handle(_ text: String) {
        guard !scannedCodes.contains(text) else { return }
        guard let payload = QrPayload.decode(text) else {
            message = "To nie jest kod Odnalezionych"
            return
        }
        guard case .batch(let sightings) = payload else {
            message = "To kod osoby albo ratownika. Dodaj go w zakładce Bliscy."
            return
        }
        scannedCodes.insert(text)

        let result = coordinator.store.merge(sightings)
        addedTotal += result.added.count
        improvedTotal += result.improved.count
        rejectedTotal += result.rejected.count
        message = "Kod przyjęty: nowych \(result.added.count)"

        var logText = "QR: nowych \(result.added.count)"
        if !result.improved.isEmpty { logText += ", krótsza droga \(result.improved.count)" }
        if !result.rejected.isEmpty { logText += ", odrzuconych \(result.rejected.count)" }
        coordinator.addLog(.mesh, logText)
        UINotificationFeedbackGenerator().notificationOccurred(.success)

        let fresh = result.added + result.improved
        reportFollowed(in: fresh)
        // nowe ślady idą dalej do telefonów obok
        if result.changed {
            coordinator.mesh.broadcastDigest()
        }
    }

    private func reportFollowed(in sightings: [Sighting]) {
        let now = Clock.now
        for entry in followedIds {
            let hits = sightings.filter { entry.ids.contains($0.beaconIdHex) }
            guard let best = hits.max(by: { $0.seenAt < $1.seenAt }) else { continue }
            let line = "\(entry.name): \(Labels.status(best, now: now))"
            found.removeAll { $0.hasPrefix("\(entry.name): ") }
            found.insert(line, at: 0)
            coordinator.addLog(.info, line)
        }
    }

    private func checkCamera() async {
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized:
            cameraDenied = false
        case .notDetermined:
            cameraDenied = !(await AVCaptureDevice.requestAccess(for: .video))
        default:
            cameraDenied = true
        }
    }
}
