import SwiftUI

struct ContentView: View {
    @EnvironmentObject private var coordinator: MeshCoordinator

    var body: some View {
        TabView {
            StatusView()
                .tabItem { Label("Status", systemImage: "antenna.radiowaves.left.and.right") }

            FollowedView()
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
        .onboarding()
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
