package com.lumen.music.data.repository

import com.lumen.music.domain.model.Track
import com.lumen.music.domain.wave.WaveScorer
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import com.lumen.music.domain.model.WavePreferences

@Singleton
class WaveRepository @Inject constructor(
    private val library: LibraryRepository
) {
    suspend fun nextBatch(
        preferences: WavePreferences,
        exclude: Set<String>,
        limit: Int = 24
    ): List<Track> = withContext(Dispatchers.IO) {
        val local = runCatching { library.allLocal() }.getOrDefault(emptyList())
        val profile = library.waveProfile()
        val candidates = local
            .distinctBy { it.key }
            .filter { it.isPlayable }

        val ranked = WaveScorer.rank(
            tracks = candidates,
            profile = profile,
            preferences = preferences,
            excluded = exclude
        )
        // If the library is tiny, excluding everything already heard would stop
        // the wave. Fall back to the same local library instead of silence.
        val playable = if (ranked.isEmpty()) {
            WaveScorer.rank(
                tracks = candidates,
                profile = profile,
                preferences = preferences,
                excluded = emptySet()
            )
        } else {
            ranked
        }
        WaveScorer.diversify(playable, maxPerArtist = 2).take(limit)
    }
}
