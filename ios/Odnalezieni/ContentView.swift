import SwiftUI

struct ContentView: View {
    var body: some View {
        TabView {
            PlaceholderTab(title: "Status", systemImage: "antenna.radiowaves.left.and.right")
                .tabItem { Label("Status", systemImage: "antenna.radiowaves.left.and.right") }

            PlaceholderTab(title: "Bliscy", systemImage: "person.2.fill")
                .tabItem { Label("Bliscy", systemImage: "person.2.fill") }

            PlaceholderTab(title: "Mapa", systemImage: "map.fill")
                .tabItem { Label("Mapa", systemImage: "map.fill") }

            PlaceholderTab(title: "Diagnostyka", systemImage: "waveform.path.ecg")
                .tabItem { Label("Diagnostyka", systemImage: "waveform.path.ecg") }
        }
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
