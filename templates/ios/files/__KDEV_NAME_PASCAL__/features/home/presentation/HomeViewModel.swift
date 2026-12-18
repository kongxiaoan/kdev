import Foundation
import Observation

/// Presentation layer: holds the home screen state and loads tips through `GetTipsUseCase`.
@MainActor
@Observable
final class HomeViewModel {
    private(set) var uiState = HomeUiState()
    private let getTips: GetTipsUseCase

    init(getTips: GetTipsUseCase) {
        self.getTips = getTips
    }

    func refresh() async {
        uiState.isLoading = true
        uiState.error = nil
        do {
            uiState.tips = try await getTips()
        } catch {
            uiState.tips = []
            uiState.error = error.localizedDescription
        }
        uiState.isLoading = false
    }
}
