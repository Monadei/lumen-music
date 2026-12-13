package com.lumen.music.data.remote

import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.ResponseBody.Companion.toResponseBody
import org.junit.Assert.assertEquals
import org.junit.Test
import retrofit2.Retrofit

class LumenJsonConverterFactoryTest {

    @Test
    fun decodesDtoAndIgnoresUnknownKeys() {
        val json = Json {
            ignoreUnknownKeys = true
            explicitNulls = false
        }
        val retrofit = Retrofit.Builder()
            .baseUrl("https://example.com/")
            .build()
        val converter = LumenJsonConverterFactory(json).responseBodyConverter(
            LrclibTrackDto::class.java,
            emptyArray(),
            retrofit
        )
        val body = """
            {
              "id": 7,
              "trackName": "Night Wave",
              "artistName": "Lumen",
              "duration": 123.5,
              "syncedLyrics": "[00:01.00]Hello",
              "unknownField": true
            }
        """.trimIndent().toResponseBody("application/json".toMediaType())

        val dto = converter.convert(body) as LrclibTrackDto

        assertEquals(7L, dto.id)
        assertEquals("Night Wave", dto.trackName)
        assertEquals("Lumen", dto.artistName)
        assertEquals(123.5, dto.duration, 0.001)
        assertEquals("[00:01.00]Hello", dto.syncedLyrics)
    }
}
