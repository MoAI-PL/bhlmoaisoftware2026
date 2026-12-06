import CoreLocation
import SwiftUI
import UIKit

// „Szukaj w pobliżu”: odległość na żywo z siły sygnału Bluetooth bliskiej osoby.
// Kierunku nie znamy, więc ekran działa jak gra w ciepło-zimno: kolor i wibracja mówią, czy jesteś bliżej.
struct NearbySearchView: View {
    @EnvironmentObject private var coordinator: MeshCoordinator
    @Environment(\.dismiss) private var dismiss
    let person: FollowedPerson

    // poniżej tej odległości ekran jest czerwony, powyżej far niebieski
    static let nearMeters = 2.0
    static let farMeters = 30.0

    @State private var idleTimerWasDisabled = false
    @StateObject private var compass = Compass()

    var body: some View {
        TimelineView(.periodic(from: .now, by: 0.5)) { _ in
            let signal = coordinator.liveSignal(for: person)
            ZStack {
                heatColor(for: signal?.meters)
                    .ignoresSafeArea()
                    .animation(.easeInOut(duration: 0.5), value: signal.map { Self.heat($0.meters) })

                VStack(spacing: 24) {
                    header
                    Spacer()
                    if let signal {
                        distanceBlock(signal)
                    } else {
                        noSignalBlock
                    }
                    Spacer()
                    footer(live: signal != nil)
                }
                .padding(24)
                .foregroundStyle(.white)
            }
        }
        .task { await hapticLoop() }
        .onAppear {
            // ekran nie gaśnie w trakcie szukania, bo iOS przycina Bluetooth po wygaszeniu
            idleTimerWasDisabled = UIApplication.shared.isIdleTimerDisabled
            UIApplication.shared.isIdleTimerDisabled = true
            compass.start()
        }
        .onDisappear {
            UIApplication.shared.isIdleTimerDisabled = idleTimerWasDisabled
            compass.stop()
        }
    }

    // MARK: - Części ekranu

    private var header: some View {
        HStack {
            VStack(alignment: .leading, spacing: 4) {
                Text("Szukasz")
                    .font(.headline)
                    .opacity(0.8)
                Text(person.name)
                    .font(.largeTitle.bold())
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
            }
            Spacer()
            Button {
                dismiss()
            } label: {
                Text("Zakończ")
                    .font(.title3.weight(.semibold))
                    .padding(.horizontal, 18)
                    .padding(.vertical, 10)
                    .background(.black.opacity(0.35), in: Capsule())
            }
        }
    }

    private func distanceBlock(_ signal: (meters: Double, rssi: Double, secondsAgo: Double)) -> some View {
        VStack(spacing: 12) {
            // wyraźne odróżnienie od trybu „ostatni zapis”
            Label("NA ŻYWO: słyszę telefon tej osoby", systemImage: "dot.radiowaves.left.and.right")
                .font(.headline.weight(.black))
                .foregroundStyle(.black)
                .padding(.horizontal, 16)
                .padding(.vertical, 8)
                .background(Color.green, in: Capsule())
            Text(Self.distanceText(signal.meters))
                .font(.system(size: 96, weight: .heavy, design: .rounded))
                .minimumScaleFactor(0.4)
                .lineLimit(1)
                .monospacedDigit()
            Text(Self.hint(signal.meters))
                .font(.title2.weight(.semibold))
                .multilineTextAlignment(.center)
            Text(String(format: "sygnał %.0f dBm, %.1f s temu", signal.rssi, signal.secondsAgo))
                .font(.footnote.monospaced())
                .opacity(0.75)
        }
        .accessibilityElement(children: .combine)
    }

