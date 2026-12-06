import CoreBluetooth
import CryptoKit
import SwiftUI

struct FollowedView: View {
    @EnvironmentObject private var coordinator: MeshCoordinator

    private enum Scan: String, Identifiable {
        case person, rescue
        var id: String { rawValue }
    }

    @State private var scan: Scan?
    @State private var shareFor: FollowedPerson?
    @State private var removeCandidate: FollowedPerson?
    @State private var searchFor: FollowedPerson?
    // ten sam kompas co w „Szukaj w pobliżu”, żeby strzałki w obu miejscach zachowywały się tak samo
    @StateObject private var compass = Compass()
    // co 10 s odświeża „N min temu”
    @State private var now = Clock.now
    private let tick = Timer.publish(every: 10, on: .main, in: .common).autoconnect()

    var body: some View {
        NavigationStack {
            List {
                if let banner = permissionBanner {
                    Section { banner }
                        .listRowInsets(EdgeInsets())
                        .listRowBackground(Color.clear)
                }

                Section {
                    addButton("Dodaj bliskiego (QR)", systemImage: "qrcode.viewfinder", tint: .orange) { scan = .person }
                    addButton("Importuj token ratownika", systemImage: "cross.case.fill", tint: .blue) { scan = .rescue }
                }

                Section("Bliscy") {
                    if coordinator.followed.isEmpty {
                        Text("Nikogo jeszcze nie dodano. Zeskanuj kod QR bliskiej osoby z jej zakładki Status.")
                            .foregroundStyle(.secondary)
                            .padding(.vertical, 8)
                    } else {
                        ForEach(coordinator.followed) { person in
                            PersonRow(
                                person: person,
                                sighting: coordinator.latestSighting(for: person),
                                locatedSighting: coordinator.latestLocatedSighting(for: person),
                                statusSighting: coordinator.latestStatus(for: person),
                                now: now,
                                me: coordinator.location.currentFix,
                                heading: compass.heading,
                                locationDenied: Permissions.locationDenied(coordinator.location.authorization),
                                onShare: { shareFor = person },
                                onSearch: { searchFor = person },
                                onRemove: { removeCandidate = person }
                            )
                        }
                    }
                }
            }
            .listStyle(.insetGrouped)
            .navigationTitle("Bliscy")
            .onReceive(tick) { _ in now = Clock.now }
            .onAppear { compass.start() }
            .onDisappear { compass.stop() }
            .sheet(item: $scan) { kind in
                switch kind {
                case .person:
                    ScanSheet(title: "Dodaj bliskiego", hint: "Nakieruj aparat na kod QR z telefonu bliskiej osoby") { addPerson(from: $0) }
                case .rescue:
                    ScanSheet(title: "Token ratownika", hint: "Nakieruj aparat na kod tokenu od rodziny") { addRescue(from: $0) }
                }
            }
            .sheet(item: $shareFor) { person in
                RescueShareSheet(person: person)
            }
            .fullScreenCover(item: $searchFor) { person in
                NearbySearchView(person: person)
            }
            .confirmationDialog(
                "Usunąć \(removeCandidate?.name ?? "tę osobę") z bliskich?",
                isPresented: Binding(get: { removeCandidate != nil }, set: { if !$0 { removeCandidate = nil } }),
                titleVisibility: .visible
            ) {
                Button("Usuń", role: .destructive) {
                    if let person = removeCandidate { coordinator.removeFollowed(id: person.id) }
                    removeCandidate = nil
                }
                Button("Anuluj", role: .cancel) { removeCandidate = nil }
            }
        }
    }

    // Bez Bluetootha nie odbierzemy śladów bliskich, bez lokalizacji nie pokażemy kierunku
    private var permissionBanner: PermissionBanner? {
        switch coordinator.beacon.bluetoothState {
        case .unauthorized:
            return PermissionBanner(
                systemImage: "antenna.radiowaves.left.and.right.slash",
                title: "Brak zgody na Bluetooth",
                text: "Bez Bluetootha telefon nie odbierze śladów bliskich z siatki. Włącz go w Ustawienia → Odnalezieni → Bluetooth.",
                showsSettingsButton: true
            )
        case .poweredOff:
            return PermissionBanner(
                systemImage: "antenna.radiowaves.left.and.right.slash",
                title: "Bluetooth jest wyłączony",
                text: "Włącz Bluetooth w Centrum sterowania, żeby odbierać ślady bliskich.",
                showsSettingsButton: false
            )
        default:
            break
        }
        if Permissions.locationDenied(coordinator.location.authorization) && !coordinator.followed.isEmpty {
            return PermissionBanner(
                systemImage: "location.slash.fill",
                title: "Brak zgody na lokalizację",
                text: "Bez Twojej pozycji nie pokażemy, w którą stronę iść do bliskich. Status i czas ostatniego śladu działają dalej.",
                showsSettingsButton: true
            )
        }
        return nil
    }

