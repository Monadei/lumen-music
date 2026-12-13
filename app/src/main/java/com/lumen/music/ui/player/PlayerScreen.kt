@file:OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)

package com.lumen.music.ui.player

import android.content.Context
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutLinearInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.StartOffset
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.FileOpen
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.QueueMusic
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Repeat
import androidx.compose.material.icons.rounded.RepeatOne
import androidx.compose.material.icons.rounded.SkipNext
import androidx.compose.material.icons.rounded.SkipPrevious
import androidx.compose.material.icons.rounded.Shuffle
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import com.lumen.music.ui.theme.LumenSurfaceHigh
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.media3.common.Player
import coil3.compose.AsyncImage
import com.lumen.music.domain.model.LyricLine
import com.lumen.music.domain.model.Lyrics
import com.lumen.music.domain.model.Track
import com.lumen.music.ui.components.ExpressivePalette
import com.lumen.music.ui.components.bouncyClickable
import com.lumen.music.ui.components.rememberExpressivePalette
import com.lumen.music.ui.components.AnimatedHeartButton
import com.lumen.music.ui.components.CoverArt
import com.lumen.music.ui.components.PlayingBars
import com.lumen.music.ui.components.SpotifyPlayButton
import com.lumen.music.ui.components.bouncyClickable
import com.lumen.music.ui.components.formatDuration
import com.lumen.music.ui.theme.LumenAqua
import com.lumen.music.ui.theme.LumenCream
import com.lumen.music.ui.theme.LumenSubtle
import com.lumen.music.ui.theme.LumenCoral
import com.lumen.music.ui.theme.LumenInk
import com.lumen.music.ui.theme.LumenLine
import com.lumen.music.ui.theme.LumenMuted
import com.lumen.music.ui.theme.LumenSurface
import com.lumen.music.ui.theme.LumenText
import java.nio.charset.Charset
import java.util.Locale
import kotlin.math.abs
import kotlinx.coroutines.launch

