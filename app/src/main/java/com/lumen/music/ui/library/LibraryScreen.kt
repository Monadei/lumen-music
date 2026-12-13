@file:OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)

package com.lumen.music.ui.library

import android.widget.Toast
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.LibraryMusic
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Shuffle
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.lumen.music.domain.model.PlaylistSummary
import com.lumen.music.domain.model.Track
import com.lumen.music.ui.MainViewModel
import com.lumen.music.ui.components.CoverArt
import com.lumen.music.ui.components.EmptyState
import com.lumen.music.ui.components.PlaylistPickerDialog
import com.lumen.music.ui.components.ProfileAvatar
import com.lumen.music.ui.components.TrackRow
import com.lumen.music.ui.components.bouncyClickable
import com.lumen.music.ui.theme.LumenAqua
import com.lumen.music.ui.theme.LumenCoral
import com.lumen.music.ui.theme.LumenCream
import com.lumen.music.ui.theme.LumenInk
import com.lumen.music.ui.theme.LumenLine
import com.lumen.music.ui.theme.LumenMuted
import com.lumen.music.ui.theme.LumenSurface
import com.lumen.music.ui.theme.LumenSubtle
import com.lumen.music.ui.theme.LumenSurfaceHigh
import com.lumen.music.ui.theme.LumenText
import kotlin.math.absoluteValue

private enum class LibraryTab(val label: String) {
    TRACKS("Треки"),
    FAVORITES("Любимое"),
    PLAYLISTS("Плейлисты"),
    HISTORY("История")
}

