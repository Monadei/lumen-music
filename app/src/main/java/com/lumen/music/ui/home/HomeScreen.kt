package com.lumen.music.ui.home

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.GraphicEq
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.LibraryMusic
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import coil3.compose.AsyncImage
import com.lumen.music.domain.model.PlaylistSummary
import com.lumen.music.domain.model.Track
import com.lumen.music.ui.MainViewModel
import com.lumen.music.ui.components.AnimatedPlayPauseIcon
import com.lumen.music.ui.components.MediaCard
import com.lumen.music.ui.components.PlayingBars
import com.lumen.music.ui.components.ProfileAvatar
import com.lumen.music.ui.components.StaggeredEntrance
import com.lumen.music.ui.components.bouncyClickable
import com.lumen.music.ui.theme.LumenAqua
import com.lumen.music.ui.theme.LumenCream
import com.lumen.music.ui.theme.LumenInk
import com.lumen.music.ui.theme.LumenMuted
import com.lumen.music.ui.theme.LumenText
import java.util.Calendar

private data class QuickTile(
    val title: String,
    val gradient: List<Color>,
    val icon: ImageVector,
    val iconTint: Color,
    val artworkUri: String? = null,
    val isWave: Boolean = false,
    val onClick: () -> Unit
)

private enum class HomeFilter(val label: String) {
    ALL("Все"),
    MUSIC("Музыка"),
    PLAYLISTS("Плейлисты"),
    HISTORY("История")
}

