import SwiftUI

struct ContentView: View {
    @EnvironmentObject private var coordinator: MeshCoordinator

    var body: some View {
        TabView {
            PlaceholderTab(title: "Status", systemImage: "antenna.radiowaves.left.and.right")
                .tabItem { Label("Status", systemImage: "antenna.radiowaves.left.and.right") }

            PlaceholderTab(title: "Bliscy", systemImage: "person.2.fill")
                .tabItem { Label("Bliscy", systemImage: "person.2.fill") }

            SightingMapView()
                .tabItem { Label("Mapa", systemImage: "map.fill") }

            DiagnosticsView()
                .tabItem { Label("Diagnostyka", systemImage: "waveform.path.ecg") }
        }
        .overlay(alignment: .top) {
            if let toast = coordinator.toast {
                ToastBanner(toast: toast) { coordinator.toast = nil }
                    .padding(.horizontal, 12)
                    .padding(.top, 8)
                    .transition(.move(edge: .top).combined(with: .opacity))
            }
        }
        .animation(.spring(response: 0.35, dampingFraction: 0.8), value: coordinator.toast)
    }
}

// Duży, kontrastowy komunikat trybu demo, widoczny z daleka na scenie
private struct ToastBanner: View {
    let toast: MeshCoordinator.Toast
    let onTap: () -> Void

    var body: some View {
        HStack(spacing: 14) {
            Image(systemName: "dot.radiowaves.left.and.right")
                .font(.system(size: 30, weight: .bold))
            VStack(alignment: .leading, spacing: 4) {
                Text(toast.title)
                    .font(.title2.bold())
                    .lineLimit(2)
                    .minimumScaleFactor(0.7)
                if let subtitle = toast.subtitle {
                    Text(subtitle)
                        .font(.title3)
                        .lineLimit(2)
                        .minimumScaleFactor(0.7)
                }
            }
            Spacer(minLength: 0)
        }
        .foregroundStyle(.black)
        .padding(.horizontal, 18)
        .padding(.vertical, 16)
        .frame(maxWidth: .infinity)
        .background(Color.orange, in: RoundedRectangle(cornerRadius: 22))
        .shadow(color: .black.opacity(0.5), radius: 12, y: 6)
        .onTapGesture(perform: onTap)
        .accessibilityElement(children: .combine)
    }
}

private struct PlaceholderTab: View {
    let title: String
    let systemImage: String

    private var version: String {
        let info = Bundle.main.infoDictionary
        let short = info?["CFBundleShortVersionString"] as? String ?? "?"
        let build = info?["CFBundleVersion"] as? String ?? "?"
        return "\(short) (\(build))"
    }

    var body: some View {
        VStack(spacing: 16) {
            Image(systemName: systemImage)
                .font(.system(size: 56, weight: .semibold))
                .foregroundStyle(.tint)
            Text(title)
                .font(.largeTitle.bold())
            Text("Odnalezieni działa. Ta zakładka jeszcze powstaje.")
                .font(.title3)
                .multilineTextAlignment(.center)
                .foregroundStyle(.secondary)
            Text("Wersja \(version)")
                .font(.footnote.monospaced())
                .foregroundStyle(.secondary)
        }
        .padding(24)
    }
}
