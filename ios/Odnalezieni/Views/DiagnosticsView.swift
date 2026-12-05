import CoreBluetooth
import SwiftUI

// Bez Xcode to jedyny wgląd w to, co dzieje się w telefonie
struct DiagnosticsView: View {
    @EnvironmentObject private var coordinator: MeshCoordinator

    @State private var vectorResults: [VectorCheckResult] = []
    @State private var showVectors = false
    @State private var confirmClear = false

    var body: some View {
        NavigationStack {
            List {
                stateSection
                actionsSection
                BatchQRSection()
                logSection
            }
            .listStyle(.insetGrouped)
            .navigationTitle("Diagnostyka")
            .sheet(isPresented: $showVectors) {
                VectorResultsView(results: vectorResults)
            }
            .confirmationDialog("Usunąć wszystkie wpisy z bazy?", isPresented: $confirmClear, titleVisibility: .visible) {
                Button("Wyczyść bazę", role: .destructive) { coordinator.clearStore() }
                Button("Anuluj", role: .cancel) {}
            }
        }
    }

    // MARK: - Stan

    private var stateSection: some View {
        Section("Stan") {
            Toggle(isOn: Binding(
                get: { coordinator.demoMode },
                set: { coordinator.setDemoMode($0) }
            )) {
                Label("Tryb demo (30 s)", systemImage: "bolt.fill")
                    .font(.headline)
            }
            .tint(.orange)

            row("Bluetooth", bluetoothText, ok: coordinator.beacon.bluetoothState == .poweredOn)
            row("Nadaję", advertisingText, ok: coordinator.beacon.isAdvertising, mono: true)
            row("Skanuję", coordinator.beacon.isScanning ? "tak" : "nie", ok: coordinator.beacon.isScanning)
            row("Beacony obok", "\(coordinator.beacon.nearbyCount)", ok: coordinator.beacon.nearbyCount > 0)
            row("Połączone telefony", peersText, ok: !coordinator.mesh.connectedPeers.isEmpty, mono: true)
            row("Wymiany", "\(coordinator.mesh.exchangeCount)", ok: coordinator.mesh.exchangeCount > 0)
            row("Wpisy w bazie", "\(coordinator.store.count)", ok: true)
            row("GPS", gpsText, ok: coordinator.location.hasFix)
            row("Internet", coordinator.online.isOnline ? "jest" : "brak", ok: coordinator.online.isOnline)
            row("Mój peer", coordinator.mesh.myName, ok: true, mono: true)
        }
    }

    private var bluetoothText: String {
        switch coordinator.beacon.bluetoothState {
        case .poweredOn: return "włączony"
        case .poweredOff: return "wyłączony"
        case .unauthorized: return "brak zgody"
        case .unsupported: return "nieobsługiwany"
        default: return "czekam"
        }
    }

    private var advertisingText: String {
        guard coordinator.beacon.isAdvertising, let hex = coordinator.beacon.currentBeaconIdHex else { return "nie" }
        return String(CryptoEngine.beaconUUIDString(beaconIdHex: hex).prefix(13)) + "…"
    }

    private var peersText: String {
        let peers = coordinator.mesh.connectedPeers
        return peers.isEmpty ? "brak" : peers.joined(separator: ", ")
    }

    private var gpsText: String {
        let fix = coordinator.location.currentFix
        guard fix.accuracyM >= 0 else { return "brak pozycji" }
        return String(format: "%.5f, %.5f (±%.0f m)", fix.lat, fix.lon, fix.accuracyM)
    }

    private func row(_ title: String, _ value: String, ok: Bool, mono: Bool = false) -> some View {
        HStack {
            Circle()
                .fill(ok ? Color.green : Color.red)
                .frame(width: 10, height: 10)
            Text(title)
            Spacer()
            Text(value)
                .font(mono ? .callout.monospaced() : .callout)
                .foregroundStyle(.secondary)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        }
    }

    // MARK: - Przyciski

    private var actionsSection: some View {
        Section("Testy") {
            bigButton("Wyślij testowy wpis", systemImage: "paperplane.fill") {
                coordinator.addTestSighting()
            }
            bigButton("Sprawdź wektory testowe", systemImage: "checkmark.seal.fill") {
                vectorResults = coordinator.checkVectors()
                showVectors = true
            }
            bigButton("Sprawdź online", systemImage: "icloud.and.arrow.up.fill") {
                coordinator.syncOnline()
            }
            .disabled(coordinator.online.isSyncing)
            bigButton("Wyczyść bazę", systemImage: "trash.fill", role: .destructive) {
                confirmClear = true
            }
        }
    }

    private func bigButton(_ title: String, systemImage: String, role: ButtonRole? = nil, action: @escaping () -> Void) -> some View {
        Button(role: role, action: action) {
            Label(title, systemImage: systemImage)
                .font(.headline)
                .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
        }
    }

    // MARK: - Log

    private var logSection: some View {
        Section("Ostatnie zdarzenia (\(coordinator.log.count))") {
            if coordinator.log.isEmpty {
                Text("Na razie cisza")
                    .foregroundStyle(.secondary)
            }
            ForEach(coordinator.log) { entry in
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Text(Self.timeFormatter.string(from: entry.date))
                        .font(.caption.monospaced())
                        .foregroundStyle(.secondary)
                    Image(systemName: icon(for: entry.kind))
                        .foregroundStyle(color(for: entry.kind))
                    Text(entry.text)
                        .font(.callout)
                        .textSelection(.enabled)
                }
            }
        }
    }

    private func icon(for kind: MeshCoordinator.LogEntry.Kind) -> String {
        switch kind {
        case .info: return "info.circle"
        case .beacon: return "dot.radiowaves.left.and.right"
        case .mesh: return "point.3.connected.trianglepath.dotted"
        case .error: return "exclamationmark.triangle.fill"
        }
    }

    private func color(for kind: MeshCoordinator.LogEntry.Kind) -> Color {
        switch kind {
        case .info: return .secondary
        case .beacon: return .blue
        case .mesh: return .green
        case .error: return .red
        }
    }

    private static let timeFormatter: DateFormatter = {
        let f = DateFormatter()
        f.dateFormat = "HH:mm:ss"
        return f
    }()
}

private struct VectorResultsView: View {
    let results: [VectorCheckResult]
    @Environment(\.dismiss) private var dismiss

    private var passed: Int { results.filter(\.ok).count }

    var body: some View {
        NavigationStack {
            List {
                Section {
                    Text(passed == results.count
                         ? "Wszystkie \(results.count) zgodne z shared/"
                         : "Zgodnych \(passed) z \(results.count)")
                        .font(.title3.bold())
                        .foregroundStyle(passed == results.count ? .green : .red)
                }
                ForEach(results) { r in
                    HStack(alignment: .top) {
                        Image(systemName: r.ok ? "checkmark.circle.fill" : "xmark.octagon.fill")
                            .foregroundStyle(r.ok ? .green : .red)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(r.name).font(.callout.bold())
                            Text(r.detail)
                                .font(.caption.monospaced())
                                .foregroundStyle(.secondary)
                        }
                    }
                }
            }
            .navigationTitle("Wektory testowe")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Zamknij") { dismiss() }
                }
            }
        }
    }
}
