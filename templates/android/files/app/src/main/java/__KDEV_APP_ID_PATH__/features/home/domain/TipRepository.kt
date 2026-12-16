package __KDEV_APP_ID__.features.home.domain

/** Domain contract for loading tips. Implemented in the data layer. */
interface TipRepository {
    suspend fun getTips(): List<Tip>
}
