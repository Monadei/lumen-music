package com.lumen.music.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.lumen.music.ui.theme.LumenAqua
import com.lumen.music.ui.theme.LumenInk
import kotlin.math.PI
import kotlin.math.sin

@Composable
fun LumenOrb(
    palette: AlbumPalette,
    isPlaying: Boolean,
    progress: Float,
    modifier: Modifier = Modifier,
    idleAnimation: Boolean = false,
    onClick: (() -> Unit)? = null
) {
    val inspection = LocalInspectionMode.current
    val lifecycleOwner = LocalLifecycleOwner.current
    var resumed by remember { mutableStateOf(false) }
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            when (event) {
                Lifecycle.Event.ON_RESUME -> resumed = true
                Lifecycle.Event.ON_PAUSE, Lifecycle.Event.ON_STOP -> resumed = false
                else -> Unit
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        resumed = lifecycleOwner.lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    var phase by remember { mutableFloatStateOf(0f) }
    var pulse by remember { mutableFloatStateOf(0f) }
    LaunchedEffect(isPlaying, resumed, idleAnimation, inspection) {
        if (inspection) return@LaunchedEffect
        if (!resumed || (!isPlaying && !idleAnimation)) return@LaunchedEffect
        var previous = withFrameNanos { it }
        while (resumed && (isPlaying || idleAnimation)) {
            val now = withFrameNanos { it }
            val delta = ((now - previous) / 1_000_000_000f).coerceIn(0f, 0.06f)
            previous = now
            phase = (phase + delta * if (isPlaying) 1.0f else 0.35f) % 10_000f
            pulse = (pulse + delta * 1.4f) % 1f
        }
    }

    val accent = palette.primary
    val secondary = palette.secondary
    Box(
        modifier = modifier
            .size(286.dp)
            .then(
                if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier
            )
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val center = this.center
            val radius = size.minDimension / 2f
            val bodyRadius = radius * 0.70f
            val time = phase

            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        accent.copy(alpha = 0.20f + if (isPlaying) 0.05f * sin(time * 2.1f) else 0f),
                        accent.copy(alpha = 0.06f),
                        Color.Transparent
                    ),
                    center = center,
                    radius = radius
                ),
                radius = radius,
                center = center
            )

            drawCircle(
                color = accent.copy(alpha = 0.22f),
                radius = bodyRadius + 16.dp.toPx(),
                center = center,
                style = Stroke(width = 1.dp.toPx())
            )
            drawCircle(
                color = secondary.copy(alpha = 0.13f),
                radius = bodyRadius + 30.dp.toPx(),
                center = center,
                style = Stroke(width = 1.dp.toPx())
            )

            drawCircle(
                brush = Brush.linearGradient(
                    listOf(
                        Color(0xFF14282B),
                        Color(0xFF0C1217),
                        palette.background.copy(alpha = 0.95f)
                    ),
                    start = Offset(center.x - bodyRadius, center.y - bodyRadius),
                    end = Offset(center.x + bodyRadius, center.y + bodyRadius)
                ),
                radius = bodyRadius,
                center = center
            )

            val clip = Path().apply {
                addOval(
                    androidx.compose.ui.geometry.Rect(
                        center = center,
                        radius = bodyRadius
                    )
                )
            }
            clipPath(clip) {
                val startX = center.x - bodyRadius
                val width = bodyRadius * 2
                repeat(5) { layer ->
                    val path = Path()
                    val layerPhase = time * (0.34f + layer * 0.08f) + layer * 0.9f
                    val amplitude = bodyRadius *
                        (0.08f + layer * 0.012f) *
                        if (isPlaying) (0.75f + 0.35f * sin(time * 1.7f + layer)) else 0.55f
                    val baseline = center.y + bodyRadius * (layer - 2) * 0.12f
                    path.moveTo(startX, baseline)
                    val steps = 64
                    for (i in 0..steps) {
                        val x = startX + width * i / steps
                        val normalized = i / steps.toFloat()
                        val y = baseline + sin(
                            normalized * (2.2f + layer * 0.25f) * PI.toFloat() + layerPhase
                        ) * amplitude * (0.55f + 0.45f * sin(normalized * PI.toFloat()))
                        path.lineTo(x, y)
                    }
                    drawPath(
                        path = path,
                        color = if (layer % 2 == 0) accent.copy(alpha = 0.22f + layer * 0.06f)
                        else secondary.copy(alpha = 0.13f + layer * 0.04f),
                        style = Stroke(
                            width = (1.1f + layer * 0.35f).dp.toPx(),
                            cap = StrokeCap.Round
                        )
                    )
                }

                rotate(degrees = time * 7f, pivot = center) {
                    drawCircle(
                        brush = Brush.radialGradient(
                            listOf(accent.copy(alpha = 0.24f), Color.Transparent),
                            center = center + Offset(bodyRadius * 0.34f, -bodyRadius * 0.2f),
                            radius = bodyRadius * 0.75f
                        ),
                        radius = bodyRadius,
                        center = center
                    )
                }
            }

            drawCircle(
                brush = Brush.sweepGradient(
                    listOf(
                        accent.copy(alpha = 0.0f),
                        accent.copy(alpha = 0.8f),
                        secondary.copy(alpha = 0.7f),
                        accent.copy(alpha = 0.0f)
                    ),
                    center = center
                ),
                radius = bodyRadius + 4.dp.toPx(),
                center = center,
                style = Stroke(width = 1.2.dp.toPx()),
                alpha = 0.55f
            )

            val arcRadius = bodyRadius + 9.dp.toPx()
            drawArc(
                color = accent.copy(alpha = 0.16f),
                startAngle = -90f,
                sweepAngle = 360f,
                useCenter = false,
                topLeft = Offset(center.x - arcRadius, center.y - arcRadius),
                size = androidx.compose.ui.geometry.Size(arcRadius * 2, arcRadius * 2),
                style = Stroke(width = 1.4.dp.toPx(), cap = StrokeCap.Round)
            )
            if (progress > 0f) {
                drawArc(
                    brush = Brush.sweepGradient(listOf(accent, secondary, accent)),
                    startAngle = -90f,
                    sweepAngle = 360f * progress.coerceIn(0f, 1f),
                    useCenter = false,
                    topLeft = Offset(center.x - arcRadius, center.y - arcRadius),
                    size = androidx.compose.ui.geometry.Size(arcRadius * 2, arcRadius * 2),
                    style = Stroke(width = 2.dp.toPx(), cap = StrokeCap.Round)
                )
            }

            val dotAngle = (time * 0.28f) % (2f * PI.toFloat())
            val dotRadius = bodyRadius + 18.dp.toPx()
            drawCircle(
                color = secondary.copy(alpha = 0.8f),
                radius = 2.dp.toPx(),
                center = Offset(
                    center.x + kotlin.math.cos(dotAngle) * dotRadius,
                    center.y + kotlin.math.sin(dotAngle) * dotRadius
                )
            )
        }
        Box(
            Modifier
                .fillMaxSize()
                .alpha(if (isPlaying) 0.0f else 1f)
        )
    }
}

@Composable
fun SmallLumenMark(
    color: Color = LumenAqua,
    modifier: Modifier = Modifier
) {
    Canvas(modifier = modifier.size(28.dp)) {
        val radius = size.minDimension / 2f
        drawCircle(
            color = Color.Transparent,
            radius = radius,
            center = center,
            style = Stroke(width = 1.5.dp.toPx())
        )
        drawCircle(
            color = color,
            radius = radius,
            center = center,
            style = Stroke(width = 1.5.dp.toPx())
        )
        val path = Path()
        path.moveTo(size.width * 0.22f, size.height * 0.53f)
        path.cubicTo(
            size.width * 0.38f, size.height * 0.32f,
            size.width * 0.48f, size.height * 0.76f,
            size.width * 0.62f, size.height * 0.52f
        )
        path.cubicTo(
            size.width * 0.70f, size.height * 0.37f,
            size.width * 0.78f, size.height * 0.62f,
            size.width * 0.84f, size.height * 0.48f
        )
        drawPath(path, color = LumenInk, style = Stroke(width = 3.dp.toPx(), cap = StrokeCap.Round))
        drawPath(path, color = color, style = Stroke(width = 1.4.dp.toPx(), cap = StrokeCap.Round))
    }
}
