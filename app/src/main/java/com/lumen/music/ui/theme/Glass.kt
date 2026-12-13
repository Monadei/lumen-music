package com.lumen.music.ui.theme

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.unit.dp

val LocalLiquidGlass = staticCompositionLocalOf { true }

/**
 * Pixel/liquid-glass surface: translucent depth, a soft top highlight and a
 * hairline border. When the user turns glass off it falls back to a solid
 * Spotify-like surface.
 */
fun Modifier.liquidGlass(
    shape: Shape,
    base: Color = Color(0xFF202020),
    alpha: Float = 1f
): Modifier = composed {
    val enabled = LocalLiquidGlass.current
    if (!enabled) {
        return@composed this
            .clip(shape)
            .background(LumenSurface)
    }
    val transition = rememberInfiniteTransition(label = "glass-shimmer")
    val shimmer by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 9_000, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "glass-shimmer-x"
    )
    this
        .clip(shape)
        .drawBehind {
            drawRect(
                brush = Brush.verticalGradient(
                    colors = listOf(
                        base.copy(alpha = 0.66f * alpha),
                        Color(0xFF0B0B0B).copy(alpha = 0.88f * alpha)
                    )
                )
            )
            val glow = Offset(size.width * (0.12f + shimmer * 0.76f), 0f)
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        Color.White.copy(alpha = 0.20f * alpha),
                        Color.White.copy(alpha = 0.05f * alpha),
                        Color.Transparent
                    ),
                    center = glow,
                    radius = size.width * 0.55f
                ),
                radius = size.width * 0.55f,
                center = glow
            )
            drawRect(
                brush = Brush.radialGradient(
                    colors = listOf(Color.White.copy(alpha = 0.06f * alpha), Color.Transparent),
                    center = Offset(size.width * 0.78f, size.height * 0.9f),
                    radius = size.width * 0.5f
                )
            )
            drawRect(
                brush = Brush.verticalGradient(
                    colors = listOf(
                        Color.White.copy(alpha = 0.10f * alpha),
                        Color.Transparent
                    ),
                    endY = size.height * 0.35f
                )
            )
        }
        .border(
            width = 1.dp,
            brush = Brush.verticalGradient(
                listOf(
                    Color.White.copy(alpha = 0.20f * alpha),
                    Color.White.copy(alpha = 0.035f * alpha)
                )
            ),
            shape = shape
        )
}
