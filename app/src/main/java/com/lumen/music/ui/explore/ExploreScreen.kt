package com.lumen.music.ui.explore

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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.GraphicEq
import androidx.compose.material.icons.rounded.LibraryMusic
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.QueueMusic
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Whatshot
import androidx.compose.material.icons.rounded.NewReleases
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.lumen.music.domain.model.Track
import com.lumen.music.ui.MainViewModel
import com.lumen.music.ui.components.LumenChip
import com.lumen.music.ui.components.LumenEmptyState
import com.lumen.music.ui.components.StaggeredEntrance
import com.lumen.music.ui.components.bouncyClickable
import com.lumen.music.ui.theme.LumenCream
import com.lumen.music.ui.theme.LumenInk
import com.lumen.music.ui.theme.LumenMuted
import com.lumen.music.ui.theme.LumenPink
import com.lumen.music.ui.theme.LumenSurface
import com.lumen.music.ui.theme.LumenSurfaceHigh
import com.lumen.music.ui.theme.LumenText
import com.lumen.music.ui.theme.LumenYellow
import androidx.lifecycle.compose.collectAsStateWithLifecycle

private data class BrowseCardData(
    val title: String,
    val subtitle: String,
    val icon: ImageVector,
    val light: Boolean,
    val colors: List<Color>,
    val onClick: () -> Unit
)

private data class GenreTileData(
    val title: String,
    val colors: List<Color>,
    val icon: ImageVector,
    val tracks: List<Track>
)

private val genrePalette = listOf(
    listOf(Color(0xFF8C4550), Color(0xFF5C2E35)),
    listOf(Color(0xFF1F4A6A), Color(0xFF162F44)),
    listOf(Color(0xFF5C5868), Color(0xFF393542)),
    listOf(Color(0xFF5F4B72), Color(0xFF3B2C49)),
    listOf(Color(0xFF7F4D58), Color(0xFF4B2B31)),
    listOf(Color(0xFF3D4B44), Color(0xFF252E29)),
    listOf(Color(0xFF6B533E), Color(0xFF403023)),
    listOf(Color(0xFF3C4A6A), Color(0xFF252F45))
)

private val genreIcons = listOf(
    Icons.Rounded.GraphicEq,
    Icons.Rounded.MusicNote,
    Icons.Rounded.LibraryMusic,
    Icons.Rounded.QueueMusic,
    Icons.Rounded.Whatshot,
    Icons.Rounded.Person
)

