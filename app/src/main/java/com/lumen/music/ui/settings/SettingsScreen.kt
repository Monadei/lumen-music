package com.lumen.music.ui.settings

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.GraphicEq
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.LibraryMusic
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Lyrics
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.lumen.music.BuildConfig
import com.lumen.music.domain.model.WaveFamiliarity
import com.lumen.music.domain.model.WaveMood
import com.lumen.music.ui.MainViewModel
import com.lumen.music.ui.components.LumenChip
import com.lumen.music.ui.components.bouncyClickable
import com.lumen.music.ui.theme.LumenCream
import com.lumen.music.ui.theme.LumenInk
import com.lumen.music.ui.theme.LumenLine
import com.lumen.music.ui.theme.LumenMuted
import com.lumen.music.ui.theme.LumenPink
import com.lumen.music.ui.theme.LumenSurface
import com.lumen.music.ui.theme.LumenSurfaceHigh
import com.lumen.music.ui.theme.LumenText
import com.lumen.music.ui.theme.LumenYellow

private enum class SettingsKey(
    val title: String,
    val subtitle: String,
    val icon: ImageVector,
    val light: Boolean
) {
    MUSIC("Управление музыкой", "Папки, обновление медиатеки и сканирование", Icons.Rounded.LibraryMusic, true),
    APPEARANCE("Внешний вид", "Стекло, свечение и визуальные эффекты", Icons.Rounded.Palette, true),
    WAVE("Моя волна", "Настроение и знакомство", Icons.Rounded.GraphicEq, false),
    LYRICS("Текст песни", "Размер, источники и импорт", Icons.Rounded.Lyrics, false),
    PRIVACY("Приватность", "Что остаётся на устройстве", Icons.Rounded.Lock, true),
    ABOUT("О приложении", "Версия и благодарности", Icons.Rounded.Info, false)
}

