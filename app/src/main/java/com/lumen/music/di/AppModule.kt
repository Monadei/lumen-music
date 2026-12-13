package com.lumen.music.di

import android.content.Context
import androidx.room.Room
import com.lumen.music.data.local.LumenDao
import com.lumen.music.data.local.LumenDatabase
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object AppModule {
    @Provides
    @Singleton
    fun database(@ApplicationContext context: Context): LumenDatabase =
        Room.databaseBuilder(context, LumenDatabase::class.java, "lumen.db")
            .fallbackToDestructiveMigration(dropAllTables = true)
            .build()

    @Provides
    fun dao(database: LumenDatabase): LumenDao = database.dao()
}