    private func addButton(_ title: String, systemImage: String, tint: Color, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Label(title, systemImage: systemImage)
                .font(.title3.weight(.semibold))
                .frame(maxWidth: .infinity, minHeight: 52)
        }
        .buttonStyle(.borderedProminent)
        .tint(tint)
        .listRowInsets(EdgeInsets(top: 6, leading: 12, bottom: 6, trailing: 12))
    }

    // MARK: - Dodawanie z kodów

    private func addPerson(from payload: QrPayload) -> String? {
        guard case .person(let name, let secret) = payload else {
            return "To nie jest kod osoby. Token ratownika dodaj drugim przyciskiem."
        }
        if secret == coordinator.profile.secretBase64 {
            return "To Twój własny kod"
        }
        coordinator.addFollowed(FollowedPerson(id: Self.stableId("p", secret), name: name, secretBase64: secret))
        return nil
    }

    private func addRescue(from payload: QrPayload) -> String? {
        guard case .rescue(let label, let expiresAt, let tokens) = payload else {
            return "To nie jest token ratownika"
        }
        guard expiresAt > Clock.now else { return "Ten token już wygasł" }
        let result = coordinator.addFollowed(FollowedPerson(
            id: Self.stableId("r", tokens.joined()),
            name: label,
            rescueTokens: tokens,
            expiresAt: expiresAt
        ))
        if case .alreadyFollowed(let name) = result {
            return "\(name) już jest w Bliskich z kodu QR, token nie jest potrzebny"
        }
        return nil
    }

    // Ten sam kod zeskanowany drugi raz nadpisuje osobę zamiast ją dublować
    private static func stableId(_ prefix: String, _ source: String) -> String {
        let digest = SHA256.hash(data: Data(source.utf8))
        return prefix + "-" + String(Hex.string(Data(digest)).prefix(16))
    }
}

private struct PersonRow: View {
    let person: FollowedPerson
    let sighting: Sighting?
    // najnowszy ślad z GPS; najnowszy w ogóle bywa bez pozycji
    let locatedSighting: Sighting?
    let statusSighting: Sighting?
    let now: Int
    let me: LocationFix
    let heading: Double?
    let locationDenied: Bool
    let onShare: () -> Void
    let onSearch: () -> Void
    let onRemove: () -> Void

    private var isFresh: Bool {
        guard let s = sighting else { return false }
        return now - s.seenAt < 15 * 60
    }

    private var sourceText: String {
        if person.secretBase64 != nil { return "z kodu QR" }
        guard let expiresAt = person.expiresAt else { return "token ratownika" }
        if expiresAt <= now { return "token ratownika wygasł" }
        let date = Date(timeIntervalSince1970: TimeInterval(expiresAt))
        return "token ratownika do \(date.formatted(date: .omitted, time: .shortened))"
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 10) {
                Circle()
                    .fill(sighting == nil ? Color.gray : (isFresh ? Color.green : Color.orange))
                    .frame(width: 14, height: 14)
                Text(person.name)
                    .font(.title2.bold())
                Spacer()
                Menu {
                    if person.secretBase64 != nil {
                        Button { onShare() } label: { Label("Udostępnij ślad ratownikom", systemImage: "cross.case") }
                    }
                    Button(role: .destructive) { onRemove() } label: { Label("Usuń", systemImage: "trash") }
                } label: {
                    Image(systemName: "ellipsis.circle")
                        .font(.title2)
                }
            }

            if let statusSighting, let status = statusSighting.status {
                PersonStatusBadge(status: status, sighting: statusSighting, now: now)
            }

            // gdy ostatni ślad to sam status, plakietka wyżej już go pokazuje
            if sighting?.id != statusSighting?.id || statusSighting == nil {
                Text(Labels.status(sighting, now: now))
                    .font(.title3)
                    .foregroundStyle(sighting == nil ? Color.secondary : Color.primary)
                    .fixedSize(horizontal: false, vertical: true)
            }

            if let s = locatedSighting {
                RelativePositionView(me: me, sighting: s, heading: heading, locationDenied: locationDenied)
            }

            Button(action: onSearch) {
                Label("Szukaj w pobliżu", systemImage: "dot.radiowaves.left.and.right")
                    .font(.headline)
                    .frame(maxWidth: .infinity, minHeight: 44)
            }
            .buttonStyle(.borderedProminent)
            .tint(.blue)

            HStack {
                Text(sourceText)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                Spacer()
                if person.secretBase64 != nil {
                    Button("Udostępnij ślad ratownikom", action: onShare)
                        .font(.footnote.weight(.semibold))
                        .buttonStyle(.bordered)
                }
            }
        }
        .padding(.vertical, 6)
    }
}