@Composable
fun PlayerScreen(
    onBack: () -> Unit,
    viewModel: PlayerViewModel = hiltViewModel()
) {
    val playback by viewModel.playback.collectAsStateWithLifecycle()
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val track = playback.currentTrack ?: uiState.track
    val context = LocalContext.current
    BackHandler { onBack() }

    val importLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            val content = readTextFile(context, uri)
            if (content.isNullOrBlank()) {
                viewModel.reportImportError("Не удалось прочитать выбранный файл.")
            } else {
                viewModel.importLrc(content)
            }
        }
    }

    if (track == null) {
        EmptyPlayer(onBack = onBack)
        return
    }

    val palette = rememberExpressivePalette(track.artworkUri)
    val density = LocalDensity.current
    val windowSize = LocalWindowInfo.current.containerSize
    val screenWidth = with(density) { windowSize.width.toDp() }
        .takeIf { it > 0.dp } ?: 360.dp
    val screenHeight = with(density) { windowSize.height.toDp() }
        .takeIf { it > 0.dp } ?: 800.dp
    val screenHeightPx = with(density) { screenHeight.toPx() }
    val artSize = minOf(screenWidth - 48.dp, (screenHeight.value * 0.36f).dp)
        .coerceIn(210.dp, 360.dp)
    val progress = if (playback.durationMs > 0) {
        (playback.positionMs.toFloat() / playback.durationMs).coerceIn(0f, 1f)
    } else {
        0f
    }
    var queueOpen by remember { mutableStateOf(false) }
    var menuOpen by remember { mutableStateOf(false) }
    var lyricsOpen by remember { mutableStateOf(false) }
    val overlayInteraction = remember { MutableInteractionSource() }

    var entered by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { entered = true }
    val artEntrance by animateFloatAsState(
        targetValue = if (entered) 1f else 0.82f,
        animationSpec = spring(dampingRatio = 0.78f, stiffness = 380f),
        label = "art-entrance"
    )

    var dragging by remember { mutableStateOf(false) }
    var dragOffset by remember { mutableFloatStateOf(0f) }
    val settle = remember { Animatable(0f) }
    val scope = rememberCoroutineScope()
    val offsetY = if (dragging) dragOffset else settle.value

    Box(
        modifier = Modifier
            .fillMaxSize()
            .graphicsLayer {
                translationY = offsetY
                val fraction = (offsetY / screenHeightPx).coerceIn(0f, 1f)
                alpha = 1f - fraction * 0.4f
                scaleX = 1f - fraction * 0.05f
                scaleY = 1f - fraction * 0.05f
                transformOrigin = TransformOrigin(0.5f, 0.5f)
            }
            .pointerInput(Unit) {
                detectVerticalDragGestures(
                    onDragStart = {
                        dragging = true
                        dragOffset = settle.value
                    },
                    onVerticalDrag = { change, dragAmount ->
                        change.consume()
                        dragOffset = (dragOffset + dragAmount).coerceAtLeast(0f)
                    },
                    onDragEnd = {
                        dragging = false
                        val release = dragOffset
                        scope.launch {
                            settle.snapTo(release)
                            if (release > screenHeightPx * 0.16f) {
                                settle.animateTo(
                                    targetValue = screenHeightPx,
                                    animationSpec = tween(
                                        durationMillis = 220,
                                        easing = FastOutLinearInEasing
                                    )
                                )
                                onBack()
                            } else {
                                settle.animateTo(
                                    targetValue = 0f,
                                    animationSpec = spring(
                                        dampingRatio = 0.72f,
                                        stiffness = 420f
                                    )
                                )
                            }
                        }
                    },
                    onDragCancel = {
                        dragging = false
                        val release = dragOffset
                        scope.launch {
                            settle.snapTo(release)
                            settle.animateTo(
                                targetValue = 0f,
                                animationSpec = spring(dampingRatio = 0.72f, stiffness = 420f)
                            )
                        }
                    }
                )
            }
    ) {
        ExpressivePlayerBackground(track = track, palette = palette)
        Box(
            modifier = Modifier
                .fillMaxSize()
                .clickable(
                    interactionSource = overlayInteraction,
                    indication = null
                ) {}
        )

        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .padding(horizontal = 22.dp)
        ) {
            ExpressivePlayerTopBar(
                contextLabel = track.album.takeIf { it.isNotBlank() } ?: "Локальная музыка",
                isPlaying = playback.isPlaying,
                menuOpen = menuOpen,
                onMenuOpenChange = { menuOpen = it },
                onBack = onBack,
                isFavorite = uiState.isFavorite,
                onFavorite = viewModel::toggleFavorite,
                onQueue = { queueOpen = true },
                onRefreshLyrics = viewModel::retryLyrics,
                onImportLyrics = {
                    importLauncher.launch(
                        arrayOf("text/*", "application/octet-stream", "*/*")
                    )
                }
            )

            Spacer(Modifier.weight(0.35f))
            Box(
                modifier = Modifier.fillMaxWidth(),
                contentAlignment = Alignment.Center
            ) {
                AnimatedContent(
                    targetState = track,
                    contentKey = { it.key },
                    transitionSpec = {
                        (fadeIn(tween(durationMillis = 330)) +
                            scaleIn(
                                initialScale = 0.86f,
                                animationSpec = spring(dampingRatio = 0.8f, stiffness = 350f)
                            )) togetherWith
                            (fadeOut(tween(durationMillis = 200)) +
                                scaleOut(
                                    targetScale = 1.06f,
                                    animationSpec = tween(durationMillis = 220)
                                ))
                    },
                    label = "player-artwork"
                ) { current ->
                    Box(
                        modifier = Modifier
                            .size(artSize)
                            .graphicsLayer {
                                scaleX = artEntrance
                                scaleY = artEntrance
                                alpha = artEntrance
                            }
                            .shadow(34.dp, RoundedCornerShape(30.dp))
                            .clip(RoundedCornerShape(30.dp))
                            .border(
                                1.dp,
                                Color.White.copy(alpha = 0.10f),
                                RoundedCornerShape(30.dp)
                            )
                    ) {
                        CoverArt(
                            track = current,
                            modifier = Modifier.fillMaxSize(),
                            corner = 30.dp
                        )
                    }
                }
            }
            Spacer(Modifier.weight(1f))

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                AnimatedContent(
                    targetState = track,
                    contentKey = { it.key },
                    modifier = Modifier.weight(1f),
                    transitionSpec = {
                        (fadeIn(tween(durationMillis = 270)) +
                            slideInVertically(tween(durationMillis = 300)) { it / 5 }) togetherWith
                            (fadeOut(tween(durationMillis = 140)) +
                                slideOutVertically(tween(durationMillis = 190)) { -it / 5 })
                    },
                    label = "player-meta"
                ) { current ->
                    Column {
                        Text(
                            text = current.title,
                            style = MaterialTheme.typography.headlineMedium,
                            color = LumenCream,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = current.artist,
                            style = MaterialTheme.typography.bodyLarge,
                            color = LumenMuted,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.padding(top = 2.dp)
                        )
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    ExpressiveSquareAction(
                        icon = Icons.Rounded.Mic,
                        description = "Текст песни",
                        color = palette.primary,
                        selected = uiState.lyrics != null,
                        onClick = { lyricsOpen = true }
                    )
                    ExpressiveSquareAction(
                        icon = Icons.Rounded.QueueMusic,
                        description = "Очередь",
                        color = palette.secondary,
                        selected = queueOpen,
                        onClick = { queueOpen = true }
                    )
                }
            }

            Spacer(Modifier.height(8.dp))
            SeekBar(
                positionMs = playback.positionMs,
                durationMs = playback.durationMs,
                progress = progress,
                palette = palette,
                formatLabel = (track.localUri ?: track.streamUri ?: "audio") .substringAfterLast('.', "audio").uppercase(),
                onSeek = viewModel::seekTo
            )

            ExpressiveControls(
                isPlaying = playback.isPlaying,
                isBuffering = playback.isBuffering,
                palette = palette,
                onPlayPause = viewModel::playPause,
                onNext = viewModel::next,
                onPrevious = viewModel::previous
            )

            Spacer(Modifier.height(8.dp))
            PlayerPillRow(
                shuffle = playback.shuffle,
                repeatMode = playback.repeatMode,
                isFavorite = uiState.isFavorite,
                palette = palette,
                onShuffle = viewModel::toggleShuffle,
                onRepeat = viewModel::cycleRepeat,
                onFavorite = viewModel::toggleFavorite
            )
            Spacer(Modifier.height(8.dp))
        }
    }

    if (queueOpen) {
        QueueSheet(
            queue = playback.queue,
            currentIndex = playback.currentIndex,
            isPlaying = playback.isPlaying,
            onDismiss = { queueOpen = false },
            onPick = { index ->
                viewModel.seekToIndex(index)
                queueOpen = false
            }
        )
    }

    if (lyricsOpen) {
        LyricsSheet(
            lyrics = uiState.lyrics,
            isLoading = uiState.isLoadingLyrics,
            error = uiState.lyricsError,
            positionMs = playback.positionMs,
            isPlaying = playback.isPlaying,
            palette = palette,
            onDismiss = { lyricsOpen = false },
            onSeekLine = viewModel::seekToLyricLine,
            onRetry = viewModel::retryLyrics,
            onImport = {
                importLauncher.launch(
                    arrayOf("text/*", "application/octet-stream", "*/*")
                )
            },
            onShift = viewModel::shiftLyrics
        )
    }
}

