/// Hand-written dependency injection: the only place that decides which implementation
/// of each interface the app uses. Screens get their ViewModels from here.
@MainActor
final class AppContainer {
    private let tipRepository: any TipRepository

    init() {
        tipRepository = TipRepositoryImpl(localDataSource: TipLocalDataSource())
    }

    func homeViewModel() -> HomeViewModel {
        HomeViewModel(tipRepository: tipRepository)
    }
}