    // Bez sygnału na żywo prowadzimy do ostatniego zapisu lokalizacji, żeby było od czego zacząć
    private var noSignalBlock: some View {
        let last = coordinator.latestSighting(for: person)
        let located = coordinator.latestLocatedSighting(for: person)
        return VStack(spacing: 14) {
            Label("Brak sygnału na żywo", systemImage: "antenna.radiowaves.left.and.right.slash")
                .font(.headline)
                .opacity(0.8)
            if let located {
                lastRecordBlock(located)
            } else {
                Text(last == nil
                     ? "Nie ma jeszcze żadnego zapisu tej osoby. Zostań w zasięgu telefonów, ślad może dotrzeć później."
                     : "Ostatni zapis jest bez pozycji GPS: \(Labels.status(last, now: Clock.now))")
                    .font(.title3.weight(.semibold))
                    .multilineTextAlignment(.center)
            }
        }
    }

    private func lastRecordBlock(_ s: Sighting) -> some View {
        let me = coordinator.location.currentFix
        let target = LocationFix(lat: s.lat, lon: s.lon, accuracyM: s.accuracyM)
        // niepewność miejsca: GPS telefonu, który zapisał ślad, plus odległość z siły sygnału
        let radius = max(10, s.accuracyM + min(s.distanceMeters, 50))
        let distance = me.accuracyM < 0 ? nil : Geo.distance(from: me, to: target)
        // w budynku GPS bywa niedokładny o setki metrów, wtedy uczciwie o tym mówimy
        let myGpsPoor = me.accuracyM > 100

        return VStack(spacing: 14) {
            VStack(spacing: 6) {
                Text("OSTATNI ZAPIS LOKALIZACJI")
                    .font(.title2.weight(.black))
                    .underline(true, color: .black)
                Text("To nie jest pozycja na żywo. Tak było \(Labels.ago(seconds: max(0, Clock.now - s.seenAt))), o \(Self.clock(s.seenAt)).")
                    .font(.callout.weight(.semibold))
                    .multilineTextAlignment(.center)
            }
            .foregroundStyle(.black)
            .padding(14)
            .frame(maxWidth: .infinity)
            .background(Color.yellow, in: RoundedRectangle(cornerRadius: 16))

            if let distance {
                if distance <= radius + min(me.accuracyM, 30) {
                    Image(systemName: "scope")
                        .font(.system(size: 88, weight: .bold))
                    Text("Jesteś w miejscu ostatniego zapisu")
                        .font(.title.bold())
                        .multilineTextAlignment(.center)
                    Text("Rozejrzyj się i zawołaj. Gdy Twój telefon usłyszy telefon tej osoby, ekran zmieni kolor.")
                        .font(.title3)
                        .multilineTextAlignment(.center)
                } else {
                    let bearing = Geo.bearing(from: me, to: target)
                    Image(systemName: "location.north.fill")
                        .font(.system(size: 100, weight: .bold))
                        .rotationEffect(.degrees(bearing - (compass.heading ?? 0)))
                    Text(Geo.distanceText(distance))
                        .font(.system(size: 64, weight: .heavy, design: .rounded))
                        .minimumScaleFactor(0.5)
                        .lineLimit(1)
                    Text("do miejsca zapisu, \(Geo.directionText(bearing))")
                        .font(.title3.weight(.semibold))
                        .multilineTextAlignment(.center)
                    if myGpsPoor {
                        Text("Twój GPS jest niedokładny (±\(Int(me.accuracyM)) m). Podejdź do okna albo wyjdź na zewnątrz.")
                            .font(.callout.weight(.semibold))
                            .multilineTextAlignment(.center)
                    }
                    if compass.heading == nil {
                        Text("Kompas niedostępny: strzałka zakłada, że góra ekranu to północ.")
                            .font(.footnote)
                            .opacity(0.8)
                    }
                }
            } else {
                Text("Brak Twojej pozycji GPS. Podejdź do okna albo wyjdź na zewnątrz, żeby zobaczyć kierunek.")
                    .font(.title3.weight(.semibold))
                    .multilineTextAlignment(.center)
            }

            Text("Dokładność miejsca ok. ±\(Int(radius)) m, \(Self.source(of: s))")
                .font(.footnote)
                .multilineTextAlignment(.center)
                .opacity(0.8)
        }
    }