@Composable
fun SettingsScreen(
    mainViewModel: MainViewModel,
    onBack: () -> Unit,
    onRequestScan: () -> Unit,
    modifier: Modifier = Modifier
) {
    val wavePreferences by mainViewModel.wavePreferences.collectAsStateWithLifecycle()
    val liquidGlass by mainViewModel.liquidGlass.collectAsStateWithLifecycle()
    val localTracks by mainViewModel.localTracks.collectAsStateWithLifecycle()
    val folders by mainViewModel.folders.collectAsStateWithLifecycle()
    val selectedFolders by mainViewModel.selectedFolders.collectAsStateWithLifecycle()
    val isScanning by mainViewModel.isScanning.collectAsStateWithLifecycle()
    val scanMessage by mainViewModel.scanMessage.collectAsStateWithLifecycle()

    var query by rememberSaveable { mutableStateOf("") }
    var expanded by rememberSaveable { mutableStateOf("") }

    val visible = SettingsKey.entries.filter { key ->
        query.isBlank() ||
            key.title.contains(query, ignoreCase = true) ||
            key.subtitle.contains(query, ignoreCase = true)
    }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 10.dp, bottom = 26.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                CircleButton(Icons.Rounded.ArrowBack, "Назад", onBack)
                Spacer(Modifier.width(12.dp))
                Text(
                    text = "Настройки",
                    style = MaterialTheme.typography.displayMedium,
                    color = LumenText
                )
            }
        }

        item {
            TextField(
                value = query,
                onValueChange = { query = it },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(58.dp),
                singleLine = true,
                shape = RoundedCornerShape(29.dp),
                placeholder = {
                    Text(
                        text = "Поиск по настройкам",
                        color = LumenMuted,
                        style = MaterialTheme.typography.titleMedium
                    )
                },
                leadingIcon = {
                    Icon(
                        Icons.Rounded.Search,
                        contentDescription = null,
                        tint = LumenMuted,
                        modifier = Modifier.size(23.dp)
                    )
                },
                colors = TextFieldDefaults.colors(
                    focusedContainerColor = LumenSurfaceHigh,
                    unfocusedContainerColor = LumenSurfaceHigh,
                    focusedIndicatorColor = Color.Transparent,
                    unfocusedIndicatorColor = Color.Transparent,
                    focusedTextColor = LumenText,
                    unfocusedTextColor = LumenText,
                    cursorColor = LumenCream
                )
            )
        }

        items(visible, key = { it.name }) { key ->
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(24.dp))
                    .background(LumenSurface)
                    .animateContentSize()
            ) {
                SettingsRow(
                    key = key,
                    expanded = expanded == key.name,
                    onClick = {
                        expanded = if (expanded == key.name) "" else key.name
                    }
                )
                AnimatedVisibility(
                    visible = expanded == key.name,
                    enter = expandVertically(tween(180)) + fadeIn(tween(160)),
                    exit = shrinkVertically(tween(160)) + fadeOut(tween(100))
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(start = 16.dp, end = 16.dp, bottom = 16.dp)
                    ) {
                        when (key) {
                            SettingsKey.MUSIC -> MusicSettings(
                                trackCount = localTracks.size,
                                folders = folders,
                                selectedFolders = selectedFolders,
                                isScanning = isScanning,
                                scanMessage = scanMessage,
                                onScan = onRequestScan,
                                onRemoveFolder = mainViewModel::setFolderSelected,
                                onClearScanMessage = mainViewModel::clearScanMessage
                            )
                            SettingsKey.APPEARANCE -> AppearanceSettings(
                                liquidGlass = liquidGlass,
                                onGlassChange = mainViewModel::setLiquidGlass
                            )
                            SettingsKey.WAVE -> WaveSettings(
                                mood = wavePreferences.mood,
                                familiarity = wavePreferences.familiarity,
                                onMood = mainViewModel::setWaveMood,
                                onFamiliarity = mainViewModel::setWaveFamiliarity
                            )
                            SettingsKey.LYRICS -> LyricsSettings()
                            SettingsKey.PRIVACY -> PrivacySettings()
                            SettingsKey.ABOUT -> AboutSettings()
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SettingsRow(
    key: SettingsKey,
    expanded: Boolean,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .bouncyClickable(pressedScale = 0.985f, onClick = onClick)
            .padding(12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(60.dp)
                .clip(CircleShape)
                .background(if (key.light) LumenCream else LumenSurfaceHigh),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = key.icon,
                contentDescription = null,
                tint = if (key.light) LumenInk else LumenCream,
                modifier = Modifier.size(28.dp)
            )
        }
        Spacer(Modifier.width(14.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = key.title,
                style = MaterialTheme.typography.titleLarge.copy(fontSize = 20.sp),
                color = LumenText,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = key.subtitle,
                style = MaterialTheme.typography.bodyMedium,
                color = LumenMuted,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
        Icon(
            imageVector = Icons.Rounded.ChevronRight,
            contentDescription = null,
            tint = LumenMuted,
            modifier = Modifier
                .size(22.dp)
                .graphicsLayer { rotationZ = if (expanded) 90f else 0f }
        )
    }
}

@Composable
private fun MusicSettings(
    trackCount: Int,
    folders: List<String>,
    selectedFolders: Set<String>,
    isScanning: Boolean,
    scanMessage: String?,
    onScan: () -> Unit,
    onRemoveFolder: (String, Boolean) -> Unit,
    onClearScanMessage: () -> Unit
) {
    Column {
        Text(
            text = "$trackCount треков · папок: ${folders.size}",
            style = MaterialTheme.typography.bodyMedium,
            color = LumenMuted
        )
        Spacer(Modifier.height(10.dp))
        SettingsPillButton(
            text = if (isScanning) "Сканирую музыку…" else "Сканировать музыку",
            icon = Icons.Rounded.Refresh,
            filled = true,
            enabled = !isScanning,
            onClick = onScan,
            modifier = Modifier.fillMaxWidth()
        )
        if (folders.isNotEmpty()) {
            Spacer(Modifier.height(8.dp))
            folders.forEach { folder ->
                Row(
                    modifier = Modifier.fillMaxWidth().padding(vertical = 3.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        Icons.Rounded.Folder,
                        contentDescription = null,
                        tint = LumenMuted,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = folder,
                        style = MaterialTheme.typography.bodyMedium,
                        color = LumenText,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    IconButton(
                        onClick = { onRemoveFolder(folder, false) },
                        modifier = Modifier.size(30.dp)
                    ) {
                        Icon(
                            Icons.Rounded.DeleteOutline,
                            contentDescription = "Убрать папку",
                            tint = LumenMuted,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }
        }
        if (scanMessage != null) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 8.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(LumenSurfaceHigh)
                    .padding(horizontal = 10.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = scanMessage,
                    style = MaterialTheme.typography.bodySmall,
                    color = LumenMuted,
                    modifier = Modifier.weight(1f)
                )
                Text(
                    text = "Ок",
                    style = MaterialTheme.typography.labelLarge,
                    color = LumenCream,
                    modifier = Modifier.clickable(onClick = onClearScanMessage).padding(4.dp)
                )
            }
        }
        if (isScanning) {
            Spacer(Modifier.height(8.dp))
            CircularProgressIndicator(
                modifier = Modifier.size(18.dp),
                strokeWidth = 2.dp,
                color = LumenCream
            )
        }
    }
}

@Composable
private fun AppearanceSettings(
    liquidGlass: Boolean,
    onGlassChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(LumenSurfaceHigh)
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = "Жидкое стекло",
                style = MaterialTheme.typography.titleMedium,
                color = LumenText
            )
            Text(
                text = "Полупрозрачные панели, блики и свечение",
                style = MaterialTheme.typography.bodySmall,
                color = LumenMuted
            )
        }
        Switch(
            checked = liquidGlass,
            onCheckedChange = onGlassChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = LumenInk,
                checkedTrackColor = LumenCream,
                uncheckedThumbColor = LumenMuted,
                uncheckedTrackColor = LumenSurface
            )
        )
    }
    Text(
        text = "Внешний вид: динамические пастельные цвета обложек, большие скругления и плавающий док в стиле Musicli.",
        style = MaterialTheme.typography.bodySmall,
        color = LumenSubtleColor(),
        modifier = Modifier.padding(top = 10.dp)
    )
}

@Composable
private fun WaveSettings(
    mood: WaveMood,
    familiarity: WaveFamiliarity,
    onMood: (WaveMood) -> Unit,
    onFamiliarity: (WaveFamiliarity) -> Unit
) {
    Text("Настроение", style = MaterialTheme.typography.labelLarge, color = LumenMuted)
    Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        WaveMood.entries.forEach {
            LumenChip(it.label, mood == it, onClick = { onMood(it) })
        }
    }
    Spacer(Modifier.height(12.dp))
    Text("Знакомство", style = MaterialTheme.typography.labelLarge, color = LumenMuted)
    Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        WaveFamiliarity.entries.forEach {
            LumenChip(it.label, familiarity == it, onClick = { onFamiliarity(it) })
        }
    }
    Text(
        text = "Волна собирается только из локальных треков: избранное, история, жанры и случайные находки.",
        style = MaterialTheme.typography.bodySmall,
        color = LumenMuted,
        modifier = Modifier.padding(top = 12.dp)
    )
}