// Status, który osoba wysłała sama przyciskiem „Daj znać bliskim”
private struct PersonStatusBadge: View {
    let status: PersonStatus
    let sighting: Sighting
    let now: Int

    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            Image(systemName: status.systemImage)
                .font(.system(size: 28, weight: .bold))
            VStack(alignment: .leading, spacing: 2) {
                Text(status.familyText)
                    .font(.title3.weight(.bold))
                    .fixedSize(horizontal: false, vertical: true)
                Text("\(Labels.ago(seconds: max(0, now - sighting.seenAt))), \(Labels.hops(sighting.hops))")
                    .font(.callout)
            }
            Spacer(minLength: 0)
        }
        .foregroundStyle(status.textColor)
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(status.color, in: RoundedRectangle(cornerRadius: 14))
        .accessibilityElement(children: .combine)
    }
}

// Odległość i kierunek od mojego telefonu do miejsca, w którym ktoś zapisał ślad.
// Liczone tylko z GPS, więc działa w trybie samolotowym.
private struct RelativePositionView: View {
    let me: LocationFix
    let sighting: Sighting
    // kierunek telefonu z kompasu; bez niego strzałka pokazuje kierunek względem północy
    let heading: Double?
    let locationDenied: Bool

    var body: some View {
        if locationDenied {
            Label("Włącz lokalizację, żeby zobaczyć kierunek do tej osoby", systemImage: "location.slash")
                .font(.callout)
                .foregroundStyle(.secondary)
        } else if me.accuracyM < 0 {
            Label("Czekam na Twoją pozycję GPS, żeby pokazać kierunek", systemImage: "location.slash")
                .font(.callout)
                .foregroundStyle(.secondary)
        } else {
            let target = LocationFix(lat: sighting.lat, lon: sighting.lon, accuracyM: sighting.accuracyM)
            let meters = Geo.distance(from: me, to: target)
            let bearing = Geo.bearing(from: me, to: target)
            // błąd obu GPS-ów plus to, jak daleko od przechodnia była osoba
            let uncertainty = me.accuracyM + sighting.accuracyM + sighting.distanceMeters

            HStack(spacing: 12) {
                if meters > uncertainty {
                    Image(systemName: "location.north.fill")
                        .font(.system(size: 26, weight: .bold))
                        .rotationEffect(.degrees(bearing - (heading ?? 0)))
                        .foregroundStyle(.orange)
                        .frame(width: 34, height: 34)
                        .accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: 2) {
                        Text("\(Geo.distanceText(meters)) \(Geo.directionText(bearing))")
                            .font(.title3.weight(.semibold))
                        Text("od Ciebie, \(heading == nil ? "strzałka względem północy" : "strzałka według kompasu"), ±\(Int(uncertainty.rounded())) m")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                } else {
                    Image(systemName: "figure.wave")
                        .font(.system(size: 26, weight: .bold))
                        .foregroundStyle(.green)
                        .frame(width: 34, height: 34)
                        .accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Tuż obok Ciebie")
                            .font(.title3.weight(.semibold))
                        Text("w granicach dokładności GPS (±\(Int(uncertainty.rounded())) m)")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                }
            }
            .padding(10)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.orange.opacity(0.12), in: RoundedRectangle(cornerRadius: 14))
            .accessibilityElement(children: .combine)
        }
    }
}

enum Geo {
    private static let earthRadius = 6_371_000.0

    // haversine
    static func distance(from a: LocationFix, to b: LocationFix) -> Double {
        let lat1 = a.lat * .pi / 180
        let lat2 = b.lat * .pi / 180
        let dLat = lat2 - lat1
        let dLon = (b.lon - a.lon) * .pi / 180
        let h = sin(dLat / 2) * sin(dLat / 2) + cos(lat1) * cos(lat2) * sin(dLon / 2) * sin(dLon / 2)
        return 2 * earthRadius * asin(min(1, sqrt(h)))
    }

    // azymut w stopniach: 0 = północ, 90 = wschód
    static func bearing(from a: LocationFix, to b: LocationFix) -> Double {
        let lat1 = a.lat * .pi / 180
        let lat2 = b.lat * .pi / 180
        let dLon = (b.lon - a.lon) * .pi / 180
        let y = sin(dLon) * cos(lat2)
        let x = cos(lat1) * sin(lat2) - sin(lat1) * cos(lat2) * cos(dLon)
        let degrees = atan2(y, x) * 180 / .pi
        return (degrees + 360).truncatingRemainder(dividingBy: 360)
    }

    static func directionText(_ bearing: Double) -> String {
        let names = [
            "na północ", "na północny wschód", "na wschód", "na południowy wschód",
            "na południe", "na południowy zachód", "na zachód", "na północny zachód",
        ]
        let index = Int((bearing / 45).rounded()) % names.count
        return names[index]
    }

    // „ok. 40 m”, „ok. 350 m”, „ok. 1,2 km”
    static func distanceText(_ meters: Double) -> String {
        if meters < 100 { return "ok. \(max(5, Int((meters / 5).rounded()) * 5)) m" }
        if meters < 1000 { return "ok. \(Int((meters / 10).rounded()) * 10) m" }
        let km = (meters / 100).rounded() / 10
        return "ok. " + String(format: "%.1f", km).replacingOccurrences(of: ".", with: ",") + " km"
    }
}
