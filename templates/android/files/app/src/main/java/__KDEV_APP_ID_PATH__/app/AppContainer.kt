package __KDEV_APP_ID__.app

import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import __KDEV_APP_ID__.features.home.data.TipLocalDataSource
import __KDEV_APP_ID__.features.home.data.TipRepositoryImpl
import __KDEV_APP_ID__.features.home.domain.TipRepository
import __KDEV_APP_ID__.features.home.presentation.HomeViewModel

/**
 * Hand-written dependency injection. This is the only place that knows which
 * implementation sits behind each interface.
 */
class AppContainer {
    private val tipLocalDataSource = TipLocalDataSource()
    private val tipRepository: TipRepository = TipRepositoryImpl(tipLocalDataSource)

    val homeViewModelFactory: ViewModelProvider.Factory = viewModelFactory {
        initializer { HomeViewModel(tipRepository) }
    }
}
