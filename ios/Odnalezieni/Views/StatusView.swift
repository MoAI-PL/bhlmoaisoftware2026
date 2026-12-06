import CoreBluetooth
import CoreLocation
import SwiftUI
import UIKit

struct StatusView: View {
    @EnvironmentObject private var coordinator: MeshCoordinator
    @State private var showMyQR = false
    @State private var sendFailed = false

    private var beacon: BeaconManager { coordinator.beacon }

    private var isWorking: Bool {
        beacon.isAdvertising && beacon.isScanning
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    permissionBanners
                    heroCard
                    tellFamilyCard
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

    // MARK: - Daj znać bliskim

    private var tellFamilyCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Daj znać bliskim")
                .font(.title2.bold())
            Text("Jedno dotknięcie wysyła anonimowy wpis z Twoją pozycją. Telefony obok podadzą go dalej, a przeczytają go tylko bliscy.")
                .font(.callout)
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)

            ForEach(PersonStatus.allCases, id: \.self) { status in
                Button {
                    sendFailed = !coordinator.sendStatus(status)
                    if !sendFailed {
                        UINotificationFeedbackGenerator().notificationOccurred(status.isUrgent ? .warning : .success)
                    }
                } label: {
                    Label(status.buttonTitle, systemImage: status.systemImage)
                        .font(.title3.weight(.bold))
                        .frame(maxWidth: .infinity, minHeight: 60)
                }
                .buttonStyle(.borderedProminent)
                .tint(status.color)
                .foregroundStyle(status.textColor)
            }

            if sendFailed {
                Label("Nie wysłano: telefon jeszcze nie nadaje. Włącz Bluetooth i spróbuj za chwilę.", systemImage: "exclamationmark.triangle.fill")
                    .font(.callout.weight(.semibold))
                    .foregroundStyle(.orange)
            } else if let sent = coordinator.lastSentStatus {
                HStack(spacing: 8) {
                    Circle()
                        .fill(sent.status.color)
                        .frame(width: 12, height: 12)
                    Text("Wysłano: \(sent.status.buttonTitle) o \(Self.clock(sent.at))")
                        .font(.callout.weight(.semibold))
                }
            }
        }
        .padding(18)
        .background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 22))
    }

    static func clock(_ unixSeconds: Int) -> String {
        Date(timeIntervalSince1970: TimeInterval(unixSeconds)).formatted(date: .omitted, time: .shortened)
    }

    // Co trzeba włączyć, żeby siatka działała. Bez zgód apka działa dalej, tylko mniej potrafi.
    @ViewBuilder
    private var permissionBanners: some View {
        switch beacon.bluetoothState {
        case .unauthorized:
            PermissionBanner(
                systemImage: "antenna.radiowaves.left.and.right.slash",
                title: "Brak zgody na Bluetooth",
                text: "Bez Bluetootha telefon nie nadaje sygnału i nie zapisuje śladów innych. Włącz go w Ustawienia → Odnalezieni → Bluetooth.",
                showsSettingsButton: true
            )
        case .poweredOff:
            PermissionBanner(
                systemImage: "antenna.radiowaves.left.and.right.slash",
                title: "Bluetooth jest wyłączony",
                text: "Włącz Bluetooth w Centrum sterowania (przesuń palcem z prawego górnego rogu ekranu).",
                showsSettingsButton: false
            )
        case .unsupported:
            PermissionBanner(
                systemImage: "exclamationmark.triangle",
                title: "Ten telefon nie obsługuje Bluetooth LE",
                text: "Siatka nie zadziała na tym urządzeniu.",
                showsSettingsButton: false
            )
        default:
            EmptyView()
        }

        if Permissions.locationDenied(coordinator.location.authorization) {
            PermissionBanner(
                systemImage: "location.slash.fill",
                title: "Brak zgody na lokalizację",
                text: "Ślady zapiszą się bez pozycji, więc bliscy nie zobaczą, gdzie Cię minięto. Włącz w Ustawienia → Odnalezieni → Lokalizacja → Podczas używania aplikacji.",
                showsSettingsButton: true
            )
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
            statusLine("GPS", coordinator.location.hasFix, detail: gpsDetail)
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
        case .unsupported:
            return "Ten telefon nie obsługuje Bluetooth LE."
        default:
            return "Czekam na Bluetooth…"
        }
    }

    private var gpsDetail: String? {
        if coordinator.location.hasFix { return nil }
        if Permissions.locationDenied(coordinator.location.authorization) { return "brak zgody" }
        return "szukam pozycji"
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
            counter("\(phonesNearby)", Plural.word(phonesNearby, "telefon", "telefony", "telefonów") + " obok",
                    systemImage: "iphone.radiowaves.left.and.right")
            counter("\(coordinator.store.count)", Plural.word(coordinator.store.count, "wpis", "wpisy", "wpisów") + " w bazie",
                    systemImage: "tray.full.fill")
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

// MARK: - Wygląd statusu osoby

extension PersonStatus {
    var color: Color {
        switch self {
        case .ok: return .green
        case .help: return .orange
        case .medical: return .red
        }
    }

    // czarny na pomarańczowym czyta się lepiej niż biały
    var textColor: Color {
        self == .help ? .black : .white
    }

    var systemImage: String {
        switch self {
        case .ok: return "checkmark.circle.fill"
        case .help: return "hand.raised.fill"
        case .medical: return "cross.case.fill"
        }
    }
}

// MARK: - Odmiana

enum Plural {
    // 1 telefon, 2–4 telefony (ale 12–14 telefonów), 0 i 5+ telefonów
    static func word(_ count: Int, _ one: String, _ few: String, _ many: String) -> String {
        let n = abs(count)
        if n == 1 { return one }
        let last = n % 10
        let lastTwo = n % 100
        if (2...4).contains(last) && !(12...14).contains(lastTwo) { return few }
        return many
    }
}

// MARK: - Zgody

enum Permissions {
    static func locationDenied(_ status: CLAuthorizationStatus) -> Bool {
        status == .denied || status == .restricted
    }

    static func openSettings() {
        guard let url = URL(string: UIApplication.openSettingsURLString) else { return }
        UIApplication.shared.open(url)
    }
}

// Wspólny komunikat „czego brakuje i co zrobić”, używany też w Bliskich i skanerze QR
struct PermissionBanner: View {
    let systemImage: String
    let title: String
    let text: String
    let showsSettingsButton: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Label(title, systemImage: systemImage)
                .font(.title3.weight(.semibold))
                .foregroundStyle(.orange)
            Text(text)
                .font(.callout)
                .fixedSize(horizontal: false, vertical: true)
            if showsSettingsButton {
                Button {
                    Permissions.openSettings()
                } label: {
                    Label("Otwórz Ustawienia", systemImage: "gearshape.fill")
                        .font(.headline)
                        .frame(maxWidth: .infinity, minHeight: 44)
                }
                .buttonStyle(.bordered)
                .tint(.orange)
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.orange.opacity(0.14), in: RoundedRectangle(cornerRadius: 18))
        .overlay(RoundedRectangle(cornerRadius: 18).stroke(Color.orange.opacity(0.6), lineWidth: 1))
        .accessibilityElement(children: .combine)
    }
}
