package com.lumen.music.data.local

import com.lumen.music.domain.model.PlaylistSummary
import com.lumen.music.domain.model.SourceType
import com.lumen.music.domain.model.Track

fun TrackEntity.toTrack(): Track = Track(
    key = key,
    source = runCatching { SourceType.valueOf(source) }.getOrDefault(SourceType.LOCAL),
    sourceId = sourceId,
    title = title,
    artist = artist,
    album = album,
    durationMs = durationMs,
    artworkUri = artworkUri,
    streamUri = streamUri,
    localUri = localUri,
    folder = folder,
    genre = genre
)

fun Track.toEntity(now: Long = System.currentTimeMillis()): TrackEntity = TrackEntity(
    key = key,
    source = source.name,
    sourceId = sourceId,
    title = title,
    artist = artist,
    album = album,
    durationMs = durationMs,
    artworkUri = artworkUri,
    streamUri = streamUri,
    localUri = localUri,
    folder = folder,
    genre = genre,
    updatedAt = now
)

fun PlaylistSummaryRow.toSummary(): PlaylistSummary =
    PlaylistSummary(id = playlist.id, name = playlist.name, trackCount = trackCount)
