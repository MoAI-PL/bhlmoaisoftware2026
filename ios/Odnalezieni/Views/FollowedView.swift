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
    // co 10 s odświeża „N min temu”
    @State private var now = Clock.now
    private let tick = Timer.publish(every: 10, on: .main, in: .common).autoconnect()

    var body: some View {
        NavigationStack {
            List {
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
                                now: now,
                                onShare: { shareFor = person },
                                onRemove: { removeCandidate = person }
                            )
                        }
                    }
                }
            }
            .listStyle(.insetGrouped)
            .navigationTitle("Bliscy")
            .onReceive(tick) { _ in now = Clock.now }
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
        coordinator.addFollowed(FollowedPerson(
            id: Self.stableId("r", tokens.joined()),
            name: label,
            rescueTokens: tokens,
            expiresAt: expiresAt
        ))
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
    let now: Int
    let onShare: () -> Void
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

            Text(Labels.status(sighting, now: now))
                .font(.title3)
                .foregroundStyle(sighting == nil ? Color.secondary : Color.primary)
                .fixedSize(horizontal: false, vertical: true)

            if let s = sighting, s.hasLocation {
                Text(String(format: "%.5f, %.5f (±%.0f m)", s.lat, s.lon, s.accuracyM))
                    .font(.footnote.monospaced())
                    .foregroundStyle(.secondary)
            }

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
