package __KDEV_APP_ID__.features.home.presentation

import __KDEV_APP_ID__.features.home.domain.Tip

/** Everything the home screen shows right now. Immutable; the ViewModel replaces it. */
data class HomeUiState(
    val isLoading: Boolean = false,
    val tips: List<Tip> = emptyList(),
    val error: String? = null,
)
