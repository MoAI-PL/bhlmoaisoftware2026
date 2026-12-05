import SwiftUI

@main
struct OdnalezieniApp: App {
    @StateObject private var coordinator = MeshCoordinator()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(coordinator)
                .preferredColorScheme(.dark)
                .onAppear { coordinator.start() }
        }
    }
}