@Composable
private fun LyricsSettings() {
    Text(
        text = "Lumen сразу идёт в интернет: синхронизированный LRC из LRCLIB или NetEase Cloud Music, затем Apple Music и lyrics.ovh. Локальный .lrc используется только как запасной вариант.",
        style = MaterialTheme.typography.bodyMedium,
        color = LumenMuted
    )
    Text(
        text = "Свой .lrc можно импортировать прямо из плеера.",
        style = MaterialTheme.typography.bodySmall,
        color = LumenMuted,
        modifier = Modifier.padding(top = 8.dp)
    )
}

@Composable
private fun PrivacySettings() {
    Text(
        text = "Вся музыка остаётся на устройстве. В сеть уходят только запросы за текстами. Избранное, история и плейлисты хранятся локально.",
        style = MaterialTheme.typography.bodyMedium,
        color = LumenMuted
    )
}

@Composable
private fun AboutSettings() {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(
            modifier = Modifier.size(50.dp).clip(CircleShape).background(LumenCream),
            contentAlignment = Alignment.Center
        ) {
            Text("L", color = LumenInk, fontWeight = FontWeight.ExtraBold, fontSize = 25.sp)
        }
        Spacer(Modifier.width(12.dp))
        Column {
            Text("Lumen", style = MaterialTheme.typography.titleLarge, color = LumenText)
            Text(
                "Версия ${BuildConfig.VERSION_NAME} · только локальная музыка",
                style = MaterialTheme.typography.bodySmall,
                color = LumenMuted
            )
        }
    }
    Text(
        text = "Kotlin, Compose, Media3. Сделано для себя. Вдохновлено Musicli.",
        style = MaterialTheme.typography.bodySmall,
        color = LumenMuted,
        modifier = Modifier.padding(top = 10.dp)
    )
}

@Composable
private fun SettingsPillButton(
    text: String,
    icon: ImageVector,
    filled: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true
) {
    Row(
        modifier = modifier
            .height(44.dp)
            .clip(RoundedCornerShape(22.dp))
            .background(if (filled) LumenCream else LumenSurfaceHigh)
            .bouncyClickable(enabled = enabled, pressedScale = 0.96f, onClick = onClick)
            .padding(horizontal = 12.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            icon,
            contentDescription = null,
            tint = if (filled) LumenInk else LumenCream,
            modifier = Modifier.size(17.dp)
        )
        Spacer(Modifier.width(6.dp))
        Text(
            text = text,
            style = MaterialTheme.typography.labelLarge,
            color = if (filled) LumenInk else LumenCream,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun CircleButton(icon: ImageVector, description: String, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .size(48.dp)
            .clip(CircleShape)
            .background(LumenSurfaceHigh)
            .bouncyClickable(pressedScale = 0.9f, onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(icon, contentDescription = description, tint = LumenCream, modifier = Modifier.size(24.dp))
    }
}

@Composable
private fun LumenSubtleColor(): Color = LumenMuted.copy(alpha = 0.72f)
