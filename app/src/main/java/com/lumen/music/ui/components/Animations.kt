package com.lumen.music.ui.components

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.togetherWith
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.StartOffset
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.lumen.music.ui.theme.LumenAqua
import com.lumen.music.ui.theme.LumenCream
import com.lumen.music.ui.theme.LumenInk
import com.lumen.music.ui.theme.LumenMuted
import com.lumen.music.ui.theme.LumenText
import kotlinx.coroutines.delay

/**
 * Spotify-like press feedback: a quick, subtle scale with no ripple.
 */
fun Modifier.bouncyClickable(
    enabled: Boolean = true,
    pressedScale: Float = 0.96f,
    onClick: () -> Unit
): Modifier = composed {
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && enabled) pressedScale else 1f,
        animationSpec = spring(dampingRatio = 0.55f, stiffness = 800f),
        label = "bouncy-scale"
    )
    this
        .graphicsLayer {
            scaleX = scale
            scaleY = scale
        }
        .clickable(
            interactionSource = interactionSource,
            indication = null,
            enabled = enabled,
            onClick = onClick
        )
}

/**
 * The small green bars Spotify shows next to the currently playing row.
 */
@Composable
fun PlayingBars(
    isPlaying: Boolean,
    modifier: Modifier = Modifier,
    color: Color = LumenAqua,
    barWidth: Dp = 3.dp,
    gap: Dp = 2.dp,
    height: Dp = 15.dp
) {
    val transition = rememberInfiniteTransition(label = "playing-bars")
    val first by transition.animateFloat(
        initialValue = 0.2f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 430, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse,
            initialStartOffset = StartOffset(0)
        ),
        label = "bar-1"
    )
    val second by transition.animateFloat(
        initialValue = 0.18f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 540, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse,
            initialStartOffset = StartOffset(120)
        ),
        label = "bar-2"
    )
    val third by transition.animateFloat(
        initialValue = 0.22f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 380, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse,
            initialStartOffset = StartOffset(210)
        ),
        label = "bar-3"
    )
    val fourth by transition.animateFloat(
        initialValue = 0.16f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 610, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse,
            initialStartOffset = StartOffset(70)
        ),
        label = "bar-4"
    )
    val liveValues = floatArrayOf(first, second, third, fourth)
    val pausedValues = floatArrayOf(0.42f, 0.72f, 0.5f, 0.28f)

    Row(
        modifier = modifier.height(height),
        horizontalArrangement = Arrangement.spacedBy(gap),
        verticalAlignment = Alignment.Bottom
    ) {
        repeat(4) { index ->
            val fraction = if (isPlaying) {
                liveValues[index].coerceIn(0.14f, 1f)
            } else {
                pausedValues[index]
            }
            Box(
                modifier = Modifier
                    .width(barWidth)
                    .fillMaxHeight(fraction)
                    .clip(RoundedCornerShape(barWidth))
                    .background(color)
            )
        }
    }
}

@Composable
fun AnimatedHeartButton(
    isFavorite: Boolean,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier,
    activeColor: Color = LumenAqua,
    inactiveColor: Color = LumenText,
    iconSize: Dp = 24.dp
) {
    val haptic = LocalHapticFeedback.current
    val scale = remember { Animatable(1f) }
    var firstPass by remember { mutableStateOf(true) }
    LaunchedEffect(isFavorite) {
        if (firstPass) {
            firstPass = false
            return@LaunchedEffect
        }
        scale.snapTo(0.7f)
        scale.animateTo(1.22f, spring(dampingRatio = 0.4f, stiffness = 720f))
        scale.animateTo(1f, spring(dampingRatio = 0.55f, stiffness = 520f))
    }
    val tint by animateColorAsState(
        targetValue = if (isFavorite) activeColor else inactiveColor,
        animationSpec = tween(durationMillis = 180),
        label = "heart-tint"
    )
    IconButton(
        onClick = {
            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
            onToggle()
        },
        modifier = modifier
    ) {
        Icon(
            imageVector = if (isFavorite) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
            contentDescription = if (isFavorite) "Убрать из избранного" else "В избранное",
            tint = tint,
            modifier = Modifier
                .size(iconSize)
                .graphicsLayer {
                    scaleX = scale.value
                    scaleY = scale.value
                }
        )
    }
}

@Composable
fun AnimatedPlayPauseIcon(
    isPlaying: Boolean,
    tint: Color,
    size: Dp,
    modifier: Modifier = Modifier
) {
    AnimatedContent(
        targetState = isPlaying,
        modifier = modifier,
        transitionSpec = {
            (fadeIn(tween(durationMillis = 120)) + scaleIn(initialScale = 0.65f)) togetherWith
                (fadeOut(tween(durationMillis = 90)) + scaleOut(targetScale = 0.65f))
        },
        label = "play-pause-icon"
    ) { playing ->
        Icon(
            imageVector = if (playing) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
            contentDescription = if (playing) "Пауза" else "Играть",
            tint = tint,
            modifier = Modifier.size(size)
        )
    }
}

