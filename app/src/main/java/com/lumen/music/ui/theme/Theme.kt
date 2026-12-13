@file:OptIn(androidx.compose.ui.text.ExperimentalTextApi::class)

package com.lumen.music.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.lumen.music.R

private val LumenFont = FontFamily(
    Font(R.font.nunito, weight = FontWeight.Light, variationSettings = FontVariation.Settings(FontVariation.weight(300))),
    Font(R.font.nunito, weight = FontWeight.Normal, variationSettings = FontVariation.Settings(FontVariation.weight(400))),
    Font(R.font.nunito, weight = FontWeight.Medium, variationSettings = FontVariation.Settings(FontVariation.weight(500))),
    Font(R.font.nunito, weight = FontWeight.SemiBold, variationSettings = FontVariation.Settings(FontVariation.weight(600))),
    Font(R.font.nunito, weight = FontWeight.Bold, variationSettings = FontVariation.Settings(FontVariation.weight(700))),
    Font(R.font.nunito, weight = FontWeight.ExtraBold, variationSettings = FontVariation.Settings(FontVariation.weight(800))),
    Font(R.font.nunito, weight = FontWeight.Black, variationSettings = FontVariation.Settings(FontVariation.weight(900)))
)

private val LumenColors = darkColorScheme(
    primary = LumenCream,
    onPrimary = LumenInkSoft,
    primaryContainer = LumenSurfaceHigh,
    onPrimaryContainer = LumenCream,
    secondary = LumenPink,
    onSecondary = LumenInkSoft,
    secondaryContainer = LumenSurfaceHigh,
    onSecondaryContainer = LumenText,
    tertiary = LumenYellow,
    onTertiary = LumenInkSoft,
    background = LumenInk,
    onBackground = LumenText,
    surface = LumenSurface,
    onSurface = LumenText,
    surfaceVariant = LumenSurfaceHigh,
    onSurfaceVariant = LumenMuted,
    outline = LumenLine,
    outlineVariant = Color(0xFF1F1F1F),
    error = LumenCoral,
    onError = LumenInkSoft
)

private val LumenTypography = Typography(
    displayLarge = TextStyle(
        fontFamily = LumenFont,
        fontWeight = FontWeight.ExtraBold,
        fontSize = 56.sp,
        lineHeight = 60.sp,
        letterSpacing = (-2.2).sp
    ),
    displayMedium = TextStyle(
        fontFamily = LumenFont,
        fontWeight = FontWeight.ExtraBold,
        fontSize = 44.sp,
        lineHeight = 48.sp,
        letterSpacing = (-1.6).sp
    ),
    headlineLarge = TextStyle(
        fontFamily = LumenFont,
        fontWeight = FontWeight.ExtraBold,
        fontSize = 38.sp,
        lineHeight = 42.sp,
        letterSpacing = (-1.2).sp
    ),
    headlineMedium = TextStyle(
        fontFamily = LumenFont,
        fontWeight = FontWeight.ExtraBold,
        fontSize = 30.sp,
        lineHeight = 35.sp,
        letterSpacing = (-0.8).sp
    ),
    titleLarge = TextStyle(
        fontFamily = LumenFont,
        fontWeight = FontWeight.Bold,
        fontSize = 24.sp,
        lineHeight = 29.sp,
        letterSpacing = (-0.4).sp
    ),
    titleMedium = TextStyle(
        fontFamily = LumenFont,
        fontWeight = FontWeight.Bold,
        fontSize = 18.sp,
        lineHeight = 23.sp
    ),
    bodyLarge = TextStyle(
        fontFamily = LumenFont,
        fontWeight = FontWeight.Medium,
        fontSize = 17.sp,
        lineHeight = 24.sp
    ),
    bodyMedium = TextStyle(
        fontFamily = LumenFont,
        fontWeight = FontWeight.Medium,
        fontSize = 15.sp,
        lineHeight = 21.sp
    ),
    labelLarge = TextStyle(
        fontFamily = LumenFont,
        fontWeight = FontWeight.Bold,
        fontSize = 15.sp,
        lineHeight = 19.sp,
        letterSpacing = 0.1.sp
    ),
    labelMedium = TextStyle(
        fontFamily = LumenFont,
        fontWeight = FontWeight.SemiBold,
        fontSize = 12.5.sp,
        lineHeight = 16.sp,
        letterSpacing = 0.15.sp
    )
)

private val LumenShapes = Shapes(
    extraSmall = RoundedCornerShape(10.dp),
    small = RoundedCornerShape(14.dp),
    medium = RoundedCornerShape(20.dp),
    large = RoundedCornerShape(28.dp),
    extraLarge = RoundedCornerShape(36.dp)
)

data class LumenAccentColors(
    val aqua: Color = LumenAqua,
    val amber: Color = LumenAmber,
    val muted: Color = LumenMuted,
    val background: Color = LumenInk
)

val LocalLumenAccents = staticCompositionLocalOf { LumenAccentColors() }

@Composable
fun LumenTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = LumenColors,
        typography = LumenTypography,
        shapes = LumenShapes
    ) {
        content()
    }
}
