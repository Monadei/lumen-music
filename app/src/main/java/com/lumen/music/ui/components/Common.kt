package com.lumen.music.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.lumen.music.domain.model.Track
import com.lumen.music.ui.theme.LocalLiquidGlass
import com.lumen.music.ui.theme.LumenAqua
import com.lumen.music.ui.theme.LumenInk
import com.lumen.music.ui.theme.LumenLine
import com.lumen.music.ui.theme.LumenMuted
import com.lumen.music.ui.theme.LumenSurfaceHigh
import com.lumen.music.ui.theme.LumenText
import kotlin.math.absoluteValue

@Composable
fun LumenBackground(modifier: Modifier = Modifier) {
    val glass = LocalLiquidGlass.current
    val ambient = rememberInfiniteTransition(label = "ambient-background")
    val drift by ambient.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            tween(durationMillis = 26_000, easing = LinearEasing),
            RepeatMode.Reverse
        ),
        label = "ambient-drift"
    )
    val driftTwo by ambient.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            tween(durationMillis = 34_000, easing = LinearEasing),
            RepeatMode.Reverse
        ),
        label = "ambient-drift-two"
    )
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(
                        Color(0xFF151515),
                        LumenInk,
                        LumenInk
                    )
                )
            )
    ) {
        if (glass) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val radius = size.width * 0.85f
                val top = Offset(
                    x = size.width * (0.16f + drift * 0.08f),
                    y = size.height * 0.08f
                )
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(LumenAqua.copy(alpha = 0.055f), Color.Transparent),
                        center = top,
                        radius = radius
                    ),
                    radius = radius,
                    center = top,
                    blendMode = BlendMode.Screen
                )
                val middle = Offset(
                    x = size.width * (0.92f - driftTwo * 0.1f),
                    y = size.height * 0.46f
                )
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(Color(0xFF539DF5).copy(alpha = 0.045f), Color.Transparent),
                        center = middle,
                        radius = radius * 0.8f
                    ),
                    radius = radius * 0.8f,
                    center = middle,
                    blendMode = BlendMode.Screen
                )
                val bottom = Offset(
                    x = size.width * (0.22f + driftTwo * 0.1f),
                    y = size.height * 0.98f
                )
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(LumenAqua.copy(alpha = 0.075f), Color.Transparent),
                        center = bottom,
                        radius = radius * 0.75f
                    ),
                    radius = radius * 0.75f,
                    center = bottom,
                    blendMode = BlendMode.Screen
                )
            }
        }
    }
}

@Composable
fun CoverArt(
    track: Track,
    modifier: Modifier = Modifier,
    corner: Dp = 6.dp
) {
    val seed = remember(track.key) { track.key.hashCode().absoluteValue }
    val fallback = Brush.linearGradient(
        listOf(
            Color.hsl((seed % 360).toFloat(), 0.35f, 0.24f),
            Color.hsl(((seed / 7) % 360).toFloat(), 0.35f, 0.12f)
        )
    )
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(corner))
            .background(fallback),
        contentAlignment = Alignment.Center
    ) {
        if (!track.artworkUri.isNullOrBlank()) {
            AsyncImage(
                model = track.artworkUri,
                contentDescription = "Обложка ${track.title}",
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize()
            )
        } else {
            Icon(
                imageVector = Icons.Rounded.MusicNote,
                contentDescription = null,
                tint = Color.White.copy(alpha = 0.62f),
                modifier = Modifier.size(26.dp)
            )
        }
    }
}

