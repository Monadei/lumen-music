package com.lumen.music.data.remote

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

// LRCLIB — единственный сетевой сервис приложения. Он нужен только для текстов.
@Serializable
data class LrclibTrackDto(
    val id: Long = 0L,
    @SerialName("trackName") val trackName: String = "",
    @SerialName("artistName") val artistName: String = "",
    @SerialName("albumName") val albumName: String? = null,
    val duration: Double = 0.0,
    val instrumental: Boolean = false,
    @SerialName("plainLyrics") val plainLyrics: String? = null,
    @SerialName("syncedLyrics") val syncedLyrics: String? = null
)
