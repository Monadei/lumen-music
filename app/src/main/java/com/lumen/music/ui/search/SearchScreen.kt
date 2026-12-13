package com.lumen.music.ui.search

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.togetherWith
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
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
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items as gridItems
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Clear
import androidx.compose.material.icons.rounded.ElectricBolt
import androidx.compose.material.icons.rounded.GraphicEq
import androidx.compose.material.icons.rounded.Headphones
import androidx.compose.material.icons.rounded.LibraryMusic
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.Nightlight
import androidx.compose.material.icons.rounded.Piano
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Whatshot
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.lumen.music.domain.model.Track
import com.lumen.music.ui.MainViewModel
import com.lumen.music.ui.components.EmptyState
import com.lumen.music.ui.components.ProfileAvatar
import com.lumen.music.ui.components.StaggeredEntrance
import com.lumen.music.ui.components.TrackRow
import com.lumen.music.ui.components.bouncyClickable
import com.lumen.music.ui.theme.LumenAqua
import com.lumen.music.ui.theme.LumenCream
import com.lumen.music.ui.theme.LumenSurfaceHigh
import com.lumen.music.ui.theme.LumenCoral
import com.lumen.music.ui.theme.LumenMuted
import com.lumen.music.ui.theme.LumenText

private data class GenreTile(
    val title: String,
    val color: Color,
    val icon: ImageVector
)

private enum class SearchMode {
    BROWSE,
    LOADING,
    EMPTY,
    RESULTS
}

private val fallbackGenres = listOf(
    GenreTile("Rock", Color(0xFFE91429), Icons.Rounded.GraphicEq),
    GenreTile("Pop", Color(0xFF8D67AB), Icons.Rounded.MusicNote),
    GenreTile("Jazz", Color(0xFFB06239), Icons.Rounded.Piano),
    GenreTile("Electronic", Color(0xFF1E3264), Icons.Rounded.ElectricBolt),
    GenreTile("Hip-Hop", Color(0xFFE13300), Icons.Rounded.Headphones),
    GenreTile("Classical", Color(0xFF477D95), Icons.Rounded.Piano),
    GenreTile("Chill", Color(0xFF148A08), Icons.Rounded.Nightlight),
    GenreTile("Indie", Color(0xFFAF2896), Icons.Rounded.Whatshot)
)

private val genreColors = listOf(
    Color(0xFFE91429),
    Color(0xFF8D67AB),
    Color(0xFFB06239),
    Color(0xFF1E3264),
    Color(0xFFE13300),
    Color(0xFF477D95),
    Color(0xFF148A08),
    Color(0xFFAF2896),
    Color(0xFF503750),
    Color(0xFF2D46B9)
)

private val genreIcons = listOf(
    Icons.Rounded.GraphicEq,
    Icons.Rounded.MusicNote,
    Icons.Rounded.Piano,
    Icons.Rounded.ElectricBolt,
    Icons.Rounded.Headphones,
    Icons.Rounded.LibraryMusic,
    Icons.Rounded.Nightlight,
    Icons.Rounded.Whatshot
)