@Composable
fun HomeScreen(
    viewModel: MainViewModel,
    onOpenSettings: () -> Unit,
    onRequestScan: () -> Unit,
    onOpenPlaylist: (Long) -> Unit,
    modifier: Modifier = Modifier
) {
    val playback by viewModel.playback.collectAsStateWithLifecycle()
    val history by viewModel.historyTracks.collectAsStateWithLifecycle()
    val local by viewModel.localTracks.collectAsStateWithLifecycle()
    val favorites by viewModel.favoriteTracks.collectAsStateWithLifecycle()
    val playlists by viewModel.playlists.collectAsStateWithLifecycle()
    val isWaveActive by viewModel.isWaveActive.collectAsStateWithLifecycle()
    val waveLoading by viewModel.isWaveLoading.collectAsStateWithLifecycle()
    val waveMessage by viewModel.waveMessage.collectAsStateWithLifecycle()
    val scanMessage by viewModel.scanMessage.collectAsStateWithLifecycle()
    val isScanning by viewModel.isScanning.collectAsStateWithLifecycle()

    val greeting = remember {
        when (Calendar.getInstance().get(Calendar.HOUR_OF_DAY)) {
            in 5..11 -> "Доброе утро"
            in 12..17 -> "Добрый день"
            else -> "Добрый вечер"
        }
    }
    var selectedFilter by rememberSaveable { mutableIntStateOf(0) }
    val filter = HomeFilter.entries[selectedFilter]

    val playCollection: (List<Track>) -> Unit = { tracks ->
        if (tracks.isNotEmpty()) {
            viewModel.playTracks(tracks)
        }
    }

    val quickTiles = buildList {
        add(
            QuickTile(
                title = "Моя волна",
                gradient = listOf(Color(0xFF6E4A46), Color(0xFF3B2726)),
                icon = Icons.Rounded.GraphicEq,
                iconTint = LumenCream,
                isWave = true,
                onClick = viewModel::onLumenTap
            )
        )
        add(
            QuickTile(
                title = "Любимое",
                gradient = listOf(Color(0xFF6A4A50), Color(0xFF3B2A2D)),
                icon = Icons.Rounded.Favorite,
                iconTint = LumenCream,
                artworkUri = favorites.firstOrNull()?.artworkUri,
                onClick = { playCollection(favorites) }
            )
        )
        add(
            QuickTile(
                title = "История",
                gradient = listOf(Color(0xFF2E4654), Color(0xFF1E2C34)),
                icon = Icons.Rounded.History,
                iconTint = LumenCream,
                artworkUri = history.firstOrNull()?.artworkUri,
                onClick = { playCollection(history) }
            )
        )
        add(
            QuickTile(
                title = "Вся музыка",
                gradient = listOf(Color(0xFF6A4A36), Color(0xFF3B2A20)),
                icon = Icons.Rounded.LibraryMusic,
                iconTint = LumenCream,
                artworkUri = local.firstOrNull()?.artworkUri,
                onClick = { playCollection(local) }
            )
        )
        playlists.take(2).forEach { playlist ->
            add(
                QuickTile(
                    title = playlist.name,
                    gradient = listOf(Color(0xFF4D3C50), Color(0xFF2C232E)),
                    icon = Icons.Rounded.LibraryMusic,
                    iconTint = LumenCream,
                    onClick = { onOpenPlaylist(playlist.id) }
                )
            )
        }
    }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(bottom = 28.dp)
    ) {
        item {
            StaggeredEntrance(index = 0) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 16.dp, end = 8.dp, top = 12.dp, bottom = 10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    ProfileAvatar(
                        size = 32.dp,
                        onClick = onOpenSettings
                    )
                    Spacer(Modifier.width(10.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = greeting,
                            style = MaterialTheme.typography.headlineLarge,
                            color = LumenText
                        )
                    }
                    Box(
                        modifier = Modifier
                            .size(46.dp)
                            .clip(androidx.compose.foundation.shape.CircleShape)
                            .background(com.lumen.music.ui.theme.LumenSurfaceHigh)
                            .bouncyClickable(pressedScale = 0.9f, onClick = onOpenSettings),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Settings,
                            contentDescription = "Настройки",
                            tint = com.lumen.music.ui.theme.LumenCream,
                            modifier = Modifier.size(23.dp)
                        )
                    }
                }
            }
        }

        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                HomeFilter.entries.forEachIndexed { index, entry ->
                    HomeFilterChip(
                        label = entry.label,
                        selected = selectedFilter == index,
                        onClick = { selectedFilter = index }
                    )
                }
            }
        }

        item {
            Column(
                modifier = Modifier.padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                quickTiles.chunked(2).forEachIndexed { rowIndex, rowTiles ->
                    StaggeredEntrance(index = rowIndex + 1) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            rowTiles.forEach { tile ->
                                QuickAccessTile(
                                    tile = tile,
                                    isWaveActive = isWaveActive,
                                    isPlaying = playback.isPlaying,
                                    waveLoading = waveLoading,
                                    modifier = Modifier.weight(1f)
                                )
                            }
                            if (rowTiles.size == 1) {
                                Spacer(Modifier.weight(1f))
                            }
                        }
                    }
                }
            }
        }

        if (waveMessage != null) {
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 20.dp, end = 20.dp, top = 14.dp)
                        .clip(RoundedCornerShape(26.dp))
                        .background(com.lumen.music.ui.theme.LumenSurface)
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = waveMessage.orEmpty(),
                        style = MaterialTheme.typography.bodyMedium,
                        color = LumenMuted,
                        modifier = Modifier.weight(1f)
                    )
                    TextButton(onClick = viewModel::startWave) {
                        Text("Повторить", color = LumenAqua)
                    }
                }
            }
        }

        if (scanMessage != null) {
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 20.dp, end = 20.dp, top = 14.dp)
                        .clip(RoundedCornerShape(26.dp))
                        .background(com.lumen.music.ui.theme.LumenSurface)
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = scanMessage.orEmpty(),
                        style = MaterialTheme.typography.bodyMedium,
                        color = LumenMuted,
                        modifier = Modifier.weight(1f)
                    )
                    TextButton(onClick = viewModel::clearScanMessage) {
                        Text("Ок", color = LumenAqua)
                    }
                }
            }
        }

        if (history.isNotEmpty() && filter != HomeFilter.PLAYLISTS) {
            item { HomeSectionTitle("Недавнее") }
            item {
                LazyRow(
                    contentPadding = PaddingValues(horizontal = 20.dp),
                    horizontalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    items(history.take(10), key = { "history-${it.key}" }) { track ->
                        MediaCard(
                            track = track,
                            onPlay = {
                                val index = history.indexOfFirst { it.key == track.key }
                                    .coerceAtLeast(0)
                                viewModel.playTracks(history, index)
                            },
                            modifier = Modifier.animateItem(),
                            isCurrent = playback.currentTrack?.key == track.key,
                            isPlaying = playback.isPlaying
                        )
                    }
                }
            }
        }

        if (local.isNotEmpty() && (filter == HomeFilter.ALL || filter == HomeFilter.MUSIC)) {
            item { HomeSectionTitle("Твоя библиотека") }
            item {
                LazyRow(
                    contentPadding = PaddingValues(horizontal = 20.dp),
                    horizontalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    items(local.take(10), key = { "library-${it.key}" }) { track ->
                        MediaCard(
                            track = track,
                            onPlay = {
                                val index = local.indexOfFirst { it.key == track.key }
                                    .coerceAtLeast(0)
                                viewModel.playTracks(local, index)
                            },
                            modifier = Modifier.animateItem(),
                            isCurrent = playback.currentTrack?.key == track.key,
                            isPlaying = playback.isPlaying
                        )
                    }
                }
            }
        }

        if (playlists.isNotEmpty() &&
            (filter == HomeFilter.ALL || filter == HomeFilter.PLAYLISTS)
        ) {
            item { HomeSectionTitle("Твои плейлисты") }
            item {
                LazyRow(
                    contentPadding = PaddingValues(horizontal = 20.dp),
                    horizontalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    items(playlists, key = { "playlist-${it.id}" }) { playlist ->
                        PlaylistPreview(
                            playlist = playlist,
                            onOpen = { onOpenPlaylist(playlist.id) },
                            modifier = Modifier.animateItem()
                        )
                    }
                }
            }
        }

        if (local.isEmpty() && (filter == HomeFilter.ALL || filter == HomeFilter.MUSIC)) {
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 20.dp, end = 20.dp, top = 26.dp)
                        .clip(RoundedCornerShape(26.dp))
                        .background(com.lumen.music.ui.theme.LumenSurface)
                        .padding(20.dp)
                ) {
                    Text(
                        text = "Начни слушать",
                        style = MaterialTheme.typography.titleLarge,
                        color = LumenText
                    )
                    Text(
                        text = "Разреши доступ к аудио и просканируй память устройства — " +
                            "треки, теги и обложки появятся здесь. Всё остаётся локально.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = LumenMuted,
                        modifier = Modifier.padding(top = 6.dp)
                    )
                    Row(
                        modifier = Modifier.padding(top = 14.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(LumenAqua)
                                .clickable(enabled = !isScanning, onClick = onRequestScan)
                                .padding(horizontal = 18.dp, vertical = 10.dp)
                        ) {
                            if (isScanning) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(16.dp),
                                    strokeWidth = 2.dp,
                                    color = LumenInk
                                )
                            } else {
                                Text(
                                    text = "Сканировать музыку",
                                    color = LumenInk,
                                    style = MaterialTheme.typography.labelLarge,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }
            }
        }

        if (playback.currentTrack != null) {
            item { Spacer(Modifier.height(12.dp)) }
        }
    }
}

