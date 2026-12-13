package com.lumen.music.domain.wave

import com.lumen.music.data.repository.WaveProfile
import com.lumen.music.domain.model.Track
import com.lumen.music.domain.model.WaveFamiliarity
import com.lumen.music.domain.model.WaveMood
import com.lumen.music.domain.model.WavePreferences
import kotlin.math.max
import kotlin.random.Random

object WaveScorer {
    private val calmWords = listOf("chill", "ambient", "acoustic", "piano", "lofi", "lo-fi", "slow", "calm", "classical")
    private val upbeatWords = listOf("dance", "pop", "electro", "house", "rock", "funk", "hip", "upbeat", "party", "rap")

    fun rank(
        tracks: List<Track>,
        profile: WaveProfile,
        preferences: WavePreferences,
        seed: Long = System.currentTimeMillis(),
        excluded: Set<String> = emptySet()
    ): List<Track> {
        val random = Random(seed)
        return tracks.asSequence()
            .distinctBy { it.key }
            .filter { it.isPlayable && it.key !in excluded }
            .map { track ->
                var score = 1.0
                if (track.key in profile.recentKeys) score -= 1.0
                if (track.key in profile.skippedKeys) score -= 3.0
                if (track.artist in profile.skippedArtists) score -= 1.2

                val genre = track.genre.orEmpty().lowercase()
                val moodWords = if (preferences.mood == WaveMood.CALM) calmWords else upbeatWords
                if (moodWords.any { genre.contains(it) }) score += 1.6

                val isFavorite = track.key in profile.favoriteKeys
                val isKnownArtist = track.artist in profile.topArtists
                val isKnownGenre = track.genre != null && track.genre in profile.topGenres
                val isKnown = isFavorite || isKnownArtist

                when (preferences.familiarity) {
                    WaveFamiliarity.FAMILIAR -> {
                        if (isFavorite) score += 4.6
                        if (isKnownArtist) score += 2.4
                        if (isKnownGenre) score += 1.8
                        score += if (isKnown) 1.6 else -0.4
                    }
                    WaveFamiliarity.NEW -> {
                        if (isFavorite) score -= 1.0
                        if (isKnownArtist) score -= 2.4
                        if (isKnownGenre) score -= 0.6
                        score += if (isKnown) 0.0 else 2.0
                    }
                }
                score += random.nextDouble(0.0, 1.2)
                track to max(score, 0.01)
            }
            .sortedByDescending { it.second }
            .map { it.first }
            .toList()
    }

    fun diversify(tracks: List<Track>, maxPerArtist: Int = 2): List<Track> {
        val result = mutableListOf<Track>()
        val counts = mutableMapOf<String, Int>()
        val deferred = mutableListOf<Track>()
        tracks.forEach { track ->
            val count = counts[track.artist].orZero()
            if (count < maxPerArtist) {
                result += track
                counts[track.artist] = count + 1
            } else {
                deferred += track
            }
        }
        result += deferred
        return result
    }

    private fun Int?.orZero(): Int = this ?: 0
}