@Composable
private fun ExpressivePlayerBackground(
    track: Track,
    palette: ExpressivePalette
) {
    val ambient = rememberInfiniteTransition(label = "player-ambient")
    val drift by ambient.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 20_000, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "player-drift"
    )
    val driftTwo by ambient.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 27_000, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse,
            initialStartOffset = StartOffset(2_800)
        ),
        label = "player-drift-two"
    )
    val breathe by ambient.animateFloat(
        initialValue = 1.0f,
        targetValue = 1.08f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 16_000, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "player-breathe"
    )
    val topColor by animateColorAsState(
        targetValue = palette.backgroundTop,
        animationSpec = tween(750),
        label = "player-top"
    )
    val primaryColor by animateColorAsState(
        targetValue = palette.primary,
        animationSpec = tween(750),
        label = "player-primary"
    )
    val secondaryColor by animateColorAsState(
        targetValue = palette.secondary,
        animationSpec = tween(750),
        label = "player-secondary"
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(LumenInk)
    ) {
        if (!track.artworkUri.isNullOrBlank()) {
            AsyncImage(
                model = track.artworkUri,
                contentDescription = null,
                modifier = Modifier
                    .fillMaxSize()
                    .blur(70.dp)
                    .graphicsLayer {
                        scaleX = breathe
                        scaleY = breathe
                        alpha = 0.28f
                    },
                contentScale = ContentScale.Crop
            )
        }
        Canvas(modifier = Modifier.fillMaxSize()) {
            drawRect(
                brush = Brush.verticalGradient(
                    colors = listOf(
                        topColor.copy(alpha = 0.94f),
                        topColor.copy(alpha = 0.72f),
                        LumenInk
                    )
                )
            )
            val radius = size.maxDimension * 0.78f
            val first = Offset(
                x = size.width * (0.16f + drift * 0.12f),
                y = size.height * (0.08f + driftTwo * 0.06f)
            )
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(primaryColor.copy(alpha = 0.22f), Color.Transparent),
                    center = first,
                    radius = radius
                ),
                radius = radius,
                center = first,
                blendMode = BlendMode.Screen
            )
            val second = Offset(
                x = size.width * (0.9f - driftTwo * 0.12f),
                y = size.height * (0.4f + drift * 0.1f)
            )
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(secondaryColor.copy(alpha = 0.14f), Color.Transparent),
                    center = second,
                    radius = radius * 0.8f
                ),
                radius = radius * 0.8f,
                center = second,
                blendMode = BlendMode.Screen
            )
            drawRect(
                brush = Brush.verticalGradient(
                    0f to Color.Transparent,
                    0.56f to Color.Transparent,
                    1f to LumenInk
                )
            )
        }
    }
}

