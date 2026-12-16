package __KDEV_APP_ID__.features.home.data

import org.junit.Assert.assertEquals
import org.junit.Test

class TipMapperTest {
    @Test
    fun maps_text_to_trimmed_body() {
        val dto = TipDto(id = "1", title = "Title", text = "  hi  ")

        val tip = TipMapper.toEntity(dto)

        assertEquals("hi", tip.body)
    }
}
