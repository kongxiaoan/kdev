/// Hand-written dependency injection: the only place that decides which implementation
/// of each interface the app uses. Screens get their ViewModels from here.
@MainActor
final class AppContainer {
    private let getTipsUseCase: GetTipsUseCase

    init() {
        let tipRepository = TipRepositoryImpl(localDataSource: TipLocalDataSource())
        getTipsUseCase = GetTipsUseCase(tipRepository: tipRepository)
    }

    func homeViewModel() -> HomeViewModel {
        HomeViewModel(getTips: getTipsUseCase)
    }
}
