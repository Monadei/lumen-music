package com.lumen.local

import android.graphics.Bitmap
import org.json.JSONObject

data class Track(
    val uri: String,
    val title: String,
    val artist: String,
    val album: String,
    val durationMs: Long,
    val art: Bitmap? = null,
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("uri", uri)
        put("title", title)
        put("artist", artist)
        put("album", album)
        put("duration", durationMs)
    }

    companion object {
        fun fromJson(json: JSONObject) = Track(
            uri = json.optString("uri"),
            title = json.optString("title", "Без названия"),
            artist = json.optString("artist", "Неизвестный исполнитель"),
            album = json.optString("album", ""),
            durationMs = json.optLong("duration", 0L),
        )
    }
}
