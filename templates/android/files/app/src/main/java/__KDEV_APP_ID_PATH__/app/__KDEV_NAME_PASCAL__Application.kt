package __KDEV_APP_ID__.app

import android.app.Application

/** App entry point. Owns the [AppContainer] that lives as long as the process. */
class __KDEV_NAME_PASCAL__Application : Application() {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer()
    }
}
