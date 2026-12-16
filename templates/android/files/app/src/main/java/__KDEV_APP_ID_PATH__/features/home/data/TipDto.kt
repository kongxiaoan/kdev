package __KDEV_APP_ID__.features.home.data

/** Raw tip as a data source returns it. Field names follow the source, not the domain. */
data class TipDto(
    val id: String,
    val title: String,
    val text: String,
)