@Composable
fun ExploreScreen(
    viewModel: MainViewModel,
    onOpenSearch: () -> Unit,
    onOpenLibrary: () -> Unit,
    onOpenSettings: () -> Unit,
    modifier: Modifier = Modifier
) {
    var filter by rememberSaveable { mutableIntStateOf(0) }
    val chips = listOf("Все", "Любимое", "Недавнее", "Плейлисты")
    val allTracks = viewModel.localTracks.collectAsStateWithLifecycle().value
    val history = viewModel.historyTracks.collectAsStateWithLifecycle().value
    val liked = viewModel.favoriteTracks.collectAsStateWithLifecycle().value
    val playlists = viewModel.playlists.collectAsStateWithLifecycle().value

    val newest = remember(allTracks, liked, history, filter) {
        when (filter) {
            1 -> liked.take(30)
            2 -> history.take(30)
            else -> allTracks.take(30)
        }
    }
    val charts = if (history.isNotEmpty()) history.take(30) else liked.take(30)
    val fallbackGenres = listOf("Rock", "Pop", "Electronic", "Hip-Hop", "Jazz", "Chill", "Classical", "Soundtrack")
    val genres = remember(allTracks) {
        val libraryGenres = allTracks
            .mapNotNull { it.genre?.trim()?.takeIf(String::isNotBlank) }
            .distinctBy { it.lowercase() }
        val names = (libraryGenres + fallbackGenres.filter { fallback ->
            libraryGenres.none { it.equals(fallback, ignoreCase = true) }
        }).take(8)
        names.mapIndexed { index, name ->
            GenreTileData(
                title = name,
                colors = genrePalette[index % genrePalette.size],
                icon = genreIcons[index % genreIcons.size],
                tracks = allTracks.filter { it.genre.equals(name, ignoreCase = true) }
            )
        }
    }
    val browse = buildList {
        add(
            BrowseCardData(
                title = "Новинки",
                subtitle = "Свежие треки",
                icon = Icons.Rounded.NewReleases,
                light = true,
                colors = listOf(LumenCream, LumenCream),
                onClick = { if (newest.isNotEmpty()) viewModel.playTracks(newest) }
            )
        )
        add(
            BrowseCardData(
                title = "Чарты",
                subtitle = "Тренды и история",
                icon = Icons.Rounded.Whatshot,
                light = false,
                colors = listOf(Color(0xFF2C2C2C), Color(0xFF222222)),
                onClick = { if (charts.isNotEmpty()) viewModel.playTracks(charts) }
            )
        )
        add(
            BrowseCardData(
                title = "Плейлисты",
                subtitle = "Настроения и миксы",
                icon = Icons.Rounded.QueueMusic,
                light = false,
                colors = listOf(Color(0xFF3A3333), Color(0xFF262121)),
                onClick = { onOpenLibrary() }
            )
        )
        add(
            BrowseCardData(
                title = "Исполнители",
                subtitle = "Твои голоса",
                icon = Icons.Rounded.Person,
                light = false,
                colors = listOf(Color(0xFF2D2D2D), Color(0xFF202020)),
                onClick = { onOpenLibrary() }
            )
        )
    }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 10.dp, bottom = 28.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Обзор",
                    style = MaterialTheme.typography.displayMedium,
                    color = LumenText,
                    modifier = Modifier.weight(1f)
                )
                CircleAction(Icons.Rounded.Refresh, "Сканировать") { viewModel.scanLocal() }
                Spacer(Modifier.width(8.dp))
                CircleAction(Icons.Rounded.Check, "Медиатека") { onOpenLibrary() }
                Spacer(Modifier.width(8.dp))
                CircleAction(Icons.Rounded.Settings, "Настройки", onOpenSettings)
            }
        }

        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(58.dp)
                    .clip(RoundedCornerShape(29.dp))
                    .background(LumenSurfaceHigh)
                    .bouncyClickable(pressedScale = 0.985f) { onOpenSearch() }
                    .padding(horizontal = 18.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    Icons.Rounded.Search,
                    contentDescription = null,
                    tint = LumenMuted,
                    modifier = Modifier.size(24.dp)
                )
                Spacer(Modifier.width(12.dp))
                Text(
                    text = "Поиск песен, альбомов, исполнителей…",
                    style = MaterialTheme.typography.titleMedium,
                    color = LumenMuted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }

        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                chips.forEachIndexed { index, label ->
                    LumenChip(
                        text = label,
                        selected = filter == index,
                        onClick = { filter = index }
                    )
                }
            }
        }

        item {
            Column(modifier = Modifier.padding(top = 4.dp)) {
                Text(
                    text = "Обзор и открытия",
                    style = MaterialTheme.typography.headlineSmall,
                    color = LumenText
                )
                Text(
                    text = "Прыгай сразу в подборки",
                    style = MaterialTheme.typography.bodyMedium,
                    color = LumenMuted
                )
            }
        }

        itemsIndexed(browse.chunked(2)) { rowIndex, row ->
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                row.forEachIndexed { index, card ->
                    StaggeredEntrance(
                        index = rowIndex * 2 + index,
                        modifier = Modifier.weight(1f)
                    ) {
                        BrowseCard(card, Modifier.fillMaxWidth())
                    }
                }
                if (row.size == 1) Spacer(Modifier.weight(1f))
            }
        }

        item {
            Row(
                modifier = Modifier.padding(top = 4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Обзор по жанрам",
                    style = MaterialTheme.typography.headlineSmall,
                    color = LumenText,
                    modifier = Modifier.weight(1f)
                )
                CircleAction(Icons.Rounded.GraphicEq, "Жанры") {
                    onOpenSearch()
                }
            }
        }

        if (genres.isEmpty()) {
            itemsIndexed(fallbackGenres.chunked(2)) { rowIndex, row ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    row.forEachIndexed { index, name ->
                        StaggeredEntrance(
                            index = rowIndex * 2 + index,
                            modifier = Modifier.weight(1f)
                        ) {
                            GenreCard(
                                GenreTileData(
                                    title = name,
                                    colors = genrePalette[index % genrePalette.size],
                                    icon = genreIcons[index % genreIcons.size],
                                    tracks = emptyList()
                                ),
                                Modifier.fillMaxWidth()
                            ) { onOpenSearch() }
                        }
                    }
                    if (row.size == 1) Spacer(Modifier.weight(1f))
                }
            }
        } else {
            itemsIndexed(genres.chunked(2)) { rowIndex, row ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    row.forEachIndexed { index, genre ->
                        StaggeredEntrance(
                            index = rowIndex * 2 + index,
                            modifier = Modifier.weight(1f)
                        ) {
                            GenreCard(genre, Modifier.fillMaxWidth()) {
                                if (genre.tracks.isNotEmpty()) viewModel.playTracks(genre.tracks)
                                else onOpenSearch()
                            }
                        }
                    }
                    if (row.size == 1) Spacer(Modifier.weight(1f))
                }
            }
        }

        if (allTracks.isEmpty()) {
            item {
                LumenEmptyState(
                    title = "Здесь пока тихо",
                    subtitle = "Добавьте папки с музыкой в настройках — обзор заполнится автоматически.",
                    modifier = Modifier.padding(top = 8.dp)
                )
            }
        }
    }
}