@Composable
fun LibraryScreen(
    viewModel: MainViewModel,
    onOpenPlaylist: (Long) -> Unit,
    onOpenSearch: () -> Unit,
    onRequestScan: () -> Unit
) {
    val localTracks by viewModel.localTracks.collectAsStateWithLifecycle()
    val favoriteTracks by viewModel.favoriteTracks.collectAsStateWithLifecycle()
    val favoriteKeys by viewModel.favoriteKeys.collectAsStateWithLifecycle()
    val historyTracks by viewModel.historyTracks.collectAsStateWithLifecycle()
    val playlists by viewModel.playlists.collectAsStateWithLifecycle()
    val folders by viewModel.folders.collectAsStateWithLifecycle()
    val selectedFolders by viewModel.selectedFolders.collectAsStateWithLifecycle()
    val isScanning by viewModel.isScanning.collectAsStateWithLifecycle()
    val scanMessage by viewModel.scanMessage.collectAsStateWithLifecycle()
    val playback by viewModel.playback.collectAsStateWithLifecycle()

    val context = LocalContext.current
    var selectedTab by rememberSaveable { mutableIntStateOf(0) }
    var showFolders by rememberSaveable { mutableStateOf(false) }
    var showCreatePlaylist by rememberSaveable { mutableStateOf(false) }
    var playlistToDelete by remember { mutableStateOf<PlaylistSummary?>(null) }
    var pickerTrack by remember { mutableStateOf<Track?>(null) }
    var newPlaylistName by rememberSaveable { mutableStateOf("") }
    val listState = rememberLazyListState()

    LaunchedEffect(selectedTab) {
        if (listState.firstVisibleItemIndex > 2) {
            listState.animateScrollToItem(0)
        }
    }

    fun playAll(tracks: List<Track>) {
        if (tracks.isEmpty()) return
        viewModel.playTracks(tracks)
    }

    LazyColumn(
        state = listState,
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 20.dp, end = 20.dp, bottom = 30.dp)
    ) {
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(28.dp))
                            .background(LumenCream)
                            .padding(horizontal = 20.dp, vertical = 10.dp)
                    ) {
                        Text(
                            text = when (LibraryTab.entries[selectedTab]) {
                                LibraryTab.TRACKS -> "Песни"
                                LibraryTab.PLAYLISTS -> "Плейлисты"
                                LibraryTab.FAVORITES -> "Любимое"
                                LibraryTab.HISTORY -> "История"
                            },
                            style = MaterialTheme.typography.headlineMedium,
                            color = LumenInk,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    Spacer(Modifier.weight(1f))
                    LibraryCircleAction(Icons.Rounded.Search, "Поиск", onOpenSearch)
                    Spacer(Modifier.width(7.dp))
                    LibraryCircleAction(Icons.Rounded.Refresh, "Сканировать", onRequestScan)
                    Spacer(Modifier.width(7.dp))
                    LibraryCircleAction(Icons.Rounded.Add, "Создать плейлист") {
                        newPlaylistName = ""
                        showCreatePlaylist = true
                    }
                }
                Text(
                    text = "${localTracks.size} треков · ${playlists.size} плейлистов",
                    style = MaterialTheme.typography.bodyMedium,
                    color = LumenMuted,
                    modifier = Modifier.padding(top = 8.dp, bottom = 2.dp)
                )
                Row(
                    modifier = Modifier.fillMaxWidth().padding(top = 8.dp, bottom = 4.dp),
                    horizontalArrangement = Arrangement.Center
                ) {
                    LibraryTab.entries.forEachIndexed { index, _ ->
                        Box(
                            modifier = Modifier
                                .padding(horizontal = 3.dp)
                                .size(if (selectedTab == index) 18.dp else 7.dp)
                                .clip(CircleShape)
                                .background(if (selectedTab == index) LumenCream else LumenLine)
                        )
                    }
                }
            }
        }

        item {
            LikedSongsCard(
                count = favoriteTracks.size,
                onClick = { playAll(favoriteTracks) }
            )
        }

        if (scanMessage != null) {
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 10.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(LumenSurface)
                        .padding(horizontal = 13.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = scanMessage.orEmpty(),
                        style = MaterialTheme.typography.bodyMedium,
                        color = LumenMuted,
                        modifier = Modifier.weight(1f)
                    )
                    TextButton(onClick = viewModel::clearScanMessage) {
                        Text("Ок", color = LumenAqua)
                    }
                }
            }
        }

        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 16.dp)
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                LibraryTab.entries.forEachIndexed { index, tab ->
                    val count = when (tab) {
                        LibraryTab.TRACKS -> localTracks.size
                        LibraryTab.FAVORITES -> favoriteTracks.size
                        LibraryTab.PLAYLISTS -> playlists.size
                        LibraryTab.HISTORY -> historyTracks.size
                    }
                    TabPill(
                        label = tab.label,
                        count = count,
                        selected = selectedTab == index,
                        onClick = { selectedTab = index }
                    )
                }
                IconButton(
                    onClick = onRequestScan,
                    enabled = !isScanning,
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .background(Color(0xFF232323))
                ) {
                    if (isScanning) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(17.dp),
                            strokeWidth = 2.dp,
                            color = LumenAqua
                        )
                    } else {
                        Icon(
                            Icons.Rounded.Refresh,
                            contentDescription = "Сканировать музыку",
                            tint = LumenMuted,
                            modifier = Modifier.size(19.dp)
                        )
                    }
                }
                IconButton(
                    onClick = { showFolders = true },
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .background(Color(0xFF232323))
                ) {
                    Icon(
                        Icons.Rounded.Folder,
                        contentDescription = "Папки",
                        tint = if (selectedFolders.isEmpty()) LumenMuted else LumenAqua,
                        modifier = Modifier.size(19.dp)
                    )
                }
            }
        }

        when (LibraryTab.entries[selectedTab]) {
            LibraryTab.TRACKS -> {
                item {
                    ListHeader(
                        title = if (localTracks.isEmpty()) "Треки" else "На устройстве",
                        subtitle = when {
                            selectedFolders.isNotEmpty() ->
                                "Выбрано папок: ${selectedFolders.size}"
                            localTracks.isNotEmpty() -> "Все папки"
                            else -> "После сканирования музыка появится здесь"
                        },
                        onPlayAll = if (localTracks.isEmpty()) null else {
                            { playAll(localTracks) }
                        }
                    )
                }
                if (localTracks.isEmpty()) {
                    item {
                        EmptyState(
                            title = "Пока нет локальной музыки",
                            subtitle = "Lumen читает аудио через MediaStore. Дайте доступ к файлам " +
                                "и запустите сканирование — теги и обложки подтянутся автоматически.",
                            modifier = Modifier.padding(top = 12.dp),
                            icon = {
                                Icon(
                                    Icons.Rounded.LibraryMusic,
                                    contentDescription = null,
                                    tint = LumenAqua,
                                    modifier = Modifier.size(34.dp)
                                )
                            },
                            action = {
                                TextButton(onClick = onRequestScan, enabled = !isScanning) {
                                    Text(
                                        if (isScanning) "Сканирую…" else "Сканировать музыку",
                                        color = LumenAqua
                                    )
                                }
                            }
                        )
                    }
                } else {
                    items(localTracks, key = { "local-${it.key}" }) { track ->
                        TrackRow(
                            track = track,
                            isFavorite = track.key in favoriteKeys,
                            onPlay = {
                                val index = localTracks.indexOfFirst { it.key == track.key }
                                    .coerceAtLeast(0)
                                viewModel.playTracks(localTracks, index)
                            },
                            onFavorite = { viewModel.toggleFavorite(track) },
                            modifier = Modifier.animateItem(),
                            isCurrent = playback.currentTrack?.key == track.key,
                            isPlaying = playback.isPlaying,
                            trailing = {
                                IconButton(onClick = { pickerTrack = track }) {
                                    Icon(
                                        Icons.Rounded.MoreVert,
                                        contentDescription = "В плейлист",
                                        tint = LumenMuted
                                    )
                                }
                            }
                        )
                    }
                }
            }
            LibraryTab.FAVORITES -> {
                item {
                    ListHeader(
                        title = "Любимое",
                        subtitle = "Треки, к которым хочется вернуться",
                        onPlayAll = if (favoriteTracks.isEmpty()) null else {
                            { playAll(favoriteTracks) }
                        }
                    )
                }
                if (favoriteTracks.isEmpty()) {
                    item {
                        EmptyState(
                            title = "Сердечек пока нет",
                            subtitle = "Нажмите на сердечко рядом с треком — он появится здесь.",
                            modifier = Modifier.padding(top = 12.dp)
                        )
                    }
                } else {
                    items(favoriteTracks, key = { "fav-${it.key}" }) { track ->
                        TrackRow(
                            track = track,
                            isFavorite = true,
                            showFavorite = true,
                            onPlay = {
                                val index = favoriteTracks.indexOfFirst { it.key == track.key }
                                    .coerceAtLeast(0)
                                viewModel.playTracks(favoriteTracks, index)
                            },
                            onFavorite = { viewModel.toggleFavorite(track) },
                            modifier = Modifier.animateItem(),
                            isCurrent = playback.currentTrack?.key == track.key,
                            isPlaying = playback.isPlaying,
                            trailing = {
                                IconButton(onClick = { pickerTrack = track }) {
                                    Icon(
                                        Icons.Rounded.MoreVert,
                                        contentDescription = "В плейлист",
                                        tint = LumenMuted
                                    )
                                }
                            }
                        )
                    }
                }
            }
            LibraryTab.PLAYLISTS -> {
                item {
                    ListHeader(
                        title = "Плейлисты",
                        subtitle = "Собственные подборки",
                        actionLabel = "Создать",
                        onAction = {
                            newPlaylistName = ""
                            showCreatePlaylist = true
                        }
                    )
                }
                if (playlists.isEmpty()) {
                    item {
                        EmptyState(
                            title = "Создайте первый плейлист",
                            subtitle = "Соберите любимые треки в одну подборку.",
                            modifier = Modifier.padding(top = 12.dp),
                            action = {
                                TextButton(onClick = {
                                    newPlaylistName = ""
                                    showCreatePlaylist = true
                                }) {
                                    Text("Новый плейлист", color = LumenAqua)
                                }
                            }
                        )
                    }
                } else {
                    items(playlists, key = { "playlist-${it.id}" }) { playlist ->
                        PlaylistCard(
                            playlist = playlist,
                            onOpen = { onOpenPlaylist(playlist.id) },
                            onDelete = { playlistToDelete = playlist }
                        )
                    }
                }
            }
            LibraryTab.HISTORY -> {
                item {
                    ListHeader(
                        title = "История",
                        subtitle = "Последние прослушивания",
                        onPlayAll = if (historyTracks.isEmpty()) null else {
                            { playAll(historyTracks) }
                        }
                    )
                }
                if (historyTracks.isEmpty()) {
                    item {
                        EmptyState(
                            title = "История пуста",
                            subtitle = "Включите музыку — Lumen запомнит, что вы слушали.",
                            modifier = Modifier.padding(top = 12.dp)
                        )
                    }
                } else {
                    items(historyTracks, key = { "history-${it.key}" }) { track ->
                        TrackRow(
                            track = track,
                            isFavorite = track.key in favoriteKeys,
                            onPlay = {
                                val index = historyTracks.indexOfFirst { it.key == track.key }
                                    .coerceAtLeast(0)
                                viewModel.playTracks(historyTracks, index)
                            },
                            onFavorite = { viewModel.toggleFavorite(track) },
                            modifier = Modifier.animateItem(),
                            isCurrent = playback.currentTrack?.key == track.key,
                            isPlaying = playback.isPlaying,
                            trailing = {
                                IconButton(onClick = { pickerTrack = track }) {
                                    Icon(
                                        Icons.Rounded.MoreVert,
                                        contentDescription = "В плейлист",
                                        tint = LumenMuted
                                    )
                                }
                            }
                        )
                    }
                }
            }
        }
    }

    if (showFolders) {
        ModalBottomSheet(
            onDismissRequest = { showFolders = false },
            containerColor = LumenSurface
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp)
                    .navigationBarsPadding()
            ) {
                Text(
                    text = "Папки библиотеки",
                    style = MaterialTheme.typography.headlineMedium,
                    color = LumenText
                )
                Text(
                    text = "Отметьте папки, которые должны попадать в Lumen. " +
                        "Если ничего не выбрано, показывается вся найденная музыка.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = LumenMuted,
                    modifier = Modifier.padding(top = 5.dp, bottom = 12.dp)
                )
                if (folders.isEmpty()) {
                    Text(
                        text = "Сначала просканируйте музыку — папки появятся автоматически.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = LumenMuted,
                        modifier = Modifier.padding(vertical = 12.dp)
                    )
                } else {
                    LazyColumn(modifier = Modifier.heightIn(max = 380.dp)) {
                        items(folders, key = { "folder-$it" }) { folder ->
                            val selected = folder in selectedFolders
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .clickable {
                                        viewModel.setFolderSelected(folder, !selected)
                                    }
                                    .padding(vertical = 4.dp, horizontal = 2.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Checkbox(
                                    checked = selected,
                                    onCheckedChange = {
                                        viewModel.setFolderSelected(folder, it)
                                    },
                                    colors = CheckboxDefaults.colors(
                                        checkedColor = LumenAqua,
                                        checkmarkColor = LumenInk,
                                        uncheckedColor = LumenMuted
                                    )
                                )
                                Text(
                                    text = folder,
                                    style = MaterialTheme.typography.bodyLarge,
                                    color = LumenText,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }
                    }
                }
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 8.dp, bottom = 16.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (selectedFolders.isNotEmpty()) {
                        TextButton(onClick = viewModel::clearFolders) {
                            Text("Показывать все", color = LumenAqua)
                        }
                    }
                    Spacer(Modifier.weight(1f))
                    TextButton(onClick = { showFolders = false }) {
                        Text("Готово")
                    }
                }
            }
        }
    }

    if (showCreatePlaylist) {
        AlertDialog(
            onDismissRequest = { showCreatePlaylist = false },
            title = { Text("Новый плейлист") },
            text = {
                Column {
                    Text(
                        "Название можно изменить позже в базе приложения, " +
                            "а треки добавить из библиотеки.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = LumenMuted,
                        modifier = Modifier.padding(bottom = 12.dp)
                    )
                    OutlinedTextField(
                        value = newPlaylistName,
                        onValueChange = { newPlaylistName = it },
                        singleLine = true,
                        label = { Text("Название") },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        viewModel.createPlaylist(newPlaylistName)
                        showCreatePlaylist = false
                    },
                    enabled = newPlaylistName.isNotBlank()
                ) {
                    Text("Создать")
                }
            },
            dismissButton = {
                TextButton(onClick = { showCreatePlaylist = false }) {
                    Text("Отмена")
                }
            }
        )
    }

    playlistToDelete?.let { playlist ->
        AlertDialog(
            onDismissRequest = { playlistToDelete = null },
            title = { Text("Удалить плейлист?") },
            text = {
                Text(
                    "«${playlist.name}» будет удалён. Сами треки останутся в библиотеке.",
                    style = MaterialTheme.typography.bodyMedium
                )
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        viewModel.deletePlaylist(playlist.id)
                        playlistToDelete = null
                    }
                ) {
                    Text("Удалить", color = LumenCoral)
                }
            },
            dismissButton = {
                TextButton(onClick = { playlistToDelete = null }) {
                    Text("Отмена")
                }
            }
        )
    }

    pickerTrack?.let { track ->
        PlaylistPickerDialog(
            track = track,
            playlists = playlists,
            onDismiss = { pickerTrack = null },
            onPick = { playlistId ->
                viewModel.addToPlaylist(playlistId, track)
                pickerTrack = null
                Toast.makeText(context, "Добавлено в плейлист", Toast.LENGTH_SHORT).show()
            }
        )
    }
}