@Composable
private fun ExpressivePlayerTopBar(
    contextLabel: String,
    isPlaying: Boolean,
    menuOpen: Boolean,
    onMenuOpenChange: (Boolean) -> Unit,
    onBack: () -> Unit,
    isFavorite: Boolean,
    onFavorite: () -> Unit,
    onQueue: () -> Unit,
    onRefreshLyrics: () -> Unit,
    onImportLyrics: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 4.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        RoundPlayerButton(
            icon = Icons.Rounded.KeyboardArrowDown,
            description = "Свернуть плеер",
            size = 44.dp,
            onClick = onBack
        )
        Spacer(Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = if (isPlaying) "Сейчас играет" else "Пауза",
                style = MaterialTheme.typography.titleMedium,
                color = LumenCream
            )
            Text(
                text = contextLabel,
                style = MaterialTheme.typography.bodySmall,
                color = LumenMuted,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
        RoundPlayerButton(
            icon = if (isFavorite) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
            description = "Избранное",
            size = 40.dp,
            tint = if (isFavorite) LumenCream else LumenMuted,
            onClick = onFavorite
        )
        Spacer(Modifier.width(6.dp))
        RoundPlayerButton(
            icon = Icons.Rounded.QueueMusic,
            description = "Очередь",
            size = 40.dp,
            onClick = onQueue
        )
        Spacer(Modifier.width(6.dp))
        Box {
            RoundPlayerButton(
                icon = Icons.Rounded.MoreVert,
                description = "Ещё",
                size = 40.dp,
                onClick = { onMenuOpenChange(true) }
            )
            DropdownMenu(
                expanded = menuOpen,
                onDismissRequest = { onMenuOpenChange(false) },
                containerColor = LumenSurfaceHigh
            ) {
                DropdownMenuItem(
                    text = { Text("Найти текст заново") },
                    leadingIcon = {
                        Icon(Icons.Rounded.Refresh, contentDescription = null)
                    },
                    onClick = {
                        onMenuOpenChange(false)
                        onRefreshLyrics()
                    }
                )
                DropdownMenuItem(
                    text = { Text("Импортировать .lrc") },
                    leadingIcon = {
                        Icon(Icons.Rounded.FileOpen, contentDescription = null)
                    },
                    onClick = {
                        onMenuOpenChange(false)
                        onImportLyrics()
                    }
                )
            }
        }
    }
}

@Composable
private fun RoundPlayerButton(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    description: String,
    size: androidx.compose.ui.unit.Dp,
    onClick: () -> Unit,
    tint: Color = LumenCream
) {
    Box(
        modifier = Modifier
            .size(size)
            .clip(CircleShape)
            .background(Color.White.copy(alpha = 0.10f))
            .bouncyClickable(pressedScale = 0.9f, onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = icon,
            contentDescription = description,
            tint = tint,
            modifier = Modifier.size(size * 0.48f)
        )
    }
}

@Composable
private fun ExpressiveSquareAction(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    description: String,
    color: Color,
    selected: Boolean,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .size(52.dp)
            .clip(RoundedCornerShape(18.dp))
            .background(color.copy(alpha = if (selected) 0.92f else 0.68f))
            .border(
                1.dp,
                Color.White.copy(alpha = if (selected) 0.30f else 0.12f),
                RoundedCornerShape(18.dp)
            )
            .bouncyClickable(pressedScale = 0.92f, onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = icon,
            contentDescription = description,
            tint = LumenInk,
            modifier = Modifier.size(24.dp)
        )
    }
}

@Composable
private fun LyricsSheet(
    lyrics: Lyrics?,
    isLoading: Boolean,
    error: String?,
    positionMs: Long,
    isPlaying: Boolean,
    palette: ExpressivePalette,
    onDismiss: () -> Unit,
    onSeekLine: (Long) -> Unit,
    onRetry: () -> Unit,
    onImport: () -> Unit,
    onShift: (Long) -> Unit
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = LumenSurface
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .fillMaxHeight(0.94f)
                .navigationBarsPadding()
                .padding(horizontal = 20.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Текст песни",
                    style = MaterialTheme.typography.headlineMedium,
                    color = LumenText,
                    modifier = Modifier.weight(1f)
                )
                TextButton(onClick = onDismiss) {
                    Text("Закрыть", color = LumenMuted)
                }
            }
            LyricsPanel(
                lyrics = lyrics,
                isLoading = isLoading,
                error = error,
                positionMs = positionMs,
                isPlaying = isPlaying,
                palette = palette,
                onSeekLine = onSeekLine,
                onRetry = onRetry,
                onImport = onImport,
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
            )
            if (lyrics?.isSynced == true) {
                LyricsOffsetRow(
                    offsetMs = lyrics.offsetMs,
                    onShift = onShift
                )
            }
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 12.dp),
                horizontalArrangement = Arrangement.Center
            ) {
                TextButton(onClick = onRetry) {
                    Text("Обновить", color = LumenMuted)
                }
                TextButton(onClick = onImport) {
                    Text("Импорт .lrc", color = LumenAqua)
                }
            }
        }
    }
}

@Composable
private fun LyricsPanel(
    lyrics: Lyrics?,
    isLoading: Boolean,
    error: String?,
    positionMs: Long,
    isPlaying: Boolean,
    palette: ExpressivePalette,
    onSeekLine: (Long) -> Unit,
    onRetry: () -> Unit,
    onImport: () -> Unit,
    modifier: Modifier = Modifier
) {
    Box(modifier = modifier) {
        when {
            lyrics == null && isLoading -> LyricsLoading()
            lyrics == null -> NoLyricsState(
                error = error,
                palette = palette,
                onRetry = onRetry,
                onImport = onImport
            )
            lyrics.isSynced -> SyncedLyrics(
                lyrics = lyrics,
                positionMs = positionMs,
                isPlaying = isPlaying,
                onSeekLine = onSeekLine
            )
            else -> PlainLyrics(
                text = lyrics.plainText.orEmpty(),
                source = lyrics.source
            )
        }
    }
}

