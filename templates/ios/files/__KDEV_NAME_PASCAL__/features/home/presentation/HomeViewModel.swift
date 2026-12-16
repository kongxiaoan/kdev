import Foundation
import Observation

/// Presentation layer: holds the home screen state and loads tips through `TipRepository`.
@MainActor
@Observable
final class HomeViewModel {
    private(set) var uiState = HomeUiState()
    private let tipRepository: any TipRepository

    init(tipRepository: any TipRepository) {
        self.tipRepository = tipRepository
    }

    func refresh() async {
        uiState.isLoading = true
        uiState.error = nil
        do {
            uiState.tips = try await tipRepository.getTips()
        } catch {
            uiState.tips = []
            uiState.error = error.localizedDescription
        }
        uiState.isLoading = false
    }
}