@Composable
private fun TabPill(
    label: String,
    count: Int,
    selected: Boolean,
    onClick: () -> Unit
) {
    val background by animateColorAsState(
        targetValue = if (selected) LumenCream else LumenSurfaceHigh,
        animationSpec = tween(durationMillis = 200),
        label = "tab-bg"
    )
    val textColor by animateColorAsState(
        targetValue = if (selected) LumenInk else LumenCream,
        animationSpec = tween(durationMillis = 200),
        label = "tab-text"
    )
    val countColor by animateColorAsState(
        targetValue = if (selected) LumenInk.copy(alpha = 0.66f) else LumenMuted,
        animationSpec = tween(durationMillis = 200),
        label = "tab-count"
    )
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(999.dp))
            .background(background)
            .bouncyClickable(pressedScale = 0.94f, onClick = onClick)
            .padding(horizontal = 15.dp, vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelLarge,
            color = textColor
        )
        Spacer(Modifier.width(6.dp))
        Text(
            text = count.toString(),
            style = MaterialTheme.typography.labelMedium,
            color = countColor
        )
    }
}

@Composable
private fun ListHeader(
    title: String,
    subtitle: String,
    onPlayAll: (() -> Unit)? = null,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 18.dp, bottom = 8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                modifier = Modifier
                    .height(50.dp)
                    .clip(RoundedCornerShape(25.dp))
                    .background(if (onPlayAll != null) LumenCream else LumenSurfaceHigh)
                    .then(
                        if (onPlayAll != null) {
                            Modifier.bouncyClickable(pressedScale = 0.96f, onClick = onPlayAll)
                        } else Modifier
                    )
                    .padding(horizontal = 18.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    Icons.Rounded.Shuffle,
                    contentDescription = null,
                    tint = if (onPlayAll != null) LumenInk else LumenMuted,
                    modifier = Modifier.size(22.dp)
                )
                Spacer(Modifier.width(8.dp))
                Text(
                    text = "Перемешать",
                    style = MaterialTheme.typography.titleMedium,
                    color = if (onPlayAll != null) LumenInk else LumenMuted,
                    fontWeight = FontWeight.Bold
                )
            }
            Spacer(Modifier.weight(1f))
            if (actionLabel != null && onAction != null) {
                Row(
                    modifier = Modifier
                        .height(44.dp)
                        .clip(RoundedCornerShape(22.dp))
                        .background(LumenSurfaceHigh)
                        .bouncyClickable(pressedScale = 0.94f, onClick = onAction)
                        .padding(horizontal = 14.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(Icons.Rounded.Add, contentDescription = null, tint = LumenCream, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(4.dp))
                    Text(actionLabel, color = LumenCream, style = MaterialTheme.typography.labelLarge)
                }
            }
        }
        Text(
            text = subtitle,
            style = MaterialTheme.typography.bodyMedium,
            color = LumenMuted,
            modifier = Modifier.padding(top = 7.dp, start = 6.dp)
        )
        Text(
            text = title,
            style = MaterialTheme.typography.labelSmall,
            color = LumenSubtle,
            modifier = Modifier.padding(top = 1.dp, start = 6.dp)
        )
    }
}

