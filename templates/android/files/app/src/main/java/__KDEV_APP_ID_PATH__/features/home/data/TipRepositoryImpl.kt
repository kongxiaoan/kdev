package __KDEV_APP_ID__.features.home.data

import __KDEV_APP_ID__.features.home.domain.Tip
import __KDEV_APP_ID__.features.home.domain.TipRepository
import javax.inject.Inject

/** Data-layer implementation of [TipRepository]: reads from the local source and maps to entities. */
class TipRepositoryImpl @Inject constructor(
    private val localDataSource: TipLocalDataSource,
) : TipRepository {
    override suspend fun getTips(): List<Tip> =
        localDataSource.fetchTips().map(TipMapper::toEntity)
}
