package com.lumen.music.ui.library

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.LibraryMusic
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.lumen.music.ui.MainViewModel
import com.lumen.music.ui.components.EmptyState
import com.lumen.music.ui.components.SpotifyPlayButton
import com.lumen.music.ui.components.StaggeredEntrance
import com.lumen.music.ui.components.TrackRow
import com.lumen.music.ui.theme.LumenAqua
import com.lumen.music.ui.theme.LumenCream
import com.lumen.music.ui.theme.LumenInk
import com.lumen.music.ui.theme.LumenMuted
import com.lumen.music.ui.theme.LumenText
import kotlin.math.absoluteValue

@Composable
fun PlaylistDetailScreen(
    viewModel: MainViewModel,
    playlistId: Long,
    onBack: () -> Unit
) {
    val tracks by remember(playlistId) {
        viewModel.playlistTracks(playlistId)
    }.collectAsStateWithLifecycle(initialValue = emptyList())
    val favoriteKeys by viewModel.favoriteKeys.collectAsStateWithLifecycle()
    val playback by viewModel.playback.collectAsStateWithLifecycle()
    var playlistName by remember(playlistId) { mutableStateOf("Плейлист") }

    LaunchedEffect(playlistId) {
        viewModel.playlistName(playlistId)?.let { playlistName = it }
    }

    fun playFrom(index: Int) {
        if (tracks.isEmpty()) return
        viewModel.playTracks(tracks, index)
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 20.dp, end = 20.dp, bottom = 30.dp)
    ) {
        item {
            val seed = playlistName.hashCode().absoluteValue
            val gradientStart = listOf(
                Color(0xFF6A4A50),
                Color(0xFF2E4654),
                Color(0xFF3D4B44),
                Color(0xFF4D3C50),
                Color(0xFF6A4A36),
                Color(0xFF3C4A6A)
            )[seed % 6]
            val gradientEnd = listOf(
                Color(0xFF3B2A2D),
                Color(0xFF1E2C34),
                Color(0xFF252E29),
                Color(0xFF2C232E),
                Color(0xFF3B2A20),
                Color(0xFF252F45)
            )[seed % 6]
            val playlistActive = tracks.any { it.key == playback.currentTrack?.key }

            Column(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    IconButton(onClick = onBack) {
                        Icon(
                            Icons.Rounded.ArrowBack,
                            contentDescription = "Назад",
                            tint = LumenText
                        )
                    }
                    Text(
                        text = "Плейлист",
                        style = MaterialTheme.typography.labelLarge,
                        color = LumenMuted,
                        modifier = Modifier.weight(1f)
                    )
                    if (tracks.isNotEmpty()) {
                        SpotifyPlayButton(
                            isPlaying = playlistActive && playback.isPlaying,
                            isBuffering = false,
                            onClick = {
                                if (playlistActive) viewModel.playPause() else playFrom(0)
                            },
                            size = 52.dp,
                            containerColor = LumenCream,
                            contentColor = LumenInk
                        )
                    }
                }
                StaggeredEntrance(index = 0) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 10.dp)
                            .height(200.dp)
                            .clip(RoundedCornerShape(30.dp))
                            .background(
                                Brush.linearGradient(
                                    listOf(gradientStart, gradientEnd)
                                )
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.LibraryMusic,
                            contentDescription = null,
                            tint = LumenCream.copy(alpha = 0.82f),
                            modifier = Modifier.size(82.dp)
                        )
                    }
                }
                Text(
                    text = playlistName,
                    style = MaterialTheme.typography.headlineLarge,
                    color = LumenText,
                    modifier = Modifier.padding(top = 16.dp)
                )
                Text(
                    text = "${tracks.size} треков · только локальная музыка",
                    style = MaterialTheme.typography.bodyMedium,
                    color = LumenMuted,
                    modifier = Modifier.padding(top = 3.dp, bottom = 4.dp)
                )
            }
        }

        if (tracks.isEmpty()) {
            item {
                EmptyState(
                    title = "Плейлист пока пуст",
                    subtitle = "Откройте библиотеку и добавьте треки через меню ⋮ рядом с композицией.",
                    modifier = Modifier.padding(top = 24.dp),
                    action = {
                        TextButton(onClick = onBack) {
                            Text("Вернуться в библиотеку", color = LumenAqua)
                        }
                    }
                )
            }
        } else {
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 18.dp, bottom = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Треки плейлиста",
                        style = MaterialTheme.typography.titleLarge,
                        color = LumenText,
                        modifier = Modifier.weight(1f)
                    )
                    Text(
                        text = "Нажмите ▶ на строке",
                        style = MaterialTheme.typography.labelMedium,
                        color = LumenMuted
                    )
                }
            }
            items(tracks, key = { "playlist-track-${it.key}" }) { track ->
                val index = tracks.indexOfFirst { it.key == track.key }.coerceAtLeast(0)
                TrackRow(
                    track = track,
                    isFavorite = track.key in favoriteKeys,
                    onPlay = { playFrom(index) },
                    onFavorite = { viewModel.toggleFavorite(track) },
                    modifier = Modifier.animateItem(),
                    isCurrent = playback.currentTrack?.key == track.key,
                    isPlaying = playback.isPlaying,
                    trailing = {
                        IconButton(
                            onClick = {
                                viewModel.removeFromPlaylist(playlistId, track.key)
                            }
                        ) {
                            Icon(
                                Icons.Rounded.DeleteOutline,
                                contentDescription = "Убрать из плейлиста",
                                tint = LumenMuted,
                                modifier = Modifier.size(21.dp)
                            )
                        }
                    }
                )
            }
            item { Spacer(Modifier.height(8.dp)) }
        }
    }
}