@Composable
private fun HomeFilterChip(
    label: String,
    selected: Boolean,
    onClick: () -> Unit
) {
    val background by animateColorAsState(
        targetValue = if (selected) LumenAqua else Color(0xFF232323),
        animationSpec = tween(durationMillis = 210),
        label = "home-chip-bg"
    )
    val textColor by animateColorAsState(
        targetValue = if (selected) LumenInk else LumenText,
        animationSpec = tween(durationMillis = 210),
        label = "home-chip-text"
    )
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(999.dp))
            .background(background)
            .bouncyClickable(pressedScale = 0.94f, onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 8.dp)
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelLarge,
            color = textColor
        )
    }
}

@Composable
private fun QuickAccessTile(
    tile: QuickTile,
    isWaveActive: Boolean,
    isPlaying: Boolean,
    waveLoading: Boolean,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .height(72.dp)
            .clip(RoundedCornerShape(22.dp))
            .background(Brush.linearGradient(tile.gradient))
            .bouncyClickable(pressedScale = 0.96f, onClick = tile.onClick),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier.size(72.dp),
            contentAlignment = Alignment.Center
        ) {
            if (tile.artworkUri != null) {
                AsyncImage(
                    model = tile.artworkUri,
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .fillMaxSize()
                        .clip(RoundedCornerShape(topStart = 22.dp, bottomStart = 22.dp))
                )
            } else {
                Icon(
                    imageVector = tile.icon,
                    contentDescription = null,
                    tint = tile.iconTint,
                    modifier = Modifier.size(30.dp)
                )
            }
        }
        Text(
            text = tile.title,
            color = tile.iconTint,
            fontSize = 15.sp,
            fontWeight = FontWeight.Bold,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier
                .weight(1f)
                .padding(horizontal = 12.dp)
        )
        if (tile.isWave) {
            Box(
                modifier = Modifier
                    .padding(end = 10.dp)
                    .size(28.dp),
                contentAlignment = Alignment.Center
            ) {
                when {
                    waveLoading -> CircularProgressIndicator(
                        modifier = Modifier.size(17.dp),
                        strokeWidth = 2.dp,
                        color = LumenCream
                    )
                    isWaveActive && isPlaying -> PlayingBars(
                        isPlaying = true,
                        color = LumenCream,
                        height = 17.dp,
                        barWidth = 2.5.dp,
                        gap = 1.5.dp
                    )
                    else -> AnimatedPlayPauseIcon(
                        isPlaying = false,
                        tint = LumenCream,
                        size = 24.dp
                    )
                }
            }
        }
    }
}

@Composable
private fun HomeSectionTitle(title: String) {
    Text(
        text = title,
        style = MaterialTheme.typography.titleLarge,
        color = LumenText,
        modifier = Modifier.padding(start = 20.dp, end = 20.dp, top = 26.dp, bottom = 12.dp)
    )
}

@Composable
private fun PlaylistPreview(
    playlist: PlaylistSummary,
    onOpen: () -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .width(164.dp)
            .clip(RoundedCornerShape(22.dp))
            .bouncyClickable(pressedScale = 0.96f, onClick = onOpen)
    ) {
        Box(
            modifier = Modifier
                .size(164.dp)
                .clip(RoundedCornerShape(22.dp))
                .background(
                    Brush.linearGradient(
                        listOf(Color(0xFF4D3C50), Color(0xFF2C232E))
                    )
                ),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = Icons.Rounded.LibraryMusic,
                contentDescription = null,
                tint = Color.White.copy(alpha = 0.85f),
                modifier = Modifier.size(52.dp)
            )
        }
        Text(
            text = playlist.name,
            style = MaterialTheme.typography.titleMedium,
            color = LumenText,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.padding(top = 9.dp)
        )
        Text(
            text = "${playlist.trackCount} треков",
            style = MaterialTheme.typography.bodyMedium,
            color = LumenMuted,
            maxLines = 1,
            modifier = Modifier.padding(top = 2.dp)
        )
    }
}
