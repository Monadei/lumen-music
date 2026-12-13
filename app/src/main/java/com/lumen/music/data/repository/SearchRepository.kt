package com.lumen.music.data.repository

import com.lumen.music.domain.model.Track
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

@Singleton
class SearchRepository @Inject constructor(
    private val library: LibraryRepository
) {
    /** Поиск только по локальной библиотеке. */
    suspend fun search(query: String): List<Track> = withContext(Dispatchers.IO) {
        if (query.isBlank()) return@withContext emptyList()
        runCatching { library.searchLocal(query) }.getOrDefault(emptyList())
    }
}