@Composable
private fun SyncedLyrics(
    lyrics: Lyrics,
    positionMs: Long,
    isPlaying: Boolean,
    onSeekLine: (Long) -> Unit
) {
    val lines = lyrics.lines
    val effectivePosition = positionMs - lyrics.offsetMs
    val activeIndex = remember(lines, effectivePosition) {
        activeLineIndex(lines, effectivePosition)
    }
    val listState = rememberLazyListState()
    LaunchedEffect(activeIndex) {
        if (activeIndex >= 0) {
            val target = (activeIndex - 2).coerceAtLeast(0)
            runCatching { listState.animateScrollToItem(target) }
        }
    }

    Column(modifier = Modifier.fillMaxSize()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(bottom = 2.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = if (isPlaying) "Караоке" else "Текст песни",
                style = MaterialTheme.typography.labelMedium,
                color = LumenAqua
            )
            Spacer(Modifier.weight(1f))
            Text(
                text = lyrics.source,
                style = MaterialTheme.typography.labelMedium,
                color = LumenMuted,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
        Box(
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer {
                    compositingStrategy = CompositingStrategy.Offscreen
                }
                .drawWithContent {
                    drawContent()
                    drawRect(
                        brush = Brush.verticalGradient(
                            0f to Color.Transparent,
                            0.07f to Color.Black,
                            0.9f to Color.Black,
                            1f to Color.Transparent
                        ),
                        blendMode = BlendMode.DstIn
                    )
                }
        ) {
            LazyColumn(
                state = listState,
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(vertical = 28.dp)
            ) {
                itemsIndexed(lines) { index, line ->
                    val nextTime = lines.getOrNull(index + 1)?.timeMs
                    LyricLineRow(
                        line = line,
                        nextTimeMs = nextTime,
                        positionMs = effectivePosition,
                        isActive = index == activeIndex,
                        onClick = { onSeekLine(line.timeMs) }
                    )
                }
            }
        }
    }
}

@Composable
private fun LyricLineRow(
    line: LyricLine,
    nextTimeMs: Long?,
    positionMs: Long,
    isActive: Boolean,
    onClick: () -> Unit
) {
    val lineDuration = ((nextTimeMs ?: (line.timeMs + 4_000L)) - line.timeMs)
        .coerceAtLeast(500L)
    val rawProgress = if (isActive) {
        ((positionMs - line.timeMs).toFloat() / lineDuration).coerceIn(0f, 1f)
    } else {
        0f
    }
    val fill by animateFloatAsState(
        targetValue = rawProgress,
        animationSpec = tween(durationMillis = 480, easing = LinearEasing),
        label = "lyric-fill"
    )
    val scale by animateFloatAsState(
        targetValue = if (isActive) 1f else 0.97f,
        animationSpec = spring(dampingRatio = 0.7f, stiffness = 420f),
        label = "lyric-scale"
    )
    val verticalPadding by animateDpAsState(
        targetValue = if (isActive) 8.dp else 5.dp,
        animationSpec = tween(durationMillis = 240),
        label = "lyric-padding"
    )
    val barHeight by animateDpAsState(
        targetValue = if (isActive) 26.dp else 13.dp,
        animationSpec = spring(dampingRatio = 0.7f, stiffness = 420f),
        label = "lyric-bar"
    )
    val barColor by animateColorAsState(
        targetValue = if (isActive) LumenText else LumenLine.copy(alpha = 0.45f),
        animationSpec = tween(durationMillis = 220),
        label = "lyric-bar-color"
    )

    val baseStyle = if (isActive) {
        MaterialTheme.typography.titleLarge.copy(
            fontSize = 22.sp,
            lineHeight = 29.sp,
            fontWeight = FontWeight.Bold
        )
    } else {
        MaterialTheme.typography.bodyLarge.copy(
            fontSize = 16.sp,
            lineHeight = 23.sp,
            fontWeight = FontWeight.Medium
        )
    }
    val baseColor = if (isActive) {
        LumenText.copy(alpha = 0.42f)
    } else {
        LumenMuted.copy(alpha = 0.62f)
    }
    val activeStyle = baseStyle.copy(
        color = LumenText,
        shadow = Shadow(
            color = Color.White.copy(alpha = 0.35f),
            blurRadius = 16f
        )
    )

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .clickable(onClick = onClick)
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
                transformOrigin = TransformOrigin(0f, 0.5f)
            }
            .padding(horizontal = 2.dp, vertical = verticalPadding),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .width(3.dp)
                .height(barHeight)
                .clip(RoundedCornerShape(999.dp))
                .background(barColor)
        )
        Spacer(Modifier.width(11.dp))
        Box(modifier = Modifier.weight(1f)) {
            Text(
                text = line.text.ifBlank { "…" },
                style = baseStyle,
                color = baseColor
            )
            if (isActive) {
                Text(
                    text = line.text.ifBlank { "…" },
                    style = activeStyle,
                    modifier = Modifier.drawWithContent {
                        clipRect(right = size.width * fill) {
                            this@drawWithContent.drawContent()
                        }
                    }
                )
            }
        }
    }
}

