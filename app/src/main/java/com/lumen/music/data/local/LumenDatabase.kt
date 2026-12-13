package com.lumen.music.data.local

import androidx.room.Database
import androidx.room.RoomDatabase

@Database(
    entities = [
        TrackEntity::class,
        FavoriteEntity::class,
        PlaylistEntity::class,
        PlaylistTrackEntity::class,
        HistoryEntity::class,
        LyricsEntity::class
    ],
    version = 1,
    exportSchema = false
)
abstract class LumenDatabase : RoomDatabase() {
    abstract fun dao(): LumenDao
}
