package __KDEV_APP_ID__.features.home.data

import javax.inject.Inject

/** Local data source with hard-coded tips, so the app runs without a backend. */
class TipLocalDataSource @Inject constructor() {
    suspend fun fetchTips(): List<TipDto> = listOf(
        TipDto(
            id = "layers",
            title = "Three layers",
            text = "  Presentation and Data both depend on Domain. Domain depends on nothing.  ",
        ),
        TipDto(
            id = "suffix",
            title = "Names tell you where",
            text = "  A class suffix tells you its layer: Screen, ViewModel, UseCase, Repository, DataSource.  ",
        ),
        TipDto(
            id = "tiers",
            title = "Only the layers you need",
            text = "  Add a UseCase only when there is a business rule to put in it.  ",
        ),
    )
}
