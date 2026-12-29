package __KDEV_APP_ID__.app

import __KDEV_APP_ID__.features.home.data.TipRepositoryImpl
import __KDEV_APP_ID__.features.home.domain.TipRepository
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton

/**
 * Tells Hilt which implementation sits behind each interface. This is the only place that knows.
 * Classes with an `@Inject` constructor don't need an entry here.
 */
@Module
@InstallIn(SingletonComponent::class)
interface AppModule {
    @Binds
    @Singleton
    fun bindTipRepository(impl: TipRepositoryImpl): TipRepository
}
