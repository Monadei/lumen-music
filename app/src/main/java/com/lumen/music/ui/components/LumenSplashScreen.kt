package com.lumen.music.ui.components

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.lumen.music.ui.theme.LumenAqua
import com.lumen.music.ui.theme.LumenGreen
import com.lumen.music.ui.theme.LumenInk
import com.lumen.music.ui.theme.LumenMuted
import com.lumen.music.ui.theme.LumenText

@Composable
fun LumenSplashScreen() {
    val transition = rememberInfiniteTransition(label = "splash")
    val pulse by transition.animateFloat(
        initialValue = 0.94f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 900, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "splash-pulse"
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(LumenInk),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Box(
                modifier = Modifier
                    .size(148.dp)
                    .graphicsLayer {
                        scaleX = pulse
                        scaleY = pulse
                    }
                    .clip(CircleShape)
                    .background(LumenGreen),
                contentAlignment = Alignment.Center
            ) {
                Canvas(modifier = Modifier.size(92.dp)) {
                    val width = size.width
                    val height = size.height

                    fun wave(y: Float, lift: Float, startX: Float, endX: Float, stroke: Float) {
                        val path = Path().apply {
                            moveTo(startX * width, y * height)
                            quadraticBezierTo(
                                0.5f * width,
                                (y - lift) * height,
                                endX * width,
                                y * height
                            )
                        }
                        drawPath(
                            path = path,
                            color = LumenInk,
                            style = Stroke(width = stroke * width, cap = StrokeCap.Round)
                        )
                    }

                    wave(y = 0.36f, lift = 0.10f, startX = 0.30f, endX = 0.70f, stroke = 0.085f)
                    wave(y = 0.53f, lift = 0.115f, startX = 0.24f, endX = 0.76f, stroke = 0.09f)
                    wave(y = 0.71f, lift = 0.13f, startX = 0.18f, endX = 0.82f, stroke = 0.095f)
                }
            }
            Spacer(Modifier.height(28.dp))
            Text(
                text = "Lumen",
                color = LumenText,
                fontSize = 30.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = (-0.5).sp
            )
            Spacer(Modifier.height(6.dp))
            Text(
                text = "Твоя музыка. Только локально.",
                color = LumenMuted,
                fontSize = 13.sp
            )
        }
    }
}