@Composable
fun TrackRow(
    track: Track,
    isFavorite: Boolean,
    onPlay: () -> Unit,
    onFavorite: () -> Unit,
    modifier: Modifier = Modifier,
    showCover: Boolean = true,
    showFavorite: Boolean = false,
    isCurrent: Boolean = false,
    isPlaying: Boolean = false,
    trailing: @Composable (() -> Unit)? = null
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(vertical = 3.dp)
            .clip(RoundedCornerShape(22.dp))
            .background(com.lumen.music.ui.theme.LumenSurface)
            .bouncyClickable(pressedScale = 0.985f, onClick = onPlay)
            .padding(horizontal = 10.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        if (showCover) {
            Box {
                CoverArt(track = track, modifier = Modifier.size(54.dp), corner = 16.dp)
                if (isCurrent) {
                    Box(
                        modifier = Modifier
                            .matchParentSize()
                            .clip(RoundedCornerShape(16.dp))
                            .background(Color.Black.copy(alpha = 0.35f)),
                        contentAlignment = Alignment.Center
                    ) {
                        PlayingBars(
                            isPlaying = isPlaying,
                            modifier = Modifier,
                            color = com.lumen.music.ui.theme.LumenCream,
                            barWidth = 2.5.dp,
                            gap = 1.5.dp,
                            height = 15.dp
                        )
                    }
                }
            }
            Spacer(Modifier.width(12.dp))
        }
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = track.title,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                style = MaterialTheme.typography.titleMedium.copy(fontSize = 16.sp),
                color = if (isCurrent) com.lumen.music.ui.theme.LumenCream else LumenText
            )
            Text(
                text = buildString {
                    append(track.artist)
                    if (track.album.isNotBlank() && track.album != track.artist) {
                        append(" · ")
                        append(track.album)
                    }
                },
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                style = MaterialTheme.typography.bodyMedium.copy(fontSize = 13.sp),
                color = LumenMuted
            )
        }
        if (showFavorite) {
            Box(
                modifier = Modifier
                    .size(38.dp)
                    .clip(CircleShape)
                    .background(com.lumen.music.ui.theme.LumenSurfaceHigh),
                contentAlignment = Alignment.Center
            ) {
                AnimatedHeartButton(
                    isFavorite = isFavorite,
                    onToggle = onFavorite,
                    inactiveColor = LumenMuted,
                    iconSize = 19.dp,
                    modifier = Modifier.size(38.dp)
                )
            }
        }
        if (trailing != null) {
            Box(
                modifier = Modifier
                    .size(38.dp)
                    .clip(CircleShape)
                    .background(com.lumen.music.ui.theme.LumenSurfaceHigh),
                contentAlignment = Alignment.Center
            ) {
                trailing()
            }
        }
    }
}

