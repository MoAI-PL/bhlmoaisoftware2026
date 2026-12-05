import CoreBluetooth
import SwiftUI

struct StatusView: View {
    @EnvironmentObject private var coordinator: MeshCoordinator
    @State private var showMyQR = false

    private var beacon: BeaconManager { coordinator.beacon }

    private var isWorking: Bool {
        beacon.isAdvertising && beacon.isScanning
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    heroCard
                    countersRow
                    myCodeButton
                    demoCard
                    onlineCard
                }
                .padding(16)
            }
            .navigationTitle("Odnalezieni")
            .sheet(isPresented: $showMyQR) { MyQRSheet() }
        }
    }

    // Duża karta: czy telefon jest w siatce
    private var heroCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 14) {
                Image(systemName: isWorking ? "dot.radiowaves.left.and.right" : "exclamationmark.triangle.fill")
                    .font(.system(size: 40, weight: .bold))
                    .foregroundStyle(isWorking ? Color.green : Color.orange)
                VStack(alignment: .leading, spacing: 4) {
                    Text(isWorking ? "Jesteś w siatce" : "Siatka nie działa")
                        .font(.title.bold())
                    Text(heroSubtitle)
                        .font(.body)
                        .foregroundStyle(.secondary)
                }
            }

            Divider()

            statusLine("Nadaję", beacon.isAdvertising, detail: beaconText)
            statusLine("Skanuję", beacon.isScanning, detail: nil)
            statusLine("GPS", coordinator.location.hasFix, detail: coordinator.location.hasFix ? nil : "brak pozycji")
        }
        .padding(18)
        .background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 22))
    }

    private var heroSubtitle: String {
        switch beacon.bluetoothState {
        case .poweredOn:
            return isWorking ? "Telefon nadaje anonimowy sygnał i zapisuje ślady innych." : "Uruchamiam Bluetooth…"
        case .poweredOff:
            return "Włącz Bluetooth w Centrum sterowania."
        case .unauthorized:
            return "Zezwól na Bluetooth w Ustawienia → Odnalezieni."
        default:
            return "Czekam na Bluetooth…"
        }
    }

    // Skrócony hash, ten sam, który widzą inni w Diagnostyce
    private var beaconText: String? {
        guard let hex = beacon.currentBeaconIdHex else { return nil }
        return "#\(hex.prefix(4))…"
    }

    private func statusLine(_ title: String, _ ok: Bool, detail: String?) -> some View {
        HStack {
            Image(systemName: ok ? "checkmark.circle.fill" : "xmark.circle.fill")
                .foregroundStyle(ok ? Color.green : Color.red)
            Text(title)
                .font(.title3)
            Spacer()
            if let detail {
                Text(detail)
                    .font(.body.monospaced())
                    .foregroundStyle(.secondary)
            }
        }
    }

    private var countersRow: some View {
        HStack(spacing: 12) {
            counter("\(phonesNearby)", "telefonów obok", systemImage: "iphone.radiowaves.left.and.right")
            counter("\(coordinator.store.count)", "wpisów w bazie", systemImage: "tray.full.fill")
        }
    }

    // beacony w zasięgu albo połączone przez Multipeer, co jest większe
    private var phonesNearby: Int {
        max(beacon.nearbyCount, coordinator.mesh.connectedPeers.count)
    }

    private func counter(_ value: String, _ label: String, systemImage: String) -> some View {
        VStack(spacing: 6) {
            Image(systemName: systemImage)
                .font(.title2)
                .foregroundStyle(.tint)
            Text(value)
                .font(.system(size: 44, weight: .bold, design: .rounded))
                .monospacedDigit()
            Text(label)
                .font(.callout)
                .foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 16)
        .background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 20))
    }

    private var myCodeButton: some View {
        Button {
            showMyQR = true
        } label: {
            Label("Pokaż mój kod QR", systemImage: "qrcode")
                .font(.title2.weight(.semibold))
                .frame(maxWidth: .infinity, minHeight: 60)
        }
        .buttonStyle(.borderedProminent)
        .tint(.orange)
        .foregroundStyle(.black)
    }

    private var demoCard: some View {
        Toggle(isOn: Binding(
            get: { coordinator.demoMode },
            set: { coordinator.setDemoMode($0) }
        )) {
            VStack(alignment: .leading, spacing: 4) {
                Label("Tryb demo (30 s)", systemImage: "bolt.fill")
                    .font(.title3.weight(.semibold))
                Text("Hash zmienia się co 30 s, duże komunikaty i wibracje, ekran nie gaśnie.")
                    .font(.callout)
                    .foregroundStyle(.secondary)
            }
        }
        .tint(.orange)
        .padding(18)
        .background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 22))
    }

    private var onlineCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Label(coordinator.online.isOnline ? "Internet jest" : "Brak internetu",
                      systemImage: coordinator.online.isOnline ? "wifi" : "wifi.slash")
                    .font(.title3.weight(.semibold))
                Spacer()
                if coordinator.online.isSyncing {
                    ProgressView()
                }
            }
            Text(onlineText)
                .font(.callout)
                .foregroundStyle(.secondary)
            Button {
                coordinator.syncOnline()
            } label: {
                Label("Sprawdź online", systemImage: "arrow.triangle.2.circlepath")
                    .font(.title3.weight(.semibold))
                    .frame(maxWidth: .infinity, minHeight: 48)
            }
            .buttonStyle(.bordered)
            .disabled(!coordinator.online.isOnline || coordinator.online.isSyncing)
        }
        .padding(18)
        .background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 22))
    }

    private var onlineText: String {
        if let error = coordinator.online.lastError {
            return "Skrzynka online nie odpowiada: \(error)"
        }
        if let last = coordinator.online.lastSync {
            return "Ostatnia wymiana ze skrzynką: \(last.formatted(date: .omitted, time: .shortened)). Siatka działa też bez internetu."
        }
        return "Gdy złapiesz internet, ślady same trafią do skrzynki online. Siatka działa też bez internetu."
    }
}
