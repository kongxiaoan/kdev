package __KDEV_APP_ID__.features.home.presentation

import __KDEV_APP_ID__.features.home.domain.GetTipsUseCase
import __KDEV_APP_ID__.features.home.domain.Tip
import __KDEV_APP_ID__.features.home.fakes.FakeTipRepository
import __KDEV_APP_ID__.testing.MainDispatcherRule
import java.io.IOException
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

class HomeViewModelTest {
    @get:Rule
    val mainDispatcherRule = MainDispatcherRule()

    @Test
    fun shows_tips_after_refresh() = runTest {
        val tips = listOf(
            Tip(id = "1", title = "First", body = "One"),
            Tip(id = "2", title = "Second", body = "Two"),
        )
        val viewModel = HomeViewModel(GetTipsUseCase(FakeTipRepository(Result.success(tips))))

        viewModel.refresh()
        advanceUntilIdle()

        val state = viewModel.uiState.value
        assertEquals(2, state.tips.size)
        assertFalse(state.isLoading)
    }

    @Test
    fun shows_error_when_load_fails() = runTest {
        val viewModel = HomeViewModel(GetTipsUseCase(FakeTipRepository(Result.failure(IOException("Network error")))))

        viewModel.refresh()
        advanceUntilIdle()

        val state = viewModel.uiState.value
        assertEquals("Network error", state.error)
        assertTrue(state.tips.isEmpty())
    }
}