@Composable
fun SearchScreen(
    mainViewModel: MainViewModel,
    onOpenSettings: () -> Unit,
    modifier: Modifier = Modifier,
    viewModel: SearchViewModel = hiltViewModel()
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val favoriteKeys by mainViewModel.favoriteKeys.collectAsStateWithLifecycle()
    val localTracks by mainViewModel.localTracks.collectAsStateWithLifecycle()
    val playback by mainViewModel.playback.collectAsStateWithLifecycle()
    val focusManager = LocalFocusManager.current

    val genres = remember(localTracks) {
        val fromLibrary = localTracks
            .mapNotNull { it.genre?.trim() }
            .filter { it.isNotBlank() }
            .distinctBy { it.lowercase() }
            .take(10)
            .mapIndexed { index, name ->
                GenreTile(
                    title = name,
                    color = genreColors[index % genreColors.size],
                    icon = genreIcons[index % genreIcons.size]
                )
            }
        val merged = fromLibrary + fallbackGenres.filter { fallback ->
            fromLibrary.none { it.title.equals(fallback.title, ignoreCase = true) }
        }
        merged.take(10)
    }

    val mode = when {
        state.query.isBlank() -> SearchMode.BROWSE
        state.isLoading && state.results.isEmpty() -> SearchMode.LOADING
        state.results.isEmpty() -> SearchMode.EMPTY
        else -> SearchMode.RESULTS
    }

    Column(modifier = modifier.fillMaxSize()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(start = 16.dp, end = 14.dp, top = 10.dp, bottom = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            SearchField(
                query = state.query,
                onQueryChange = viewModel::onQueryChange,
                onSearch = { focusManager.clearFocus() },
                onClear = { viewModel.onQueryChange("") },
                modifier = Modifier.weight(1f)
            )
            Spacer(Modifier.width(10.dp))
            Box(
                modifier = Modifier
                    .size(48.dp)
                    .clip(CircleShape)
                    .background(LumenSurfaceHigh)
                    .bouncyClickable(pressedScale = 0.9f, onClick = onOpenSettings),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    Icons.Rounded.Settings,
                    contentDescription = "Настройки",
                    tint = LumenCream,
                    modifier = Modifier.size(23.dp)
                )
            }
        }

        AnimatedContent(
            targetState = mode,
            modifier = Modifier.fillMaxSize(),
            transitionSpec = {
                (fadeIn(tween(durationMillis = 260)) +
                    slideInVertically(tween(durationMillis = 320)) { it / 14 }) togetherWith
                    fadeOut(tween(durationMillis = 150))
            },
            label = "search-content"
        ) { currentMode ->
            when (currentMode) {
                SearchMode.BROWSE -> {
                    LazyVerticalGrid(
                        columns = GridCells.Fixed(2),
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(
                            start = 20.dp,
                            end = 20.dp,
                            top = 8.dp,
                            bottom = 28.dp
                        ),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        item(span = { GridItemSpan(maxLineSpan) }) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(top = 14.dp, bottom = 4.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "Обзор по жанрам",
                                    style = MaterialTheme.typography.headlineSmall,
                                    color = LumenText,
                                    modifier = Modifier.weight(1f)
                                )
                                Box(
                                    modifier = Modifier
                                        .size(44.dp)
                                        .clip(CircleShape)
                                        .background(LumenSurfaceHigh),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        Icons.Rounded.GraphicEq,
                                        contentDescription = null,
                                        tint = LumenCream,
                                        modifier = Modifier.size(21.dp)
                                    )
                                }
                            }
                        }
                        gridItems(genres, key = { it.title }) { genre ->
                            val index = genres.indexOf(genre).coerceAtLeast(0)
                            StaggeredEntrance(
                                index = index,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                GenreCard(
                                    genre = genre,
                                    onClick = { viewModel.onQueryChange(genre.title) }
                                )
                            }
                        }
                    }
                }

                SearchMode.LOADING -> {
                    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = LumenAqua, strokeWidth = 2.dp)
                    }
                }

                SearchMode.EMPTY -> {
                    EmptyState(
                        title = "Ничего не нашлось",
                        subtitle = "Поиск идёт только по локальной библиотеке: названию, артисту, " +
                            "альбому и жанру.",
                        modifier = Modifier.padding(20.dp)
                    )
                }

                SearchMode.RESULTS -> {
                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(
                            start = 20.dp,
                            end = 20.dp,
                            top = 10.dp,
                            bottom = 28.dp
                        )
                    ) {
                        item {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(top = 8.dp, bottom = 4.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "Треки",
                                    style = MaterialTheme.typography.titleLarge,
                                    color = LumenText,
                                    modifier = Modifier.weight(1f)
                                )
                                Text(
                                    text = "${state.results.size}",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = LumenMuted
                                )
                            }
                        }
                        items(state.results, key = { "search-${it.key}" }) { track ->
                            TrackRow(
                                track = track,
                                isFavorite = track.key in favoriteKeys,
                                onPlay = {
                                    val index = state.results.indexOfFirst { it.key == track.key }
                                        .coerceAtLeast(0)
                                    mainViewModel.playTracks(state.results, index)
                                },
                                onFavorite = { mainViewModel.toggleFavorite(track) },
                                modifier = Modifier.animateItem(),
                                isCurrent = playback.currentTrack?.key == track.key,
                                isPlaying = playback.isPlaying
                            )
                        }
                        if (state.message != null) {
                            item {
                                Text(
                                    text = state.message.orEmpty(),
                                    color = LumenCoral,
                                    style = MaterialTheme.typography.bodyMedium,
                                    modifier = Modifier.padding(top = 12.dp)
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SearchField(
    query: String,
    onQueryChange: (String) -> Unit,
    onSearch: () -> Unit,
    onClear: () -> Unit,
    modifier: Modifier = Modifier
) {
    val interactionSource = remember { MutableInteractionSource() }
    val focused by interactionSource.collectIsFocusedAsState()
    val scale by animateFloatAsState(
        targetValue = if (focused) 1f else 0.995f,
        animationSpec = tween(durationMillis = 180),
        label = "search-field-scale"
    )
    TextField(
        value = query,
        onValueChange = onQueryChange,
        modifier = modifier
            .fillMaxWidth()
            .height(58.dp)
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
            },
        singleLine = true,
        interactionSource = interactionSource,
        shape = RoundedCornerShape(29.dp),
        placeholder = {
            Text(
                text = "Поиск…",
                color = LumenMuted,
                style = MaterialTheme.typography.titleMedium
            )
        },
        leadingIcon = {
            Icon(
                Icons.Rounded.Search,
                contentDescription = null,
                tint = LumenMuted,
                modifier = Modifier.size(24.dp)
            )
        },
        trailingIcon = {
            if (query.isNotEmpty()) {
                IconButton(onClick = onClear) {
                    Icon(
                        Icons.Rounded.Clear,
                        contentDescription = "Очистить",
                        tint = LumenMuted
                    )
                }
            }
        },
        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
        keyboardActions = KeyboardActions(onSearch = { onSearch() }),
        colors = TextFieldDefaults.colors(
            focusedContainerColor = LumenSurfaceHigh,
            unfocusedContainerColor = LumenSurfaceHigh,
            focusedIndicatorColor = Color.Transparent,
            unfocusedIndicatorColor = Color.Transparent,
            disabledIndicatorColor = Color.Transparent,
            focusedTextColor = LumenText,
            unfocusedTextColor = LumenText,
            cursorColor = LumenCream
        )
    )
}

@Composable
private fun GenreCard(genre: GenreTile, onClick: () -> Unit) {
    val startColor = lerp(genre.color, Color(0xFF111111), 0.42f)
    val endColor = lerp(genre.color, Color(0xFF0B0B0B), 0.68f)
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(146.dp)
            .clip(RoundedCornerShape(28.dp))
            .background(
                Brush.linearGradient(
                    colors = listOf(startColor, endColor)
                )
            )
            .bouncyClickable(pressedScale = 0.97f, onClick = onClick)
    ) {
        Text(
            text = genre.title,
            color = LumenCream,
            fontSize = 24.sp,
            fontWeight = FontWeight.ExtraBold,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(16.dp)
                .padding(end = 30.dp)
        )
        Icon(
            imageVector = genre.icon,
            contentDescription = null,
            tint = LumenCream.copy(alpha = 0.22f),
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(8.dp)
                .size(72.dp)
        )
    }
}