    static func clock(_ unixSeconds: Int) -> String {
        Date(timeIntervalSince1970: TimeInterval(unixSeconds)).formatted(date: .omitted, time: .shortened)
    }

    static func source(of s: Sighting) -> String {
        if s.status != nil { return "wpis wysłany przez samą osobę (\(Labels.hops(s.hops)))" }
        if s.hops == 0 { return "zapisał go Twój telefon" }
        return "zapisał go telefon obok (\(Labels.hops(s.hops)))"
    }

    private func footer(live: Bool) -> some View {
        Text(live
             ? "Odległość to przybliżenie z siły sygnału. Idź powoli i patrz, czy liczba maleje."
             : "Kierunek i odległość liczone z GPS do miejsca ostatniego zapisu, nie do samej osoby.")
            .font(.callout)
            .multilineTextAlignment(.center)
            .opacity(0.8)
    }

    // MARK: - Kolor: niebieski daleko, czerwony blisko

    private func heatColor(for meters: Double?) -> Color {
        guard let meters else { return Color(white: 0.12) }
        // barwa od niebieskiej (0,62) przez zieleń i żółć do czerwonej (0)
        return Color(hue: 0.62 * (1 - Self.heat(meters)), saturation: 0.85, brightness: 0.7)
    }

    // 0 = daleko, 1 = blisko; skala logarytmiczna, bo RSSI też jest logarytmiczne
    static func heat(_ meters: Double) -> Double {
        let near = log(nearMeters)
        let far = log(farMeters)
        let value = (far - log(max(meters, 0.1))) / (far - near)
        return min(1, max(0, value))
    }

    static func distanceText(_ meters: Double) -> String {
        if meters < 1 { return "< 1 m" }
        if meters < 10 { return "ok. \(Int(meters.rounded())) m" }
        return Geo.distanceText(meters)
    }

    static func hint(_ meters: Double) -> String {
        if meters < nearMeters { return "Tuż obok, rozejrzyj się" }
        if meters < 10 { return "Bardzo blisko" }
        if meters < farMeters { return "Ciepło, idź dalej" }
        return "Zimno, sygnał jest słaby"
    }

    // MARK: - Wibracja coraz częstsza, gdy jesteś bliżej

    private func hapticLoop() async {
        let light = UIImpactFeedbackGenerator(style: .light)
        let heavy = UIImpactFeedbackGenerator(style: .heavy)
        while !Task.isCancelled {
            guard let signal = coordinator.liveSignal(for: person) else {
                try? await Task.sleep(nanoseconds: 500_000_000)
                continue
            }
            let heat = Self.heat(signal.meters)
            if signal.meters < Self.nearMeters {
                heavy.impactOccurred()
            } else {
                light.impactOccurred(intensity: 0.4 + 0.6 * heat)
            }
            // od 1,5 s daleko do 0,2 s tuż obok
            let interval = 1.5 - 1.3 * heat
            try? await Task.sleep(nanoseconds: UInt64(interval * 1_000_000_000))
        }
    }
}

// Kompas do strzałki. To magnetometr telefonu, więc działa też bez internetu i w trybie samolotowym.
final class Compass: NSObject, ObservableObject, CLLocationManagerDelegate {
    @Published private(set) var heading: Double?
    private let manager = CLLocationManager()

    override init() {
        super.init()
        manager.delegate = self
        manager.headingFilter = 3
    }

    func start() {
        guard CLLocationManager.headingAvailable() else { return }
        manager.startUpdatingHeading()
    }

    func stop() {
        manager.stopUpdatingHeading()
    }

    func locationManager(_ manager: CLLocationManager, didUpdateHeading newHeading: CLHeading) {
        // prawdziwa północ, a gdy jej nie ma, magnetyczna
        heading = newHeading.trueHeading >= 0 ? newHeading.trueHeading : newHeading.magneticHeading
    }
}
