package com.lumen.music.ui.components

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalContext
import androidx.palette.graphics.Palette
import com.lumen.music.ui.theme.LumenAmber
import com.lumen.music.ui.theme.LumenPink
import com.lumen.music.ui.theme.LumenInk
import com.lumen.music.ui.theme.LumenYellow
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.ConcurrentHashMap
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

data class AlbumPalette(
    val primary: Color = LumenPink,
    val secondary: Color = LumenYellow,
    val background: Color = LumenInk
)

private val paletteCache = ConcurrentHashMap<String, AlbumPalette>()

@Composable
fun rememberAlbumPalette(artworkUri: String?): AlbumPalette {
    val context = LocalContext.current
    var palette by remember(artworkUri) {
        mutableStateOf(artworkUri?.let(paletteCache::get) ?: AlbumPalette())
    }
    LaunchedEffect(artworkUri) {
        if (artworkUri.isNullOrBlank()) {
            palette = AlbumPalette()
            return@LaunchedEffect
        }
        paletteCache[artworkUri]?.let {
            palette = it
            return@LaunchedEffect
        }
        val loaded = withContext(Dispatchers.IO) {
            runCatching {
                val bitmap = loadBitmap(context, artworkUri) ?: return@runCatching AlbumPalette()
                val generated = Palette.from(bitmap).maximumColorCount(24).generate()
                bitmap.recycle()
                val primary = generated.getVibrantColor(0)
                    .takeIf { it != 0 }
                    ?: generated.getDominantColor(0)
                val secondary = generated.getLightVibrantColor(0)
                    .takeIf { it != 0 }
                    ?: generated.getMutedColor(0)
                val background = generated.getDarkMutedColor(0)
                    .takeIf { it != 0 }
                    ?: generated.getDarkVibrantColor(0)
                if (primary == 0) AlbumPalette() else {
                    AlbumPalette(
                        primary = Color(primary).ensureVisible(),
                        secondary = Color(if (secondary != 0) secondary else primary),
                        background = if (background != 0) Color(background) else LumenInk
                    )
                }
            }.getOrDefault(AlbumPalette())
        }
        paletteCache[artworkUri] = loaded
        palette = loaded
    }
    return palette
}

private fun loadBitmap(context: Context, value: String): Bitmap? {
    return if (value.startsWith("content://") || value.startsWith("file://")) {
        context.contentResolver.openInputStream(Uri.parse(value))?.use {
            BitmapFactory.decodeStream(it)
        }
    } else {
        val connection = URL(value).openConnection() as HttpURLConnection
        connection.connectTimeout = 5_000
        connection.readTimeout = 7_000
        connection.instanceFollowRedirects = true
        connection.inputStream.use { BitmapFactory.decodeStream(it) }
    }
}

private fun Color.ensureVisible(): Color {
    if (luminance() > 0.62f) return this
    return Color(
        red = (red * 1.25f + 0.06f).coerceIn(0f, 1f),
        green = (green * 1.25f + 0.06f).coerceIn(0f, 1f),
        blue = (blue * 1.25f + 0.06f).coerceIn(0f, 1f),
        alpha = 1f
    )
}
