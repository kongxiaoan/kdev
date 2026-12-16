package __KDEV_APP_ID__.features.home.fakes

import __KDEV_APP_ID__.features.home.domain.Tip
import __KDEV_APP_ID__.features.home.domain.TipRepository

/** Test double for [TipRepository]: returns the given tips or throws the given error. */
class FakeTipRepository(private val result: Result<List<Tip>>) : TipRepository {
    override suspend fun getTips(): List<Tip> = result.getOrThrow()
}