@Composable
private fun CircleAction(
    icon: ImageVector,
    description: String,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .size(48.dp)
            .clip(CircleShape)
            .background(LumenSurfaceHigh)
            .bouncyClickable(pressedScale = 0.9f, onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(icon, contentDescription = description, tint = LumenCream, modifier = Modifier.size(23.dp))
    }
}

@Composable
private fun BrowseCard(card: BrowseCardData, modifier: Modifier = Modifier) {
    val foreground = if (card.light) LumenInk else LumenText
    val iconBackground = if (card.light) Color(0xFFC9C5BC) else Color.White.copy(alpha = 0.07f)
    Column(
        modifier = modifier
            .height(118.dp)
            .clip(RoundedCornerShape(26.dp))
            .background(Brush.linearGradient(card.colors))
            .bouncyClickable(pressedScale = 0.97f, onClick = card.onClick)
            .padding(14.dp),
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        Box(
            modifier = Modifier
                .size(42.dp)
                .clip(CircleShape)
                .background(iconBackground),
            contentAlignment = Alignment.Center
        ) {
            Icon(card.icon, contentDescription = null, tint = foreground, modifier = Modifier.size(22.dp))
        }
        Column {
            Text(
                text = card.title,
                style = MaterialTheme.typography.titleMedium,
                color = foreground,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = card.subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = foreground.copy(alpha = 0.68f),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
private fun GenreCard(
    genre: GenreTileData,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Box(
        modifier = modifier
            .height(132.dp)
            .clip(RoundedCornerShape(28.dp))
            .background(Brush.linearGradient(genre.colors))
            .bouncyClickable(pressedScale = 0.97f, onClick = onClick)
    ) {
        Text(
            text = genre.title,
            style = MaterialTheme.typography.headlineSmall,
            color = LumenCream,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.align(Alignment.TopStart).padding(16.dp).padding(end = 30.dp)
        )
        Icon(
            imageVector = genre.icon,
            contentDescription = null,
            tint = LumenCream.copy(alpha = 0.28f),
            modifier = Modifier.align(Alignment.BottomEnd).padding(8.dp).size(64.dp)
        )
    }
}