@Composable
fun MediaCard(
    track: Track,
    onPlay: () -> Unit,
    modifier: Modifier = Modifier,
    subtitle: String = track.artist,
    isCurrent: Boolean = false,
    isPlaying: Boolean = false
) {
    Column(
        modifier = modifier
            .width(164.dp)
            .clip(RoundedCornerShape(22.dp))
            .bouncyClickable(pressedScale = 0.96f, onClick = onPlay)
    ) {
        Box {
            CoverArt(
                track = track,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(164.dp),
                corner = 22.dp
            )
            if (isCurrent) {
                Box(
                    modifier = Modifier
                        .matchParentSize()
                        .background(Color.Black.copy(alpha = 0.38f))
                )
                PlayingBars(
                    isPlaying = isPlaying,
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(9.dp),
                    height = 17.dp
                )
            }
        }
        Spacer(Modifier.height(9.dp))
        Text(
            text = track.title,
            style = MaterialTheme.typography.titleMedium.copy(fontSize = 16.sp),
            color = if (isCurrent) LumenAqua else LumenText,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Spacer(Modifier.height(2.dp))
        Text(
            text = subtitle,
            style = MaterialTheme.typography.bodyMedium.copy(fontSize = 13.sp),
            color = LumenMuted,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
fun SectionTitle(
    title: String,
    action: String? = null,
    onAction: (() -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(top = 26.dp, bottom = 12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = title,
            style = MaterialTheme.typography.titleLarge,
            color = LumenText,
            modifier = Modifier.weight(1f)
        )
        if (action != null && onAction != null) {
            Text(
                text = action,
                color = LumenMuted,
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier
                    .clip(RoundedCornerShape(6.dp))
                    .bouncyClickable(pressedScale = 0.94f, onClick = onAction)
                    .padding(6.dp)
            )
        }
    }
}

@Composable
fun EmptyState(
    title: String,
    subtitle: String,
    modifier: Modifier = Modifier,
    icon: @Composable (() -> Unit)? = null,
    action: @Composable (() -> Unit)? = null
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(8.dp))
            .background(LumenSurfaceHigh.copy(alpha = 0.7f))
            .padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        icon?.invoke()
        if (icon != null) Spacer(Modifier.height(12.dp))
        Text(
            title,
            style = MaterialTheme.typography.titleLarge,
            color = LumenText,
            textAlign = androidx.compose.ui.text.style.TextAlign.Center
        )
        Spacer(Modifier.height(6.dp))
        Text(
            subtitle,
            style = MaterialTheme.typography.bodyMedium,
            color = LumenMuted,
            modifier = Modifier.fillMaxWidth(),
            textAlign = androidx.compose.ui.text.style.TextAlign.Center
        )
        if (action != null) {
            Spacer(Modifier.height(16.dp))
            action()
        }
    }
}

fun formatDuration(ms: Long): String {
    if (ms <= 0) return "0:00"
    val totalSeconds = (ms / 1000).coerceAtLeast(0)
    val minutes = totalSeconds / 60
    val seconds = totalSeconds % 60
    return "%d:%02d".format(minutes, seconds)
}

fun artworkContentDescription(track: Track) = "Обложка ${track.title}"

@Composable
fun GreenPlayButton(
    isPlaying: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    size: Dp = 48.dp
) {
    Box(
        modifier = modifier
            .size(size)
            .clip(CircleShape)
            .background(LumenAqua)
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = if (isPlaying) {
                Icons.Rounded.Pause
            } else {
                Icons.Rounded.PlayArrow
            },
            contentDescription = if (isPlaying) "Пауза" else "Играть",
            tint = LumenInk,
            modifier = Modifier.size(size * 0.56f)
        )
    }
}

@Composable
fun LumenChip(
    text: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val background by androidx.compose.animation.animateColorAsState(
        targetValue = if (selected) com.lumen.music.ui.theme.LumenCream else Color.Transparent,
        animationSpec = androidx.compose.animation.core.tween(180),
        label = "chip-bg"
    )
    val foreground by androidx.compose.animation.animateColorAsState(
        targetValue = if (selected) com.lumen.music.ui.theme.LumenInk else com.lumen.music.ui.theme.LumenCream,
        animationSpec = androidx.compose.animation.core.tween(180),
        label = "chip-fg"
    )
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(999.dp))
            .background(background)
            .then(
                if (!selected) {
                    Modifier.border(
                        1.dp,
                        com.lumen.music.ui.theme.LumenLine,
                        RoundedCornerShape(999.dp)
                    )
                } else {
                    Modifier
                }
            )
            .bouncyClickable(pressedScale = 0.94f, onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 9.dp)
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelLarge,
            color = foreground
        )
    }
}

@Composable
fun LumenEmptyState(
    title: String,
    subtitle: String,
    modifier: Modifier = Modifier,
    action: (@Composable () -> Unit)? = null
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(28.dp))
            .background(com.lumen.music.ui.theme.LumenSurface)
            .padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Box(
            modifier = Modifier
                .size(56.dp)
                .clip(CircleShape)
                .background(com.lumen.music.ui.theme.LumenSurfaceHigh),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                Icons.Rounded.MusicNote,
                contentDescription = null,
                tint = com.lumen.music.ui.theme.LumenCream,
                modifier = Modifier.size(26.dp)
            )
        }
        Spacer(Modifier.height(12.dp))
        Text(
            text = title,
            style = MaterialTheme.typography.titleLarge,
            color = com.lumen.music.ui.theme.LumenText,
            textAlign = androidx.compose.ui.text.style.TextAlign.Center
        )
        Text(
            text = subtitle,
            style = MaterialTheme.typography.bodyMedium,
            color = com.lumen.music.ui.theme.LumenMuted,
            textAlign = androidx.compose.ui.text.style.TextAlign.Center,
            modifier = Modifier.padding(top = 5.dp)
        )
        if (action != null) {
            Spacer(Modifier.height(14.dp))
            action()
        }
    }
}
