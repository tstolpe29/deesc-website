import SwiftUI
import AVFAudio

@main
struct SandRelayApp: App {
    init() {
        // Game audio respects the silent switch and can mix with the player's music.
        try? AVAudioSession.sharedInstance().setCategory(.ambient, mode: .default, options: [.mixWithOthers])
    }

    var body: some Scene {
        WindowGroup {
            ContentView()
                .preferredColorScheme(.dark)
        }
    }
}