/**
 * The big circular play button with Spotify-like press and icon transitions.
 */
@Composable
fun SpotifyPlayButton(
    isPlaying: Boolean,
    isBuffering: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    size: Dp = 64.dp,
    containerColor: Color = Color.White,
    contentColor: Color = LumenInk
) {
    val haptic = LocalHapticFeedback.current
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) 0.9f else 1f,
        animationSpec = spring(dampingRatio = 0.55f, stiffness = 800f),
        label = "play-button-scale"
    )
    Box(
        modifier = modifier
            .size(size)
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
            }
            .clip(CircleShape)
            .background(containerColor)
            .clickable(
                interactionSource = interactionSource,
                indication = null
            ) {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                onClick()
            },
        contentAlignment = Alignment.Center
    ) {
        if (isBuffering) {
            CircularProgressIndicator(
                modifier = Modifier.size(size * 0.34f),
                strokeWidth = 2.5.dp,
                color = contentColor
            )
        } else {
            AnimatedContent(
                targetState = isPlaying,
                transitionSpec = {
                    (fadeIn(tween(120)) + scaleIn(initialScale = 0.6f)) togetherWith
                        (fadeOut(tween(90)) + scaleOut(targetScale = 0.6f))
                },
                label = "big-play-icon"
            ) { playing ->
                Icon(
                    imageVector = if (playing) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                    contentDescription = if (playing) "Пауза" else "Играть",
                    tint = contentColor,
                    modifier = Modifier.size(size * 0.48f)
                )
            }
        }
    }
}

/**
 * The green check used in the mini player as a "liked" indicator.
 */
@Composable
fun MiniFavoriteButton(
    isFavorite: Boolean,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier
) {
    val haptic = LocalHapticFeedback.current
    val scale = remember { Animatable(1f) }
    var firstPass by remember { mutableStateOf(true) }
    LaunchedEffect(isFavorite) {
        if (firstPass) {
            firstPass = false
            return@LaunchedEffect
        }
        scale.snapTo(0.72f)
        scale.animateTo(1.2f, spring(dampingRatio = 0.42f, stiffness = 750f))
        scale.animateTo(1f, spring(dampingRatio = 0.55f, stiffness = 520f))
    }
    val container by animateColorAsState(
        targetValue = if (isFavorite) LumenAqua else Color.Transparent,
        animationSpec = tween(durationMillis = 180),
        label = "mini-favorite-bg"
    )
    val borderColor by animateColorAsState(
        targetValue = if (isFavorite) Color.Transparent else LumenMuted.copy(alpha = 0.7f),
        animationSpec = tween(durationMillis = 180),
        label = "mini-favorite-border"
    )
    val iconColor by animateColorAsState(
        targetValue = if (isFavorite) LumenInk else LumenMuted,
        animationSpec = tween(durationMillis = 180),
        label = "mini-favorite-icon"
    )
    Box(
        modifier = modifier
            .size(29.dp)
            .graphicsLayer {
                scaleX = scale.value
                scaleY = scale.value
            }
            .clip(CircleShape)
            .background(container)
            .border(1.5.dp, borderColor, CircleShape)
            .bouncyClickable(pressedScale = 0.86f) {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                onToggle()
            },
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = Icons.Rounded.Check,
            contentDescription = if (isFavorite) "Убрать из избранного" else "В избранное",
            tint = iconColor,
            modifier = Modifier.size(17.dp)
        )
    }
}

/**
 * Fades and slides content in once, staggered by [index].
 */
@Composable
fun StaggeredEntrance(
    index: Int,
    modifier: Modifier = Modifier,
    baseDelayMs: Int = 38,
    content: @Composable () -> Unit
) {
    var visible by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        delay(index.coerceAtLeast(0) * baseDelayMs.toLong())
        visible = true
    }
    val alpha by animateFloatAsState(
        targetValue = if (visible) 1f else 0f,
        animationSpec = tween(durationMillis = 320, easing = FastOutSlowInEasing),
        label = "entrance-alpha"
    )
    val translation by animateFloatAsState(
        targetValue = if (visible) 0f else 22f,
        animationSpec = tween(durationMillis = 400, easing = FastOutSlowInEasing),
        label = "entrance-offset"
    )
    Box(
        modifier = modifier.graphicsLayer {
            this.alpha = alpha
            translationY = translation.dp.toPx()
        }
    ) {
        content()
    }
}

@Composable
fun ProfileAvatar(
    modifier: Modifier = Modifier,
    size: Dp = 32.dp,
    onClick: (() -> Unit)? = null
) {
    val clickModifier = if (onClick != null) {
        Modifier.bouncyClickable(pressedScale = 0.9f, onClick = onClick)
    } else {
        Modifier
    }
    Box(
        modifier = modifier
            .size(size)
            .then(clickModifier)
            .clip(CircleShape)
            .background(LumenCream),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = Icons.Rounded.Person,
            contentDescription = "Профиль",
            tint = LumenInk,
            modifier = Modifier.size(size * 0.6f)
        )
    }
}
