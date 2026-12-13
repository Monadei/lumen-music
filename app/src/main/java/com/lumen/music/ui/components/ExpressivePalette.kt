package com.lumen.music.ui.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.graphics.Color
import com.lumen.music.ui.theme.LumenInk
import com.lumen.music.ui.theme.LumenPink
import com.lumen.music.ui.theme.LumenSurface
import com.lumen.music.ui.theme.LumenYellow
import com.lumen.music.ui.theme.toDeepTint
import com.lumen.music.ui.theme.toPastel
import kotlin.math.abs

/**
 * Musicli-style expressive palette: deep tinted canvas + soft pastel controls.
 */
data class ExpressivePalette(
    val backgroundTop: Color = Color(0xFF3A2626),
    val background: Color = LumenInk,
    val card: Color = LumenSurface,
    val primary: Color = LumenPink,
    val secondary: Color = LumenYellow,
    val onPastel: Color = LumenInk
)

@Composable
fun rememberExpressivePalette(artworkUri: String?): ExpressivePalette {
    val album = rememberAlbumPalette(artworkUri)
    return remember(album) {
        val primary = album.primary.toPastel(0.58f)
        var secondary = album.secondary.toPastel(0.72f)
        if (abs(primary.red - secondary.red) +
            abs(primary.green - secondary.green) +
            abs(primary.blue - secondary.blue) < 0.2f
        ) {
            secondary = LumenYellow
        }
        val top = album.primary.toDeepTint(0.30f)
            .blend(album.background.toDeepTint(0.55f), 0.35f)
        ExpressivePalette(
            backgroundTop = top,
            background = LumenInk,
            card = album.background.toDeepTint(0.62f),
            primary = primary,
            secondary = secondary
        )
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
