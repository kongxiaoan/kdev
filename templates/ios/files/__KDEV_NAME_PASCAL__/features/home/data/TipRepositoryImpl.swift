/// Data layer: implements `TipRepository` by reading `TipLocalDataSource`
/// and mapping each `TipDto` to a `Tip`.
struct TipRepositoryImpl: TipRepository {
    private let localDataSource: TipLocalDataSource

    init(localDataSource: TipLocalDataSource) {
        self.localDataSource = localDataSource
    }

    func getTips() async throws -> [Tip] {
        await localDataSource.fetchTips().map(TipMapper.toEntity)
    }
}