@Composable
private fun LyricsOffsetRow(
    offsetMs: Long,
    onShift: (Long) -> Unit
) {
    val offsetValue = "%.1f".format(Locale.ROOT, abs(offsetMs) / 1000f).replace('.', ',')
    val sign = if (offsetMs > 0) "+" else if (offsetMs < 0) "−" else ""
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 2.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically
    ) {
        TextButton(
            onClick = { onShift(-500L) },
            contentPadding = PaddingValues(horizontal = 9.dp)
        ) {
            Text("−0,5 с", style = MaterialTheme.typography.labelLarge, color = LumenMuted)
        }
        Text(
            text = "Сдвиг $sign$offsetValue с",
            style = MaterialTheme.typography.labelMedium,
            color = if (offsetMs == 0L) LumenMuted else LumenAqua,
            modifier = Modifier.padding(horizontal = 4.dp)
        )
        TextButton(
            onClick = { onShift(500L) },
            contentPadding = PaddingValues(horizontal = 9.dp)
        ) {
            Text("+0,5 с", style = MaterialTheme.typography.labelLarge, color = LumenMuted)
        }
        if (offsetMs != 0L) {
            TextButton(
                onClick = { onShift(-offsetMs) },
                contentPadding = PaddingValues(horizontal = 9.dp)
            ) {
                Text("0", style = MaterialTheme.typography.labelLarge, color = LumenAqua)
            }
        }
    }
}

@Composable
private fun SeekBar(
    positionMs: Long,
    durationMs: Long,
    progress: Float,
    palette: ExpressivePalette,
    formatLabel: String,
    onSeek: (Long) -> Unit
) {
    var dragging by remember { mutableStateOf(false) }
    var dragFraction by remember { mutableFloatStateOf(progress) }
    var pendingFraction by remember { mutableStateOf<Float?>(null) }
    LaunchedEffect(progress) {
        if (pendingFraction != null) pendingFraction = null
    }
    val effectiveProgress = pendingFraction ?: progress
    val shownFraction by animateFloatAsState(
        targetValue = if (dragging) dragFraction else effectiveProgress.coerceIn(0f, 1f),
        animationSpec = if (dragging) snap() else tween(durationMillis = 900, easing = LinearEasing),
        label = "seek-fraction"
    )
    val shownPosition = if (dragging || pendingFraction != null) {
        ((pendingFraction ?: dragFraction) * durationMs).toLong()
    } else {
        positionMs
    }

    Column(modifier = Modifier.fillMaxWidth()) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(26.dp)
                .pointerInput(durationMs) {
                    if (durationMs <= 0L) return@pointerInput
                    val width = size.width.toFloat().coerceAtLeast(1f)
                    awaitEachGesture {
                        val down = awaitFirstDown(requireUnconsumed = false)
                        dragging = true
                        dragFraction = (down.position.x / width).coerceIn(0f, 1f)
                        down.consume()
                        var lastX = down.position.x
                        while (true) {
                            val event = awaitPointerEvent()
                            val change = event.changes.firstOrNull { it.id == down.id } ?: break
                            if (!change.pressed) break
                            if (change.position.x != lastX) {
                                lastX = change.position.x
                                dragFraction = (lastX / width).coerceIn(0f, 1f)
                                change.consume()
                            }
                        }
                        dragging = false
                        pendingFraction = dragFraction
                        onSeek((dragFraction * durationMs).toLong())
                    }
                }
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val trackY = size.height / 2f
                val stroke = 3.5.dp.toPx()
                drawLine(
                    color = Color.White.copy(alpha = 0.18f),
                    start = Offset(0f, trackY),
                    end = Offset(size.width, trackY),
                    strokeWidth = stroke,
                    cap = StrokeCap.Round
                )
                drawLine(
                    color = LumenCream,
                    start = Offset(0f, trackY),
                    end = Offset(size.width * shownFraction.coerceIn(0f, 1f), trackY),
                    strokeWidth = stroke,
                    cap = StrokeCap.Round
                )
                drawCircle(
                    color = LumenCream,
                    radius = if (dragging) 8.dp.toPx() else 5.dp.toPx(),
                    center = Offset(
                        x = size.width * shownFraction.coerceIn(0f, 1f),
                        y = trackY
                    )
                )
            }
        }
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = formatDuration(shownPosition),
                style = MaterialTheme.typography.labelMedium,
                color = LumenCream
            )
            Spacer(Modifier.weight(1f))
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(999.dp))
                    .background(Color.White.copy(alpha = 0.08f))
                    .padding(horizontal = 10.dp, vertical = 4.dp)
            ) {
                Text(
                    text = "Локальный файл · $formatLabel",
                    style = MaterialTheme.typography.labelSmall,
                    color = LumenMuted
                )
            }
            Spacer(Modifier.weight(1f))
            Text(
                text = formatDuration(durationMs),
                style = MaterialTheme.typography.labelMedium,
                color = LumenCream
            )
        }
    }
}

