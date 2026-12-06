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
                    footer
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
        }
        .onDisappear {
            UIApplication.shared.isIdleTimerDisabled = idleTimerWasDisabled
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

    private var noSignalBlock: some View {
        VStack(spacing: 16) {
            Image(systemName: "antenna.radiowaves.left.and.right.slash")
                .font(.system(size: 64, weight: .bold))
            Text("Brak sygnału, podejdź bliżej miejsca śladu")
                .font(.title.bold())
                .multilineTextAlignment(.center)
            Text(Labels.status(coordinator.latestSighting(for: person), now: Clock.now))
                .font(.title3)
                .multilineTextAlignment(.center)
                .opacity(0.8)
        }
    }

    private var footer: some View {
        Text("Odległość to przybliżenie z siły sygnału. Idź powoli i patrz, czy liczba maleje.")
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
