import Foundation

/// Domain business rule for the home screen: tips without a body are hidden and the rest are
/// sorted by title. It holds a rule, so it is a UseCase (tier T3); the ViewModel calls it
/// instead of the repository.
struct GetTipsUseCase: Sendable {
    private let tipRepository: any TipRepository

    init(tipRepository: any TipRepository) {
        self.tipRepository = tipRepository
    }

    func callAsFunction() async throws -> [Tip] {
        try await tipRepository.getTips()
            .filter { !$0.body.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
            .sorted { $0.title.localizedCaseInsensitiveCompare($1.title) == .orderedAscending }
    }
}