@Composable
private fun ExpressiveControls(
    isPlaying: Boolean,
    isBuffering: Boolean,
    palette: ExpressivePalette,
    onPlayPause: () -> Unit,
    onNext: () -> Unit,
    onPrevious: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 6.dp),
        horizontalArrangement = Arrangement.SpaceEvenly,
        verticalAlignment = Alignment.CenterVertically
    ) {
        BigPastelButton(
            icon = Icons.Rounded.SkipPrevious,
            description = "Предыдущий трек",
            size = 78.dp,
            background = palette.primary,
            content = LumenInk,
            onClick = onPrevious
        )
        Box(
            modifier = Modifier
                .size(92.dp)
                .clip(CircleShape)
                .background(palette.secondary)
                .bouncyClickable(pressedScale = 0.92f, onClick = onPlayPause),
            contentAlignment = Alignment.Center
        ) {
            if (isBuffering) {
                CircularProgressIndicator(
                    modifier = Modifier.size(28.dp),
                    strokeWidth = 2.5.dp,
                    color = LumenInk
                )
            } else {
                AnimatedContent(
                    targetState = isPlaying,
                    transitionSpec = {
                        (fadeIn(tween(120)) + scaleIn(initialScale = 0.6f)) togetherWith
                            (fadeOut(tween(90)) + scaleOut(targetScale = 0.6f))
                    },
                    label = "big-expressive-play"
                ) { playing ->
                    Icon(
                        imageVector = if (playing) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                        contentDescription = if (playing) "Пауза" else "Играть",
                        tint = LumenInk,
                        modifier = Modifier.size(38.dp)
                    )
                }
            }
        }
        BigPastelButton(
            icon = Icons.Rounded.SkipNext,
            description = "Следующий трек",
            size = 78.dp,
            background = palette.primary,
            content = LumenInk,
            onClick = onNext
        )
    }
}

@Composable
private fun BigPastelButton(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    description: String,
    size: androidx.compose.ui.unit.Dp,
    background: Color,
    content: Color,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .size(size)
            .shadow(10.dp, CircleShape)
            .clip(CircleShape)
            .background(background)
            .bouncyClickable(pressedScale = 0.9f, onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = icon,
            contentDescription = description,
            tint = content,
            modifier = Modifier.size(size * 0.34f)
        )
    }
}

@Composable
private fun PlayerPillRow(
    shuffle: Boolean,
    repeatMode: Int,
    isFavorite: Boolean,
    palette: ExpressivePalette,
    onShuffle: () -> Unit,
    onRepeat: () -> Unit,
    onFavorite: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(28.dp))
            .background(Color.White.copy(alpha = 0.07f))
            .border(1.dp, Color.White.copy(alpha = 0.06f), RoundedCornerShape(28.dp))
            .padding(vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        PillAction(
            icon = Icons.Rounded.Shuffle,
            description = "Перемешивание",
            active = shuffle,
            palette = palette,
            modifier = Modifier.weight(1f),
            onClick = onShuffle
        )
        PillAction(
            icon = if (repeatMode == Player.REPEAT_MODE_ONE) Icons.Rounded.RepeatOne else Icons.Rounded.Repeat,
            description = "Повтор",
            active = repeatMode != Player.REPEAT_MODE_OFF,
            palette = palette,
            modifier = Modifier.weight(1f),
            onClick = onRepeat
        )
        PillAction(
            icon = if (isFavorite) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
            description = "Избранное",
            active = isFavorite,
            palette = palette,
            modifier = Modifier.weight(1f),
            onClick = onFavorite
        )
    }
}

@Composable
private fun PillAction(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    description: String,
    active: Boolean,
    palette: ExpressivePalette,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    val color by animateColorAsState(
        targetValue = if (active) palette.primary else LumenCream.copy(alpha = 0.82f),
        animationSpec = tween(180),
        label = "pill-action"
    )
    Box(
        modifier = modifier
            .height(46.dp)
            .clip(RoundedCornerShape(24.dp))
            .bouncyClickable(pressedScale = 0.92f, onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = icon,
            contentDescription = description,
            tint = color,
            modifier = Modifier.size(24.dp)
        )
    }
}

