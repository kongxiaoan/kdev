package __KDEV_APP_ID__.features.home.domain

import __KDEV_APP_ID__.features.home.fakes.FakeTipRepository
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Test

class GetTipsUseCaseTest {
    @Test
    fun hides_tips_without_body() = runTest {
        val tips = listOf(Tip(id = "1", title = "Kept", body = "Text"), Tip(id = "2", title = "Hidden", body = "  "))

        val result = GetTipsUseCase(FakeTipRepository(Result.success(tips)))()

        assertEquals(listOf("1"), result.map { it.id })
    }

    @Test
    fun sorts_tips_by_title() = runTest {
        val tips = listOf(Tip(id = "b", title = "beta", body = "x"), Tip(id = "a", title = "Alpha", body = "x"))

        val result = GetTipsUseCase(FakeTipRepository(Result.success(tips)))()

        assertEquals(listOf("a", "b"), result.map { it.id })
    }
}
