package com.lumen.music.domain.wave

import com.lumen.music.data.repository.WaveProfile
import com.lumen.music.domain.model.SourceType
import com.lumen.music.domain.model.Track
import com.lumen.music.domain.model.WaveFamiliarity
import com.lumen.music.domain.model.WaveMood
import com.lumen.music.domain.model.WavePreferences
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class WaveScorerTest {

    private fun track(
        id: String,
        artist: String,
        genre: String? = null,
        playable: Boolean = true
    ) = Track(
        key = Track.key(SourceType.LOCAL, id),
        source = SourceType.LOCAL,
        sourceId = id,
        title = "Track $id",
        artist = artist,
        genre = genre,
        localUri = if (playable) "content://media/audio/$id" else null
    )

    @Test
    fun filtersUnplayableAndExcludedTracks() {
        val favorite = track("1", "Fav Artist", "ambient")
        val excluded = track("2", "Other")
        val unplayable = track("3", "Other", playable = false)

        val ranked = WaveScorer.rank(
            tracks = listOf(favorite, excluded, unplayable),
            profile = WaveProfile(favoriteKeys = setOf(favorite.key)),
            preferences = WavePreferences(WaveMood.CALM, WaveFamiliarity.FAMILIAR),
            seed = 7L,
            excluded = setOf(excluded.key)
        )

        assertEquals(listOf(favorite.key), ranked.map { it.key })
        assertFalse(ranked.any { it.key == excluded.key })
        assertFalse(ranked.any { it.key == unplayable.key })
    }

    @Test
    fun favoriteOutranksOtherCandidates() {
        val favorite = track("10", "Known", "ambient")
        val other = track("11", "Known", "ambient")
        val stranger = track("12", "Stranger", "ambient")

        val ranked = WaveScorer.rank(
            tracks = listOf(stranger, other, favorite),
            profile = WaveProfile(
                favoriteKeys = setOf(favorite.key),
                topArtists = setOf("Known"),
                topGenres = setOf("ambient")
            ),
            preferences = WavePreferences(WaveMood.CALM, WaveFamiliarity.FAMILIAR),
            seed = 42L
        )

        assertEquals(favorite.key, ranked.first().key)
        assertEquals(3, ranked.size)
    }

    @Test
    fun newFamiliarityPenalizesKnownArtists() {
        val known = track("20", "Known", "pop")
        val fresh = track("21", "Fresh", "pop")

        val familiarRanking = WaveScorer.rank(
            tracks = listOf(fresh, known),
            profile = WaveProfile(
                favoriteKeys = setOf(known.key),
                topArtists = setOf("Known")
            ),
            preferences = WavePreferences(WaveMood.UPBEAT, WaveFamiliarity.FAMILIAR),
            seed = 3L
        )
        val newRanking = WaveScorer.rank(
            tracks = listOf(fresh, known),
            profile = WaveProfile(
                favoriteKeys = setOf(known.key),
                topArtists = setOf("Known")
            ),
            preferences = WavePreferences(WaveMood.UPBEAT, WaveFamiliarity.NEW),
            seed = 3L
        )

        assertEquals(known.key, familiarRanking.first().key)
        assertEquals(fresh.key, newRanking.first().key)
    }

    @Test
    fun diversifyPostponesExtraTracksFromSameArtist() {
        val a1 = track("31", "A")
        val a2 = track("32", "A")
        val a3 = track("33", "A")
        val b1 = track("34", "B")

        val result = WaveScorer.diversify(listOf(a1, a2, a3, b1), maxPerArtist = 2)

        assertEquals(listOf(a1.key, a2.key, b1.key, a3.key), result.map { it.key })
        assertTrue(result.containsAll(listOf(a1, a2, a3, b1)))
    }
}
