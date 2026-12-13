package com.lumen.music.data.remote

import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.Query

interface LrclibApi {
    @GET("api/search")
    suspend fun search(
        @Header("User-Agent") userAgent: String,
        @Query("track_name") trackName: String,
        @Query("artist_name") artistName: String,
        @Query("album_name") albumName: String?,
        @Query("duration") durationSeconds: Long?
    ): List<LrclibTrackDto>

    @GET("api/search")
    suspend fun searchQuery(
        @Header("User-Agent") userAgent: String,
        @Query("q") query: String
    ): List<LrclibTrackDto>
}
