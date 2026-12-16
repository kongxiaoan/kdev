import SwiftUI

/// Presentation layer: renders `HomeUiState` and forwards user actions to `HomeViewModel`.
struct HomeScreen: View {
    @State private var viewModel: HomeViewModel

    init(viewModel: HomeViewModel) {
        _viewModel = State(initialValue: viewModel)
    }

    var body: some View {
        NavigationStack {
            content
                .navigationTitle("__KDEV_APP_NAME__")
        }
        .task { await viewModel.refresh() }
    }

    @ViewBuilder
    private var content: some View {
        let state = viewModel.uiState
        if state.isLoading && state.tips.isEmpty {
            ProgressView()
        } else if let error = state.error {
            ContentUnavailableView {
                Label("Something went wrong", systemImage: "exclamationmark.triangle")
            } description: {
                Text(error)
            } actions: {
                Button("Retry") {
                    Task { await viewModel.refresh() }
                }
            }
        } else {
            List(state.tips) { tip in
                VStack(alignment: .leading, spacing: 4) {
                    Text(tip.title)
                        .font(.headline)
                    Text(tip.body)
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
            }
            .refreshable { await viewModel.refresh() }
        }
    }
}

#Preview {
    HomeScreen(viewModel: AppContainer().homeViewModel())
}
