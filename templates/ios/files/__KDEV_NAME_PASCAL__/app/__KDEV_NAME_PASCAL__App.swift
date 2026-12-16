import SwiftUI

/// App entry point. Builds the dependency container once and shows the home screen.
@main
struct __KDEV_NAME_PASCAL__App: App {
    private let container = AppContainer()

    var body: some Scene {
        WindowGroup {
            HomeScreen(viewModel: container.homeViewModel())
        }
    }
}
