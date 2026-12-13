package com.lumen.music.data.repository

import com.lumen.music.data.local.HistoryEntity
import com.lumen.music.data.local.LumenDao
import com.lumen.music.data.local.MediaScanner
import com.lumen.music.data.local.SettingsRepository
import com.lumen.music.data.local.toEntity
import com.lumen.music.data.local.toSummary
import com.lumen.music.data.local.toTrack
import com.lumen.music.domain.model.PlaylistSummary
import com.lumen.music.domain.model.Track
import com.lumen.music.domain.model.WaveSeed
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

@Singleton
class LibraryRepository @Inject constructor(
    private val dao: LumenDao,
    private val scanner: MediaScanner,
    private val settings: SettingsRepository
) {
    val localTracks: Flow<List<Track>> = combine(
        dao.observeLocalTracks(),
        settings.selectedFolders
    ) { entities, folders ->
        entities.filter { folders.isEmpty() || it.folder in folders }.map { it.toTrack() }
    }

    val allLocalTracks: Flow<List<Track>> = dao.observeLocalTracks().map { list ->
        list.map { it.toTrack() }
    }

    val favoriteTracks: Flow<List<Track>> =
        dao.observeFavoriteTracks().map { list -> list.map { it.toTrack() } }

    val favoriteKeys: Flow<Set<String>> =
        dao.observeFavoriteKeys().map { it.toSet() }

    val historyTracks: Flow<List<Track>> =
        dao.observeHistoryTracks().map { list -> list.map { it.toTrack() } }

    val folders: Flow<List<String>> = dao.observeFolders()
    val selectedFolders: Flow<Set<String>> = settings.selectedFolders

    fun playlists(): Flow<List<PlaylistSummary>> =
        dao.observePlaylistSummaries().map { rows -> rows.map { it.toSummary() } }

    fun playlistTracks(playlistId: Long): Flow<List<Track>> =
        dao.observePlaylistTracks(playlistId).map { list -> list.map { it.toTrack() } }

    fun observeIsFavorite(trackKey: String): Flow<Boolean> = dao.observeIsFavorite(trackKey)

    suspend fun findTrack(key: String): Track? = dao.getTrack(key)?.toTrack()

    suspend fun scanLocal(): Result<Int> = withContext(Dispatchers.IO) {
        runCatching {
            val tracks = scanner.scan()
            val entities = tracks.map { it.toEntity() }
            if (entities.isEmpty()) {
                dao.deleteAllLocal()
            } else {
                dao.upsertTracks(entities)
                dao.deleteLocalNotIn(entities.map { it.key })
            }
            tracks.size
        }
    }

    suspend fun setFolderSelected(folder: String, selected: Boolean) {
        settings.setFolderSelected(folder, selected)
    }

    suspend fun clearFolderSelection() {
        settings.clearFolderSelection()
    }

    suspend fun toggleFavorite(track: Track): Boolean {
        dao.upsertTrack(track.toEntity())
        val exists = dao.isFavorite(track.key)
        if (exists) {
            dao.removeFavorite(track.key)
        } else {
            dao.addFavorite(
                com.lumen.music.data.local.FavoriteEntity(
                    trackKey = track.key,
                    addedAt = System.currentTimeMillis()
                )
            )
        }
        return !exists
    }

    suspend fun addFavorite(track: Track) {
        dao.upsertTrack(track.toEntity())
        dao.addFavorite(
            com.lumen.music.data.local.FavoriteEntity(
                trackKey = track.key,
                addedAt = System.currentTimeMillis()
            )
        )
    }

    suspend fun createPlaylist(name: String): Long =
        dao.insertPlaylist(
            com.lumen.music.data.local.PlaylistEntity(
                name = name.trim().ifBlank { "Новый плейлист" },
                createdAt = System.currentTimeMillis()
            )
        )

    suspend fun deletePlaylist(playlistId: Long) {
        dao.deletePlaylistTracks(playlistId)
        dao.deletePlaylist(playlistId)
    }

    suspend fun addToPlaylist(playlistId: Long, track: Track) {
        dao.addTrackToPlaylist(playlistId, track.toEntity())
    }

    suspend fun removeFromPlaylist(playlistId: Long, trackKey: String) {
        dao.removePlaylistTrack(playlistId, trackKey)
    }

    suspend fun getPlaylistName(playlistId: Long): String? =
        dao.getPlaylist(playlistId)?.name

    suspend fun recordHistory(trackKey: String, completed: Boolean) {
        val now = System.currentTimeMillis()
        val last = dao.latestHistoryAt(trackKey)
        // The player can report the same start both when a queue is created and
        // on the first media-item callback. Do not double-count it in the wave.
        if (last != null && now - last < 3_000L) return
        dao.insertHistory(
            HistoryEntity(
                trackKey = trackKey,
                playedAt = now,
                completed = completed
            )
        )
    }

    suspend fun searchLocal(query: String, limit: Int = 30): List<Track> =
        dao.searchLocal(query, limit).map { it.toTrack() }

    suspend fun buildWaveSeed(): WaveSeed {
        val preferences = settings.wavePreferences.first()
        val favorites = dao.observeFavoriteTracks().first().map { it.toTrack() }
        val top = dao.topHistoryTracks(30).map { it.toTrack() }
        val all = (favorites + top).distinctBy { it.key }
        val artists = all.groupingBy { it.artist }.eachCount()
            .entries.sortedByDescending { it.value }.take(8).map { it.key }
        val genres = all.mapNotNull { it.genre }.groupingBy { it }.eachCount()
            .entries.sortedByDescending { it.value }.take(6).map { it.key }
        return WaveSeed(
            mood = preferences.mood,
            familiarity = preferences.familiarity,
            artists = artists,
            genres = genres
        )
    }

    suspend fun waveProfile(): WaveProfile {
        val favorites = dao.observeFavoriteTracks().first().map { it.toTrack() }
        val top = dao.topHistoryTracks(30).map { it.toTrack() }
        val skipped = dao.skippedTracks().map { it.toTrack() }
        return WaveProfile(
            favoriteKeys = favorites.map { it.key }.toSet(),
            topArtists = top.groupingBy { it.artist }.eachCount()
                .entries.sortedByDescending { it.value }.take(12).map { it.key }.toSet(),
            topGenres = top.mapNotNull { it.genre }.groupingBy { it }.eachCount()
                .entries.sortedByDescending { it.value }.take(12).map { it.key }.toSet(),
            recentKeys = top.take(12).map { it.key }.toSet(),
            skippedArtists = skipped.groupingBy { it.artist }.eachCount()
                .entries.sortedByDescending { it.value }.take(20).map { it.key }.toSet(),
            skippedKeys = skipped.map { it.key }.toSet()
        )
    }

    suspend fun markHistoryCompleted(trackKey: String, completed: Boolean) {
        dao.updateLatestHistory(trackKey, completed)
    }

    suspend fun allLocal(): List<Track> =
        dao.getLocalTracks().map { it.toTrack() }
}

data class WaveProfile(
    val favoriteKeys: Set<String> = emptySet(),
    val topArtists: Set<String> = emptySet(),
    val topGenres: Set<String> = emptySet(),
    val recentKeys: Set<String> = emptySet(),
    val skippedArtists: Set<String> = emptySet(),
    val skippedKeys: Set<String> = emptySet()
)
