package com.lumen.music.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Transaction
import kotlinx.coroutines.flow.Flow

@Dao
interface LumenDao {
    // Tracks
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertTrack(track: TrackEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertTracks(tracks: List<TrackEntity>)

    @Query("SELECT * FROM tracks WHERE key = :key")
    suspend fun getTrack(key: String): TrackEntity?

    @Query("SELECT * FROM tracks WHERE source = 'LOCAL' ORDER BY title COLLATE NOCASE")
    fun observeLocalTracks(): Flow<List<TrackEntity>>

    @Query("SELECT * FROM tracks WHERE source = 'LOCAL' ORDER BY title COLLATE NOCASE")
    suspend fun getLocalTracks(): List<TrackEntity>

    @Query(
        """SELECT * FROM tracks
           WHERE source = 'LOCAL'
             AND (title LIKE '%' || :query || '%'
               OR artist LIKE '%' || :query || '%'
               OR album LIKE '%' || :query || '%'
               OR genre LIKE '%' || :query || '%')
           ORDER BY title COLLATE NOCASE LIMIT :limit"""
    )
    suspend fun searchLocal(query: String, limit: Int): List<TrackEntity>

    @Query("SELECT DISTINCT folder FROM tracks WHERE source = 'LOCAL' AND folder IS NOT NULL ORDER BY folder")
    fun observeFolders(): Flow<List<String>>

    @Query("DELETE FROM tracks WHERE source = 'LOCAL' AND key NOT IN (:keys)")
    suspend fun deleteLocalNotIn(keys: List<String>)

    @Query("DELETE FROM tracks WHERE source = 'LOCAL'")
    suspend fun deleteAllLocal()

    // Favorites
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun addFavorite(favorite: FavoriteEntity)

    @Query("DELETE FROM favorites WHERE trackKey = :trackKey")
    suspend fun removeFavorite(trackKey: String)

    @Query("SELECT EXISTS(SELECT 1 FROM favorites WHERE trackKey = :trackKey)")
    fun observeIsFavorite(trackKey: String): Flow<Boolean>

    @Query("SELECT EXISTS(SELECT 1 FROM favorites WHERE trackKey = :trackKey)")
    suspend fun isFavorite(trackKey: String): Boolean

    @Query(
        """SELECT tracks.* FROM tracks
           INNER JOIN favorites ON favorites.trackKey = tracks.key
           ORDER BY favorites.addedAt DESC"""
    )
    fun observeFavoriteTracks(): Flow<List<TrackEntity>>

    @Query("SELECT trackKey FROM favorites")
    fun observeFavoriteKeys(): Flow<List<String>>

    // Playlists
    @Insert
    suspend fun insertPlaylist(playlist: PlaylistEntity): Long

    @Query("DELETE FROM playlists WHERE id = :playlistId")
    suspend fun deletePlaylist(playlistId: Long)

    @Query("DELETE FROM playlist_tracks WHERE playlistId = :playlistId")
    suspend fun deletePlaylistTracks(playlistId: Long)

    @Query("SELECT * FROM playlists WHERE id = :playlistId")
    suspend fun getPlaylist(playlistId: Long): PlaylistEntity?

    @Query(
        """SELECT playlists.*, (SELECT COUNT(*) FROM playlist_tracks
                               WHERE playlistId = playlists.id) AS trackCount
           FROM playlists ORDER BY createdAt DESC"""
    )
    fun observePlaylistSummaries(): Flow<List<PlaylistSummaryRow>>

    @Query("SELECT COALESCE(MAX(position), -1) FROM playlist_tracks WHERE playlistId = :playlistId")
    suspend fun lastPlaylistPosition(playlistId: Long): Int

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertPlaylistTrack(item: PlaylistTrackEntity)

    @Query("DELETE FROM playlist_tracks WHERE playlistId = :playlistId AND trackKey = :trackKey")
    suspend fun removePlaylistTrack(playlistId: Long, trackKey: String)

    @Query(
        """SELECT tracks.* FROM tracks
           INNER JOIN playlist_tracks ON playlist_tracks.trackKey = tracks.key
           WHERE playlist_tracks.playlistId = :playlistId
           ORDER BY playlist_tracks.position"""
    )
    fun observePlaylistTracks(playlistId: Long): Flow<List<TrackEntity>>

    // History
    @Insert
    suspend fun insertHistory(history: HistoryEntity)

    @Query(
        """SELECT tracks.* FROM tracks
           INNER JOIN history ON history.trackKey = tracks.key
           GROUP BY tracks.key
           ORDER BY MAX(history.playedAt) DESC
           LIMIT 100"""
    )
    fun observeHistoryTracks(): Flow<List<TrackEntity>>

    @Query(
        """SELECT tracks.* FROM tracks
           INNER JOIN history ON history.trackKey = tracks.key
           GROUP BY tracks.key
           ORDER BY COUNT(history.id) DESC
           LIMIT :limit"""
    )
    suspend fun topHistoryTracks(limit: Int): List<TrackEntity>

    @Query(
        """SELECT COUNT(*) FROM history
           WHERE trackKey = :trackKey AND completed = 0"""
    )
    suspend fun earlySkipsForTrack(trackKey: String): Int

    @Query(
        """UPDATE history SET completed = :completed
           WHERE id = (SELECT id FROM history WHERE trackKey = :trackKey
                       ORDER BY playedAt DESC LIMIT 1)"""
    )
    suspend fun updateLatestHistory(trackKey: String, completed: Boolean)

    @Query("SELECT playedAt FROM history WHERE trackKey = :trackKey ORDER BY playedAt DESC LIMIT 1")
    suspend fun latestHistoryAt(trackKey: String): Long?

    @Query(
        """SELECT tracks.* FROM tracks
           INNER JOIN history ON history.trackKey = tracks.key
           WHERE history.completed = 0
           GROUP BY tracks.key
           ORDER BY MAX(history.playedAt) DESC
           LIMIT 100"""
    )
    suspend fun skippedTracks(): List<TrackEntity>

    // Lyrics
    @Query("SELECT * FROM lyrics WHERE trackKey = :trackKey")
    suspend fun getLyrics(trackKey: String): LyricsEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertLyrics(lyrics: LyricsEntity)

    @Query("UPDATE lyrics SET offsetMs = :offsetMs WHERE trackKey = :trackKey")
    suspend fun updateLyricsOffset(trackKey: String, offsetMs: Long)

    @Query("DELETE FROM lyrics WHERE trackKey = :trackKey")
    suspend fun deleteLyrics(trackKey: String)

    @Transaction
    suspend fun addTrackToPlaylist(playlistId: Long, track: TrackEntity) {
        upsertTrack(track)
        val position = lastPlaylistPosition(playlistId) + 1
        insertPlaylistTrack(PlaylistTrackEntity(playlistId, track.key, position))
    }
}