@Composable
private fun LikedSongsCard(
    count: Int,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 14.dp)
            .clip(RoundedCornerShape(26.dp))
            .background(
                Brush.linearGradient(
                    listOf(Color(0xFF5A3E55), Color(0xFF342632))
                )
            )
            .bouncyClickable(pressedScale = 0.97f, onClick = onClick)
            .padding(8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(58.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(Color.White.copy(alpha = 0.14f)),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = Icons.Rounded.Favorite,
                contentDescription = null,
                tint = Color.White,
                modifier = Modifier.size(26.dp)
            )
        }
        Spacer(Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = "Любимые треки",
                style = MaterialTheme.typography.titleMedium,
                color = Color.White,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = "$count треков",
                style = MaterialTheme.typography.bodyMedium,
                color = Color.White.copy(alpha = 0.72f)
            )
        }
        Icon(
            imageVector = Icons.Rounded.PlayArrow,
            contentDescription = null,
            tint = Color.White,
            modifier = Modifier.size(26.dp)
        )
        Spacer(Modifier.width(8.dp))
    }
}

@Composable
private fun PlaylistCard(
    playlist: PlaylistSummary,
    onOpen: () -> Unit,
    onDelete: () -> Unit
) {
    val seed = playlist.name.hashCode().absoluteValue
    val startColor = listOf(
        Color(0xFF503750),
        Color(0xFF1E3264),
        Color(0xFF148A08),
        Color(0xFF8D67AB),
        Color(0xFFB06239),
        Color(0xFF2D46B9)
    )[seed % 6]
    val endColor = listOf(
        Color(0xFF8D67AB),
        Color(0xFF539DF5),
        Color(0xFF1ED760),
        Color(0xFFB49BC8),
        Color(0xFFE9A26B),
        Color(0xFF6A5ACD)
    )[seed % 6]
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(22.dp))
            .background(LumenSurface)
            .bouncyClickable(pressedScale = 0.985f, onClick = onOpen)
            .padding(8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(58.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(
                    Brush.linearGradient(
                        listOf(startColor, endColor)
                    )
                ),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = Icons.Rounded.LibraryMusic,
                contentDescription = null,
                tint = Color.White.copy(alpha = 0.8f),
                modifier = Modifier.size(26.dp)
            )
        }
        Spacer(Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = playlist.name,
                style = MaterialTheme.typography.titleMedium,
                color = LumenText,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = "Плейлист · ${playlist.trackCount} треков",
                style = MaterialTheme.typography.bodyMedium,
                color = LumenMuted
            )
        }
        Box(
            modifier = Modifier.size(38.dp).clip(CircleShape).background(LumenSurfaceHigh),
            contentAlignment = Alignment.Center
        ) {
            IconButton(onClick = onDelete, modifier = Modifier.size(38.dp)) {
            Icon(
                Icons.Rounded.Delete,
                contentDescription = "Удалить плейлист",
                tint = LumenMuted
            )
        }
        }
    }
}


@Composable
private fun LibraryCircleAction(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    description: String,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .size(44.dp)
            .clip(CircleShape)
            .background(LumenSurfaceHigh)
            .bouncyClickable(pressedScale = 0.9f, onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(icon, contentDescription = description, tint = LumenCream, modifier = Modifier.size(22.dp))
    }
}