@Composable
private fun QueueSheet(
    queue: List<Track>,
    currentIndex: Int,
    isPlaying: Boolean,
    onDismiss: () -> Unit,
    onPick: (Int) -> Unit
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = LumenSurface
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .fillMaxHeight(0.72f)
                .navigationBarsPadding()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Очередь",
                        style = MaterialTheme.typography.headlineMedium,
                        color = LumenText
                    )
                    Text(
                        text = if (isPlaying) "Играет сейчас" else "На паузе",
                        style = MaterialTheme.typography.bodyMedium,
                        color = LumenMuted
                    )
                }
                TextButton(onClick = onDismiss) {
                    Text("Закрыть", color = LumenAqua)
                }
            }
            Spacer(Modifier.height(10.dp))
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(bottom = 16.dp)
            ) {
                itemsIndexed(queue) { index, track ->
                    val isCurrent = index == currentIndex
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .animateItem()
                            .padding(horizontal = 12.dp, vertical = 1.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .background(
                                if (isCurrent) Color.White.copy(alpha = 0.06f)
                                else Color.Transparent
                            )
                            .bouncyClickable(pressedScale = 0.985f) { onPick(index) }
                            .padding(horizontal = 8.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = (index + 1).toString().padStart(2, '0'),
                            style = MaterialTheme.typography.labelMedium,
                            color = if (isCurrent) LumenAqua else LumenMuted,
                            modifier = Modifier.width(26.dp)
                        )
                        CoverArt(
                            track = track,
                            modifier = Modifier.size(42.dp),
                            corner = 10.dp
                        )
                        Spacer(Modifier.width(11.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = track.title,
                                style = MaterialTheme.typography.titleMedium,
                                color = if (isCurrent) LumenAqua else LumenText,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = track.artist,
                                style = MaterialTheme.typography.bodyMedium,
                                color = LumenMuted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        if (isCurrent) {
                            PlayingBars(
                                isPlaying = isPlaying,
                                height = 18.dp,
                                barWidth = 2.5.dp,
                                gap = 1.5.dp
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun LyricsLoading() {
    Column(
        modifier = Modifier.fillMaxSize(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        CircularProgressIndicator(
            modifier = Modifier.size(24.dp),
            strokeWidth = 2.dp,
            color = LumenAqua
        )
        Spacer(Modifier.height(10.dp))
        Text(
            text = "Ищем текст…",
            style = MaterialTheme.typography.bodyMedium,
            color = LumenMuted
        )
    }
}

@Composable
private fun NoLyricsState(
    error: String?,
    palette: ExpressivePalette,
    onRetry: () -> Unit,
    onImport: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 14.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Box(
            modifier = Modifier
                .size(46.dp)
                .clip(CircleShape)
                .background(palette.primary.copy(alpha = 0.13f)),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                Icons.Rounded.MusicNote,
                contentDescription = null,
                tint = palette.primary,
                modifier = Modifier.size(23.dp)
            )
        }
        Spacer(Modifier.height(10.dp))
        Text(
            text = "Текст не найден",
            style = MaterialTheme.typography.titleLarge,
            color = LumenText
        )
        Text(
            text = error ?: "Lumen сразу ищет синхронизированный текст: LRCLIB, NetEase, Apple Music, lyrics.ovh. " +
                "Если не нашлось, можно импортировать свой файл .lrc.",
            style = MaterialTheme.typography.bodyMedium,
            color = if (error != null) LumenCoral else LumenMuted,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 4.dp)
        )
        Row(
            modifier = Modifier.padding(top = 8.dp),
            horizontalArrangement = Arrangement.Center
        ) {
            TextButton(onClick = onRetry) {
                Text("Повторить", color = LumenAqua)
            }
            TextButton(onClick = onImport) {
                Text("Импорт .lrc", color = LumenAqua)
            }
        }
    }
}

@Composable
private fun PlainLyrics(text: String, source: String) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 4.dp, vertical = 14.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                text = "Без синхронизации",
                style = MaterialTheme.typography.labelMedium,
                color = LumenMuted
            )
            Spacer(Modifier.weight(1f))
            Text(
                text = source,
                style = MaterialTheme.typography.labelMedium,
                color = LumenMuted
            )
        }
        Spacer(Modifier.height(10.dp))
        Text(
            text = text.ifBlank { "Текст пуст." },
            style = MaterialTheme.typography.bodyLarge.copy(
                fontSize = 17.sp,
                lineHeight = 28.sp
            ),
            color = LumenText.copy(alpha = 0.82f)
        )
    }
}

@Composable
private fun EmptyPlayer(onBack: () -> Unit) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(LumenInk)
    ) {
        IconButton(
            onClick = onBack,
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(8.dp)
        ) {
            Icon(
                Icons.Rounded.KeyboardArrowDown,
                contentDescription = "Назад",
                tint = LumenText
            )
        }
        Column(
            modifier = Modifier
                .align(Alignment.Center)
                .padding(horizontal = 28.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Box(
                modifier = Modifier
                    .size(72.dp)
                    .clip(CircleShape)
                    .background(LumenAqua.copy(alpha = 0.1f)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    Icons.Rounded.MusicNote,
                    contentDescription = null,
                    tint = LumenAqua,
                    modifier = Modifier.size(32.dp)
                )
            }
            Spacer(Modifier.height(16.dp))
            Text(
                text = "Сейчас ничего не играет",
                style = MaterialTheme.typography.headlineMedium,
                color = LumenText,
                textAlign = TextAlign.Center
            )
            Text(
                text = "Вернитесь на главную и включите трек или Мою волну.",
                style = MaterialTheme.typography.bodyMedium,
                color = LumenMuted,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(top = 6.dp)
            )
            TextButton(onClick = onBack) {
                Text("Назад", color = LumenAqua)
            }
        }
    }
}

private fun activeLineIndex(lines: List<LyricLine>, positionMs: Long): Int {
    var active = -1
    for (index in lines.indices) {
        if (lines[index].timeMs <= positionMs) active = index else break
    }
    return active
}

private fun readTextFile(context: Context, uri: Uri): String? = runCatching {
    val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
        ?: return@runCatching null
    val utf8 = String(bytes, Charsets.UTF_8)
    if (utf8.contains('\uFFFD')) {
        runCatching { String(bytes, Charset.forName("windows-1251")) }.getOrDefault(utf8)
    } else {
        utf8
    }
}.getOrNull()
