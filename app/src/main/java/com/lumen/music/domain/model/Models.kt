package com.lumen.music.domain.model

import java.net.URLEncoder

enum class SourceType(val label: String, val shortLabel: String) {
    LOCAL("Локальная музыка", "Локально")
}

enum class WaveMood(val label: String) {
    CALM("Спокойное"),
    UPBEAT("Бодрое")
}

enum class WaveFamiliarity(val label: String) {
    FAMILIAR("Знакомое"),
    NEW("Новое")
}

data class Track(
    val key: String,
    val source: SourceType,
    val sourceId: String,
    val title: String,
    val artist: String,
    val album: String = "",
    val durationMs: Long = 0L,
    val artworkUri: String? = null,
    val streamUri: String? = null,
    val localUri: String? = null,
    val folder: String? = null,
    val genre: String? = null
) {
    val isPlayable: Boolean
        get() = !localUri.isNullOrBlank() || !streamUri.isNullOrBlank()

    val playbackUri: String?
        get() = localUri ?: streamUri

    companion object {
        fun key(source: SourceType, sourceId: String): String =
            "${source.name.lowercase()}:$sourceId"

        fun encode(value: String): String = URLEncoder.encode(value, Charsets.UTF_8.name())
    }
}

data class WavePreferences(
    val mood: WaveMood = WaveMood.CALM,
    val familiarity: WaveFamiliarity = WaveFamiliarity.FAMILIAR
)

data class LyricLine(
    val timeMs: Long,
    val text: String
)

data class Lyrics(
    val trackKey: String,
    val lines: List<LyricLine>,
    val plainText: String?,
    val source: String,
    val offsetMs: Long = 0L
) {
    val isSynced: Boolean get() = lines.isNotEmpty()
}

data class WaveSeed(
    val mood: WaveMood,
    val familiarity: WaveFamiliarity,
    val artists: List<String>,
    val genres: List<String>
)

data class PlaylistSummary(
    val id: Long,
    val name: String,
    val trackCount: Int
)

data class ArtworkColors(
    val primary: Long,
    val secondary: Long,
    val background: Long
)
