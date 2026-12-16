package __KDEV_APP_ID__.features.home.data

import __KDEV_APP_ID__.features.home.domain.Tip

/** Converts [TipDto] into the domain [Tip]. */
object TipMapper {
    fun toEntity(dto: TipDto): Tip = Tip(
        id = dto.id,
        title = dto.title,
        body = dto.text.trim(),
    )
}
