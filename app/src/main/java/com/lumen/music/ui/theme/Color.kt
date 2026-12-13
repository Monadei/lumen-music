package com.lumen.music.ui.theme

import androidx.compose.ui.graphics.Color

// Musicli-inspired expressive palette: near-black canvas, warm cream type,
// and dynamic pastel accents taken from the current cover art.
val LumenInk = Color(0xFF0B0B0B)
val LumenInkSoft = Color(0xFF000000)
val LumenSurface = Color(0xFF1A1A1A)
val LumenSurfaceHigh = Color(0xFF262626)
val LumenLine = Color(0xFF303030)
val LumenCream = Color(0xFFF2EDE4)
val LumenText = LumenCream
val LumenMuted = Color(0xFFA6A29B)
val LumenSubtle = Color(0xFF6F6B65)
val LumenPink = Color(0xFFF3B5B9)
val LumenYellow = Color(0xFFEDE3A6)
val LumenGreen = Color(0xFF1ED760)
// Backward-compatible accent name used across the app. The new accent is cream,
// while the green is reserved for the Lumen logo/wave/icon.
val LumenAqua = LumenCream
val LumenAquaDim = Color(0xFFB9B3A9)
val LumenAmber = LumenYellow
val LumenCoral = Color(0xFFF08A8E)
val LumenBlue = Color(0xFF9BB8D7)
val LumenViolet = Color(0xFFCBAEC9)

fun Color.blend(other: Color, amount: Float): Color {
    val t = amount.coerceIn(0f, 1f)
    return Color(
        red = red + (other.red - red) * t,
        green = green + (other.green - green) * t,
        blue = blue + (other.blue - blue) * t,
        alpha = alpha + (other.alpha - alpha) * t
    )
}

/** Soft pastel version of an album colour for big expressive buttons. */
fun Color.toPastel(amount: Float = 0.62f): Color = blend(LumenCream, amount)

/** Deep tinted canvas colour for the now-playing background/mini player. */
fun Color.toDeepTint(amount: Float = 0.72f): Color = blend(LumenInk, amount)
