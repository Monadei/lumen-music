package com.lumen.music.ui.components

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.SkipNext
import androidx.compose.material.icons.rounded.SkipPrevious
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.lumen.music.domain.model.Track
import com.lumen.music.ui.theme.LumenCream
import com.lumen.music.ui.theme.LumenInk
import com.lumen.music.ui.theme.LumenMuted
import com.lumen.music.ui.theme.LocalLiquidGlass
import kotlinx.coroutines.launch
import kotlin.math.abs

@Composable
fun MiniPlayer(
    track: Track,
    isPlaying: Boolean,
    isFavorite: Boolean,
    progress: Float,
    onOpen: () -> Unit,
    onPlayPause: () -> Unit,
    onFavorite: () -> Unit,
    onNext: () -> Unit,
    onPrevious: () -> Unit,
    modifier: Modifier = Modifier
) {
    val density = LocalDensity.current
    val screenWidthPx = with(density) {
        LocalConfiguration.current.screenWidthDp.dp.toPx()
    }
    val swipeThreshold = with(density) { 76.dp.toPx() }
    val scope = rememberCoroutineScope()
    val settle = remember { Animatable(0f) }
    var dragX by remember { mutableFloatStateOf(0f) }
    var dragging by remember { mutableStateOf(false) }
    val offsetX = if (dragging) dragX else settle.value
    val palette = rememberExpressivePalette(track.artworkUri)
    val glass = LocalLiquidGlass.current
    val tintTop by animateColorAsState(palette.backgroundTop, tween(700), label = "mini-top")
    val tintPrimary by animateColorAsState(palette.primary, tween(700), label = "mini-primary")
    val tintSecondary by animateColorAsState(palette.secondary, tween(700), label = "mini-secondary")

    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val pressScale by animateFloatAsState(
        targetValue = if (pressed) 0.985f else 1f,
        animationSpec = spring(dampingRatio = 0.6f, stiffness = 800f),
        label = "mini-press"
    )

    val shape = RoundedCornerShape(28.dp)
    Column(
        modifier = modifier
            .fillMaxWidth()
            .graphicsLayer {
                translationX = offsetX
                val fraction = (abs(offsetX) / screenWidthPx).coerceIn(0f, 0.35f)
                alpha = 1f - fraction * 0.7f
                scaleX = pressScale
                scaleY = pressScale
            }
            .shadow(20.dp, shape, clip = false)
            .clip(shape)
            .background(
                Brush.horizontalGradient(
                    listOf(
                        tintTop.blend(tintPrimary, 0.22f),
                        palette.card.blend(LumenInk, 0.15f)
                    )
                )
            )
            .then(
                if (glass) {
                    Modifier
                        .background(
                            Brush.verticalGradient(
                                listOf(Color.White.copy(alpha = 0.10f), Color.Transparent)
                            )
                        )
                        .border(1.dp, Color.White.copy(alpha = 0.13f), shape)
                } else {
                    Modifier.border(1.dp, Color.White.copy(alpha = 0.06f), shape)
                }
            )
            .pointerInput(Unit) {
                detectHorizontalDragGestures(
                    onDragStart = {
                        dragging = true
                        dragX = settle.value
                    },
                    onHorizontalDrag = { change, amount ->
                        change.consume()
                        dragX += amount
                    },
                    onDragEnd = {
                        dragging = false
                        val final = dragX
                        scope.launch {
                            settle.snapTo(final)
                            if (abs(final) > swipeThreshold) {
                                if (final < 0f) onNext() else onPrevious()
                            }
                            settle.animateTo(
                                targetValue = 0f,
                                animationSpec = spring(dampingRatio = 0.7f, stiffness = 420f)
                            )
                        }
                    },
                    onDragCancel = {
                        dragging = false
                        val final = dragX
                        scope.launch {
                            settle.snapTo(final)
                            settle.animateTo(
                                targetValue = 0f,
                                animationSpec = spring(dampingRatio = 0.7f, stiffness = 420f)
                            )
                        }
                    }
                )
            }
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                onClick = onOpen
            )
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(start = 8.dp, end = 6.dp, top = 8.dp, bottom = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            AnimatedContent(
                targetState = track,
                modifier = Modifier.weight(1f),
                contentKey = { it.key },
                transitionSpec = {
                    (fadeIn(tween(230)) +
                        slideInHorizontally(tween(260)) { it / 3 }) togetherWith
                        (fadeOut(tween(150)) +
                            slideOutHorizontally(tween(200)) { -it / 3 })
                },
                label = "mini-track"
            ) { current ->
                Row(verticalAlignment = Alignment.CenterVertically) {
                    CoverArt(
                        track = current,
                        modifier = Modifier.size(50.dp),
                        corner = 12.dp
                    )
                    Spacer(Modifier.width(11.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = current.title,
                            style = MaterialTheme.typography.titleMedium,
                            color = LumenCream,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = current.artist,
                            style = MaterialTheme.typography.bodyMedium,
                            color = LumenMuted,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }
            IconButton(
                onClick = onPrevious,
                modifier = Modifier.size(36.dp)
            ) {
                Icon(
                    Icons.Rounded.SkipPrevious,
                    contentDescription = "Предыдущий",
                    tint = LumenCream.copy(alpha = 0.9f),
                    modifier = Modifier.size(23.dp)
                )
            }
            Box(
                modifier = Modifier
                    .size(44.dp)
                    .clip(CircleShape)
                    .background(tintSecondary)
                    .bouncyClickable(pressedScale = 0.9f, onClick = onPlayPause),
                contentAlignment = Alignment.Center
            ) {
                AnimatedPlayPauseIcon(
                    isPlaying = isPlaying,
                    tint = LumenInk,
                    size = 25.dp
                )
            }
            IconButton(
                onClick = onNext,
                modifier = Modifier.size(36.dp)
            ) {
                Icon(
                    Icons.Rounded.SkipNext,
                    contentDescription = "Следующий",
                    tint = LumenCream.copy(alpha = 0.9f),
                    modifier = Modifier.size(23.dp)
                )
            }
        }
        key(track.key) {
            val shownProgress by animateFloatAsState(
                targetValue = progress.coerceIn(0f, 1f),
                animationSpec = tween(durationMillis = 900, easing = LinearEasing),
                label = "mini-progress"
            )
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(2.dp)
                    .background(Color.White.copy(alpha = 0.10f))
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth(shownProgress)
                        .fillMaxHeight()
                        .background(tintPrimary)
                )
            }
        }
    }
}

private fun Color.blend(other: Color, amount: Float): Color {
    val t = amount.coerceIn(0f, 1f)
    return Color(
        red = red + (other.red - red) * t,
        green = green + (other.green - green) * t,
        blue = blue + (other.blue - blue) * t,
        alpha = alpha + (other.alpha - alpha) * t
    )
}
