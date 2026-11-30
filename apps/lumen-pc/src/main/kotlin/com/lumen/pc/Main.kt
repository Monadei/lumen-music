package com.lumen.pc

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.hoverable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Album
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.LibraryMusic
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.PlaylistAdd
import androidx.compose.material.icons.rounded.PlaylistPlay
import androidx.compose.material.icons.rounded.QueueMusic
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.SkipNext
import androidx.compose.material.icons.rounded.SkipPrevious
import androidx.compose.material.icons.rounded.TextSnippet
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.painter.BitmapPainter
import androidx.compose.ui.graphics.toComposeImageBitmap
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Window
import androidx.compose.ui.window.WindowScope
import androidx.compose.ui.window.application
import androidx.compose.ui.window.rememberWindowState
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.jetbrains.skia.Image as SkiaImage
import java.awt.Dimension
import java.awt.FileDialog
import java.awt.Frame
import java.awt.event.WindowEvent
import javax.swing.JFrame
import java.io.File
import javax.swing.JFileChooser
import kotlin.math.roundToInt

private val Ink = Color(0xFF050505)
private val Panel = Color(0xFF0E0E0E)
private val PanelHigh = Color(0xFF171717)
private val Paper = Color(0xFFF4F1EA)
private val Muted = Color(0xFF8C8C8C)
private val Line = Color(0xFF232323)

private enum class Mode { SONGS, ALBUMS, ARTISTS, FAVORITES, LIBRARY }

private data class LibraryRow(
    val track: Track,
    val title: String,
    val subtitle: String,
    val durationMs: Long,
    val queue: List<Track>,
)

private val LumenColors = darkColorScheme(
    primary = Paper,
    onPrimary = Ink,
    background = Ink,
    onBackground = Paper,
    surface = Panel,
    onSurface = Paper,
    surfaceVariant = PanelHigh,
    onSurfaceVariant = Muted,
    outline = Line,
)

fun main() = application {
    val windowState = rememberWindowState(width = 1280.dp, height = 840.dp)
    val windowIcon = remember {
        val bytes = object {}.javaClass.getResourceAsStream("/icon.png")?.readBytes()
        bytes?.let { BitmapPainter(SkiaImage.makeFromEncoded(it).toComposeImageBitmap()) }
    }
    Window(
        onCloseRequest = {
            NativeAudio.shutdown()
            exitApplication()
        },
        title = "Lumen 1.7.0",
        state = windowState,
        icon = windowIcon,
        undecorated = true,
    ) {
        window.minimumSize = Dimension(980, 680)
        window.background = java.awt.Color(5, 5, 5)
        MaterialTheme(colorScheme = LumenColors) {
            Column(Modifier.fillMaxSize().background(Ink)) {
                TitleBar(window)
                Box(Modifier.weight(1f).fillMaxWidth()) {
                    App()
                }
            }
        }
    }
}

@Composable
private fun App() {
    val scope = rememberCoroutineScope()
    val tracks = remember { mutableStateListOf<Track>() }
    val favorites = remember { mutableStateListOf<String>() }
    val playlists = remember { mutableStateListOf<Playlist>() }
    var mode by remember { mutableStateOf(Mode.SONGS) }
    var query by remember { mutableStateOf("") }
    var settingsOpen by remember { mutableStateOf(false) }
    var current by remember { mutableStateOf<Track?>(null) }
    var queue by remember { mutableStateOf<List<Track>>(emptyList()) }
    var playing by remember { mutableStateOf(false) }
    var position by remember { mutableStateOf(0.0) }
    var duration by remember { mutableStateOf(0.0) }
    var showPlayer by remember { mutableStateOf(false) }
    var importing by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var editingTrack by remember { mutableStateOf<Track?>(null) }
    var playlistTarget by remember { mutableStateOf<Track?>(null) }
    var playlistsOpen by remember { mutableStateOf(false) }
    var liquidGlass by remember { mutableStateOf(LibraryStore.loadGlass()) }
    var reduceBlur by remember { mutableStateOf(LibraryStore.loadBool("reduceBlur", false)) }
    var meshGradient by remember { mutableStateOf(LibraryStore.loadBool("meshGradient", true)) }
    var syncedLyrics by remember { mutableStateOf(LibraryStore.loadBool("syncedLyrics", true)) }
    var lyricsBlur by remember { mutableStateOf(LibraryStore.loadBool("lyricsBlur", true)) }
    var sleepMinutes by remember { mutableStateOf(0) }

    DisposableEffect(Unit) {
        NativeAudio.init()
        if (!NativeAudio.available) error = NativeAudio.lastError() ?: "Аудиодвижок не загрузился"
        onDispose { NativeAudio.shutdown() }
    }

    LaunchedEffect(Unit) {
        val loaded = withContext(Dispatchers.IO) { LibraryStore.load() }
        tracks.addAll(loaded)
        favorites.addAll(LibraryStore.loadFavorites())
        playlists.addAll(LibraryStore.loadPlaylists())
    }

    LaunchedEffect(Unit) {
        while (true) {
            if (playing && NativeAudio.available) {
                position = NativeAudio.position()
                val nativeDuration = NativeAudio.duration()
                if (nativeDuration > 0) duration = nativeDuration
                if (NativeAudio.state() == 0 && position > 1.0) {
                    playNext(queue, current, tracks)?.let { next ->
                        current = next
                        position = 0.0
                        duration = next.durationSeconds
                        NativeAudio.playFile(next.path)
                    }
                }
            }
            delay(250)
        }
    }

    fun playTrack(track: Track, newQueue: List<Track>) {
        queue = newQueue
        current = track
        position = 0.0
        duration = track.durationSeconds
        val ok = NativeAudio.playFile(track.path)
        if (!ok) {
            error = NativeAudio.lastError() ?: "Не удалось воспроизвести файл"
            playing = false
        } else {
            playing = true
            showPlayer = true
        }
    }

    fun togglePlay() {
        val track = current ?: return
        if (!NativeAudio.available) return
        if (playing) {
            NativeAudio.pause()
            playing = false
        } else {
            if (NativeAudio.state() == 2) NativeAudio.resume() else NativeAudio.playFile(track.path)
            playing = true
        }
    }

    fun importFiles(files: List<File>) {
        if (files.isEmpty()) return
        importing = true
        scope.launch {
            val known = tracks.map { it.path }.toSet()
            val added = withContext(Dispatchers.IO) {
                files.filter { it.isFile && it.extension.lowercase() in LibraryStore.AUDIO_EXTENSIONS }
                    .filterNot { it.absolutePath in known }
                    .mapNotNull { LibraryStore.readMetadata(it) }
            }
            tracks.addAll(added)
            LibraryStore.save(tracks)
            importing = false
            if (added.isEmpty()) error = "Новые аудиофайлы не найдены"
        }
    }

    fun importFolder(folder: File) {
        importing = true
        scope.launch {
            val known = tracks.map { it.path }.toSet()
            val added = withContext(Dispatchers.IO) {
                LibraryStore.scanFolder(folder).filterNot { it.path in known }
            }
            tracks.addAll(added)
            LibraryStore.save(tracks)
            importing = false
            if (added.isEmpty()) error = "В папке не найдено новых треков"
        }
    }

    LaunchedEffect(sleepMinutes) {
        if (sleepMinutes > 0) {
            delay(sleepMinutes * 60_000L)
            if (playing) {
                NativeAudio.pause()
                playing = false
            }
            sleepMinutes = 0
        }
    }

    val visibleTracks = tracks.filter {
        query.isBlank() ||
            it.title.contains(query, true) ||
            it.artist.contains(query, true) ||
            it.album.contains(query, true)
    }
    val rows = buildRows(mode, visibleTracks, favorites.toSet())

    Box(Modifier.fillMaxSize().background(Ink)) {
        if (liquidGlass && meshGradient) {
            AmbientBackdrop(current)
        }
        if (liquidGlass) {
            val bytes = current?.artBytes
            if (bytes != null) {
                val backdrop = remember(current!!.path) {
                    runCatching { SkiaImage.makeFromEncoded(bytes).toComposeImageBitmap() }.getOrNull()
                }
                if (backdrop != null) {
                    Image(
                        backdrop,
                        contentDescription = null,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize().blur(if (reduceBlur) 18.dp else 70.dp).alpha(if (reduceBlur) 0.18f else 0.35f),
                    )
                }
            }
        }
    if (liquidGlass) {
        Box(
            Modifier.fillMaxSize().background(
                Brush.verticalGradient(
                    listOf(Color(0x22000000), Color(0x99050505))
                )
            )
        )
    }
    Column(Modifier.fillMaxSize()) {
        Row(Modifier.weight(1f).fillMaxWidth()) {
            Sidebar(
                mode = mode,
                trackCount = tracks.size,
                onMode = { mode = it },
                onPlaylists = { playlistsOpen = true },
                onImport = { chooseFiles()?.let(::importFiles) },
                onFolder = { chooseFolder()?.let(::importFolder) },
                onSettings = { settingsOpen = true },
                glass = liquidGlass,
            )
            Column(Modifier.weight(1f).fillMaxHeight()) {
                ContentHeader(
                    mode = mode,
                    trackCount = rows.size,
                    query = query,
                    onQuery = { query = it },
                    onImport = { chooseFiles()?.let(::importFiles) },
                )
                Box(Modifier.weight(1f).fillMaxWidth()) {
                    if (rows.isEmpty()) {
                        EmptyState(
                            hasTracks = tracks.isNotEmpty(),
                            onImport = { chooseFiles()?.let(::importFiles) },
                            modifier = Modifier.fillMaxSize(),
                        )
                    } else {
                        LazyColumn(
                            modifier = Modifier.fillMaxSize(),
                            contentPadding = androidx.compose.foundation.layout.PaddingValues(
                                start = 18.dp, end = 18.dp, top = 4.dp, bottom = 20.dp
                            ),
                        ) {
                            items(rows, key = { it.track.path + it.title }) { row ->
                                TrackRow(
                                    row = row,
                                    favorite = favorites.contains(row.track.path),
                                    onFavorite = {
                                        if (favorites.contains(row.track.path)) favorites.remove(row.track.path)
                                        else favorites.add(row.track.path)
                                        LibraryStore.saveFavorites(favorites.toSet())
                                    },
                                    onEdit = { editingTrack = row.track },
                                    onPlaylist = { playlistTarget = row.track },
                                ) { playTrack(row.track, row.queue) }
                            }
                        }
                    }
                    if (importing) {
                        Text(
                            "Читаю метаданные…",
                            color = Muted,
                            fontSize = 12.sp,
                            modifier = Modifier.align(Alignment.TopEnd).padding(24.dp),
                        )
                    }
                }
            }
        }

        if (current != null && !showPlayer) {
            NowPlayingBar(
                track = current!!,
                playing = playing,
                position = position,
                duration = duration,
                favorite = favorites.contains(current!!.path),
                onToggle = ::togglePlay,
                onOpen = { showPlayer = true },
                onPrev = { previous(queue, current)?.let { playTrack(it, queue) } },
                onNext = { playNext(queue, current, tracks)?.let { playTrack(it, queue) } },
                onFavorite = {
                    val path = current!!.path
                    if (favorites.contains(path)) favorites.remove(path) else favorites.add(path)
                    LibraryStore.saveFavorites(favorites.toSet())
                },
                glass = liquidGlass,
            )
        }
    }

    }
    if (showPlayer && current != null) {
        FullPlayer(
            track = current!!,
            playing = playing,
            position = position,
            duration = duration,
            onClose = { showPlayer = false },
            onToggle = ::togglePlay,
            onPrev = { previous(queue, current)?.let { playTrack(it, queue) } },
            onNext = { playNext(queue, current, tracks)?.let { playTrack(it, queue) } },
            onSeek = { seconds ->
                NativeAudio.seek(seconds)
                position = seconds
            },
            favorite = favorites.contains(current!!.path),
            onFavorite = {
                val path = current!!.path
                if (favorites.contains(path)) favorites.remove(path) else favorites.add(path)
                LibraryStore.saveFavorites(favorites.toSet())
            },
            onEdit = { editingTrack = current },
            onPlaylist = { playlistTarget = current },
            syncedLyrics = syncedLyrics,
            lyricsBlur = lyricsBlur,
        )
    }

    playlistTarget?.let { track ->
        AddToPlaylistDialog(
            track = track,
            playlists = playlists,
            onDismiss = { playlistTarget = null },
            onAdd = { playlist ->
                if (playlist.paths.none { it == track.path }) playlist.paths.add(track.path)
                LibraryStore.savePlaylists(playlists)
                playlistTarget = null
            },
            onCreate = { name ->
                val playlist = Playlist(name = name)
                playlist.paths.add(track.path)
                playlists.add(playlist)
                LibraryStore.savePlaylists(playlists)
                playlistTarget = null
            },
        )
    }

    if (playlistsOpen) {
        PlaylistsDialog(
            playlists = playlists,
            tracks = tracks,
            onDismiss = { playlistsOpen = false },
            onPlay = { playlist ->
                val items = playlist.paths.mapNotNull { path -> tracks.find { it.path == path } }
                if (items.isNotEmpty()) {
                    playTrack(items.first(), items)
                    playlistsOpen = false
                }
            },
            onDelete = { playlist ->
                playlists.remove(playlist)
                LibraryStore.savePlaylists(playlists)
            },
        )
    }

    editingTrack?.let { track ->
        EditTagsDialog(
            track = track,
            onDismiss = { editingTrack = null },
            onSave = { title, artist, album ->
                val updated = LibraryStore.writeTags(track, title, artist, album)
                if (updated != null) {
                    val index = tracks.indexOfFirst { it.path == updated.path }
                    if (index >= 0) tracks[index] = updated
                    if (current?.path == updated.path) current = updated
                    editingTrack = null
                } else {
                    error = "Не удалось записать теги. Формат файла может не поддерживаться."
                }
            },
        )
    }

    if (settingsOpen) {
        SettingsDialog(
            trackCount = tracks.size,
            audioAvailable = NativeAudio.available,
            onClose = { settingsOpen = false },
            onFiles = {
                settingsOpen = false
                chooseFiles()?.let(::importFiles)
            },
            onFolder = {
                settingsOpen = false
                chooseFolder()?.let(::importFolder)
            },
            onPlaylists = { playlistsOpen = true },
            glass = liquidGlass,
            onGlass = {
                liquidGlass = it
                LibraryStore.saveGlass(it)
            },
            reduceBlur = reduceBlur,
            onReduceBlur = {
                reduceBlur = it
                LibraryStore.saveBool("reduceBlur", it)
            },
            meshGradient = meshGradient,
            onMeshGradient = {
                meshGradient = it
                LibraryStore.saveBool("meshGradient", it)
            },
            syncedLyrics = syncedLyrics,
            onSyncedLyrics = {
                syncedLyrics = it
                LibraryStore.saveBool("syncedLyrics", it)
            },
            lyricsBlur = lyricsBlur,
            onLyricsBlur = {
                lyricsBlur = it
                LibraryStore.saveBool("lyricsBlur", it)
            },
            sleepMinutes = sleepMinutes,
            onSleep = { sleepMinutes = it },
            onClear = {
                tracks.clear()
                current = null
                playing = false
                NativeAudio.stop()
                LibraryStore.save(tracks)
                settingsOpen = false
            },
        )
    }

    error?.let { message ->
        AlertDialog(
            onDismissRequest = { error = null },
            confirmButton = { TextButton(onClick = { error = null }) { Text("Закрыть") } },
            title = { Text("Lumen") },
            text = { Text(message) },
        )
    }
}

@Composable
private fun AmbientBackdrop(track: Track?) {
    Canvas(Modifier.fillMaxSize()) {
        drawRect(Ink)
        val w = size.width
        val h = size.height
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color(0xCC8A5A36), Color(0x00000000)),
                center = Offset(w * 0.18f, h * 0.18f),
                radius = w * 0.75f,
            ),
            radius = w * 0.75f,
            center = Offset(w * 0.18f, h * 0.18f),
        )
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color(0xAA3B4E6B), Color(0x00000000)),
                center = Offset(w * 0.85f, h * 0.25f),
                radius = w * 0.65f,
            ),
            radius = w * 0.65f,
            center = Offset(w * 0.85f, h * 0.25f),
        )
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color(0x995A3E2A), Color(0x00000000)),
                center = Offset(w * 0.55f, h * 0.95f),
                radius = w * 0.75f,
            ),
            radius = w * 0.75f,
            center = Offset(w * 0.55f, h * 0.95f),
        )
    }
}

@Composable
private fun Sidebar(
    mode: Mode,
    trackCount: Int,
    onMode: (Mode) -> Unit,
    onPlaylists: () -> Unit,
    onImport: () -> Unit,
    onFolder: () -> Unit,
    onSettings: () -> Unit,
    glass: Boolean,
) {
    Column(
        Modifier.width(232.dp).fillMaxHeight()
            .background(if (glass) Color(0x80080808) else Color(0xFF080808))
            .border(1.dp, if (glass) Color(0x38FFFFFF) else Color.Transparent)
            .padding(16.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            LumenMark(24.dp)
            Spacer(Modifier.width(10.dp))
            Text("Lumen", color = Paper, fontSize = 20.sp, fontWeight = FontWeight.Medium, letterSpacing = 1.sp)
        }
        Spacer(Modifier.height(30.dp))
        Text("БИБЛИОТЕКА", color = Color(0xFF666666), fontSize = 9.sp, letterSpacing = 1.6.sp)
        Spacer(Modifier.height(10.dp))
        SidebarItem("Треки", Icons.Rounded.MusicNote, mode == Mode.SONGS) { onMode(Mode.SONGS) }
        SidebarItem("Альбомы", Icons.Rounded.Album, mode == Mode.ALBUMS) { onMode(Mode.ALBUMS) }
        SidebarItem("Артисты", Icons.Rounded.Person, mode == Mode.ARTISTS) { onMode(Mode.ARTISTS) }
        SidebarItem("Избранное", Icons.Rounded.Favorite, mode == Mode.FAVORITES) { onMode(Mode.FAVORITES) }
        SidebarItem("Плейлисты", Icons.Rounded.QueueMusic, false, onPlaylists)
        Spacer(Modifier.height(28.dp))
        Text("ДОБАВИТЬ", color = Color(0xFF666666), fontSize = 9.sp, letterSpacing = 1.6.sp)
        Spacer(Modifier.height(10.dp))
        SidebarAction("Файлы", Icons.Rounded.Add, onImport)
        SidebarAction("Папка", Icons.Rounded.FolderOpen, onFolder)
        Spacer(Modifier.weight(1f))
        Text("$trackCount треков", color = Color(0xFF666666), fontSize = 11.sp)
        Spacer(Modifier.height(12.dp))
        SidebarAction("Настройки", Icons.Rounded.Settings, onSettings)
        Spacer(Modifier.height(8.dp))
        Text("Lumen 1.7.0", color = Color(0xFF4A4A4A), fontSize = 10.sp)
    }
}

@Composable
private fun SidebarItem(label: String, icon: androidx.compose.ui.graphics.vector.ImageVector, selected: Boolean, onClick: () -> Unit) {
    val bg by animateColorAsState(if (selected) Color(0xFF1B1B1B) else Color.Transparent)
    Row(
        Modifier.fillMaxWidth().height(42.dp).clip(RoundedCornerShape(9.dp)).background(bg)
            .clickable(onClick = onClick).padding(horizontal = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(icon, null, tint = if (selected) Paper else Muted, modifier = Modifier.size(18.dp))
        Spacer(Modifier.width(10.dp))
        Text(label, color = if (selected) Paper else Muted, fontSize = 13.sp)
    }
}

@Composable
private fun SidebarAction(label: String, icon: androidx.compose.ui.graphics.vector.ImageVector, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().height(36.dp).clip(RoundedCornerShape(8.dp))
            .clickable(onClick = onClick).padding(horizontal = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(icon, null, tint = Color(0xFF888888), modifier = Modifier.size(17.dp))
        Spacer(Modifier.width(10.dp))
        Text(label, color = Color(0xFFAAAAAA), fontSize = 12.sp)
    }
}

@Composable
private fun ContentHeader(
    mode: Mode,
    trackCount: Int,
    query: String,
    onQuery: (String) -> Unit,
    onImport: () -> Unit,
) {
    Row(
        Modifier.fillMaxWidth().height(92.dp).padding(horizontal = 28.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column {
            Text(mode.title(), color = Paper, fontSize = 26.sp, fontWeight = FontWeight.Medium)
            Text("$trackCount треков", color = Muted, fontSize = 12.sp)
        }
        Spacer(Modifier.weight(1f))
        SearchField(query = query, onQuery = onQuery, modifier = Modifier.width(280.dp))
        Spacer(Modifier.width(8.dp))
        IconButton(onClick = onImport) { Icon(Icons.Rounded.Add, null, tint = Paper) }
    }
}

@Composable
private fun NowPlayingBar(
    track: Track,
    playing: Boolean,
    position: Double,
    duration: Double,
    favorite: Boolean,
    onToggle: () -> Unit,
    onOpen: () -> Unit,
    onPrev: () -> Unit,
    onNext: () -> Unit,
    onFavorite: () -> Unit,
    glass: Boolean,
) {
    Column(
        Modifier.fillMaxWidth()
            .background(if (glass) Color(0xB30C0C0C) else Color(0xFF0C0C0C))
            .border(1.dp, if (glass) Color(0x38FFFFFF) else Color.Transparent)
    ) {
        val fraction = if (duration > 0) (position / duration).coerceIn(0.0, 1.0) else 0.0
        Box(Modifier.fillMaxWidth().height(2.dp).background(Color(0xFF202020))) {
            Box(Modifier.fillMaxWidth(fraction.toFloat()).fillMaxHeight().background(Paper))
        }
        Row(Modifier.fillMaxWidth().height(88.dp).padding(horizontal = 20.dp), verticalAlignment = Alignment.CenterVertically) {
            Artwork(track, 56.dp, 9.dp)
            Spacer(Modifier.width(14.dp))
            Column(Modifier.width(260.dp).clickable(onClick = onOpen)) {
                Text(track.title, color = Paper, fontSize = 14.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(track.displaySubtitle(), color = Muted, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            Spacer(Modifier.weight(1f))
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onPrev) { Icon(Icons.Rounded.SkipPrevious, null, tint = Paper, modifier = Modifier.size(26.dp)) }
                Spacer(Modifier.width(12.dp))
                Box(Modifier.size(46.dp).clip(CircleShape).background(Paper).clickable(onClick = onToggle), contentAlignment = Alignment.Center) {
                    Icon(if (playing) Icons.Rounded.Pause else Icons.Rounded.PlayArrow, null, tint = Ink, modifier = Modifier.size(24.dp))
                }
                Spacer(Modifier.width(12.dp))
                IconButton(onClick = onNext) { Icon(Icons.Rounded.SkipNext, null, tint = Paper, modifier = Modifier.size(26.dp)) }
            }
            Spacer(Modifier.weight(1f))
            Text(formatTime(position * 1000), color = Muted, fontSize = 11.sp)
            Text(" / ", color = Color(0xFF444444), fontSize = 11.sp)
            Text(formatTime(duration * 1000), color = Muted, fontSize = 11.sp)
            Spacer(Modifier.width(14.dp))
            IconButton(onClick = onFavorite) {
                Icon(if (favorite) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder, null, tint = if (favorite) Paper else Muted)
            }
        }
    }
}

@Composable
private fun TopBar(
    mode: Mode,
    onMenu: () -> Unit,
    onSettings: () -> Unit,
    onImport: () -> Unit,
    onSearch: () -> Unit,
) {
    Row(
        Modifier.fillMaxWidth().height(70.dp).padding(horizontal = 18.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        IconButton(onClick = onMenu) {
            Icon(Icons.Rounded.Menu, contentDescription = "Меню", tint = Paper)
        }
        Spacer(Modifier.weight(1f))
        Row(verticalAlignment = Alignment.CenterVertically) {
            LumenMark(18.dp)
            Spacer(Modifier.width(8.dp))
            Text(
                text = mode.title(),
                color = Paper,
                fontSize = 19.sp,
                fontWeight = FontWeight.Medium,
                fontFamily = FontFamily.SansSerif,
            )
        }
        Spacer(Modifier.weight(1f))
        IconButton(onClick = onSearch) {
            Icon(Icons.Rounded.Search, contentDescription = "Поиск", tint = Muted)
        }
        IconButton(onClick = onImport) {
            Icon(Icons.Rounded.Add, contentDescription = "Добавить", tint = Paper)
        }
        IconButton(onClick = onSettings) {
            Icon(Icons.Rounded.Settings, contentDescription = "Настройки", tint = Muted)
        }
    }
}

@Composable
private fun TitleBar(window: java.awt.Window) {
    val frame = window as JFrame
    var maximized by remember { mutableStateOf(frame.extendedState and JFrame.MAXIMIZED_BOTH != 0) }
    var dragStart by remember { mutableStateOf<java.awt.Point?>(null) }

    Row(
        Modifier.fillMaxWidth().height(34.dp).background(Color(0xFF050505)),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Spacer(Modifier.width(12.dp))
        LumenMark(15.dp)
        Spacer(Modifier.width(8.dp))
        Text("Lumen 1.7.0", color = Color(0xFFB8B8B8), fontSize = 11.sp, letterSpacing = 0.4.sp)
        Spacer(
            Modifier.weight(1f).fillMaxHeight().pointerInput(Unit) {
                detectDragGestures(
                    onDragStart = { dragStart = frame.location },
                    onDragEnd = { dragStart = null },
                    onDragCancel = { dragStart = null },
                    onDrag = { change, drag ->
                        change.consume()
                        val start = dragStart ?: return@detectDragGestures
                        frame.setLocation(start.x + drag.x.toInt(), start.y + drag.y.toInt())
                    },
                )
            }
        )
        WindowButton("—") {
            frame.extendedState = frame.extendedState or JFrame.ICONIFIED
        }
        WindowButton(if (maximized) "❐" else "□") {
            val isMax = frame.extendedState and JFrame.MAXIMIZED_BOTH != 0
            frame.extendedState = if (isMax) JFrame.NORMAL else JFrame.MAXIMIZED_BOTH
            maximized = !isMax
        }
        WindowButton("✕", close = true) {
            frame.dispatchEvent(WindowEvent(frame, WindowEvent.WINDOW_CLOSING))
        }
    }
}

@Composable
private fun WindowButton(label: String, close: Boolean = false, onClick: () -> Unit) {
    val interaction = remember { MutableInteractionSource() }
    val hovered by interaction.collectIsHoveredAsState()
    Box(
        Modifier.size(width = 45.dp, height = 34.dp)
            .background(if (hovered) (if (close) Color(0xFFB3261E) else Color(0xFF1C1C1C)) else Color.Transparent)
            .hoverable(interaction)
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Text(label, color = Color(0xFFB8B8B8), fontSize = 13.sp)
    }
}

@Composable
private fun LumenMark(size: Dp) {
    Canvas(Modifier.size(size)) {
        val w = this.size.width
        val h = this.size.height
        val path = Path().apply {
            moveTo(w / 2f, h * 0.06f)
            cubicTo(w * 0.53f, h * 0.36f, w * 0.64f, h * 0.47f, w * 0.94f, h / 2f)
            cubicTo(w * 0.64f, h * 0.53f, w * 0.53f, h * 0.64f, w / 2f, h * 0.94f)
            cubicTo(w * 0.47f, h * 0.64f, w * 0.36f, h * 0.53f, w * 0.06f, h / 2f)
            cubicTo(w * 0.36f, h * 0.47f, w * 0.47f, h * 0.36f, w / 2f, h * 0.06f)
            close()
        }
        drawPath(path, Paper)
    }
}

@Composable
private fun SearchField(query: String, onQuery: (String) -> Unit, modifier: Modifier = Modifier) {
    val shape = RoundedCornerShape(14.dp)
    BasicTextField(
        value = query,
        onValueChange = onQuery,
        singleLine = true,
        textStyle = androidx.compose.ui.text.TextStyle(color = Paper, fontSize = 13.sp),
        cursorBrush = SolidColor(Paper),
        modifier = modifier.height(42.dp).clip(shape).background(Color(0xFF0D0D0D))
            .border(1.dp, Color(0xFF2A2A2A), shape),
        decorationBox = { innerTextField ->
            Row(
                Modifier.fillMaxSize().padding(horizontal = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(
                    Icons.Rounded.Search,
                    contentDescription = null,
                    tint = Color(0xFF8A8A8A),
                    modifier = Modifier.size(17.dp),
                )
                Spacer(Modifier.width(8.dp))
                Box(Modifier.weight(1f)) {
                    if (query.isEmpty()) {
                        Text("Поиск в библиотеке", color = Color(0xFF6F6F6F), fontSize = 13.sp)
                    }
                    innerTextField()
                }
                if (query.isNotEmpty()) {
                    IconButton(onClick = { onQuery("") }, modifier = Modifier.size(28.dp)) {
                        Icon(Icons.Rounded.Close, null, tint = Muted, modifier = Modifier.size(14.dp))
                    }
                }
            }
        },
    )
}

@Composable
private fun TrackRow(
    row: LibraryRow,
    favorite: Boolean,
    onFavorite: () -> Unit,
    onEdit: () -> Unit,
    onPlaylist: () -> Unit,
    onClick: () -> Unit,
) {
    val interaction = remember { MutableInteractionSource() }
    val hovered by interaction.collectIsHoveredAsState()
    val bg by animateColorAsState(if (hovered) Color(0xFF111111) else Color.Transparent)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(bg)
            .hoverable(interaction)
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Artwork(row.track, size = 52.dp, corner = 10.dp)
        Spacer(Modifier.width(14.dp))
        Column(Modifier.weight(1f)) {
            Text(
                row.title,
                color = Paper,
                fontSize = 15.sp,
                fontWeight = FontWeight.Medium,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                row.subtitle,
                color = Muted,
                fontSize = 12.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Text(formatTime(row.durationMs.toDouble()), color = Color(0xFF666666), fontSize = 11.sp)
        IconButton(onClick = onFavorite, modifier = Modifier.size(34.dp)) {
            Icon(
                if (favorite) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                contentDescription = "Избранное",
                tint = if (favorite) Paper else Color(0xFF666666),
                modifier = Modifier.size(17.dp),
            )
        }
        IconButton(onClick = onEdit, modifier = Modifier.size(34.dp)) {
            Icon(Icons.Rounded.Edit, contentDescription = "Теги", tint = Color(0xFF777777), modifier = Modifier.size(16.dp))
        }
        IconButton(onClick = onPlaylist, modifier = Modifier.size(34.dp)) {
            Icon(Icons.Rounded.PlaylistAdd, contentDescription = "В плейлист", tint = Color(0xFF777777), modifier = Modifier.size(17.dp))
        }
    }
}

@Composable
private fun Artwork(track: Track?, size: Dp, corner: Dp = 12.dp) {
    val bytes = track?.artBytes
    val bitmap = remember(bytes) {
        bytes?.let { runCatching { SkiaImage.makeFromEncoded(it).toComposeImageBitmap() }.getOrNull() }
    }
    Box(
        Modifier.size(size).clip(RoundedCornerShape(corner)).background(
            Brush.linearGradient(listOf(Color(0xFF2A2A2A), Color(0xFF0B0B0B)))
        ),
        contentAlignment = Alignment.Center,
    ) {
        if (bitmap != null) {
            Image(bitmap, contentDescription = null, modifier = Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
        } else {
            Text(
                text = track?.title?.trim()?.firstOrNull()?.uppercaseChar()?.toString() ?: "L",
                color = Paper,
                fontSize = (size.value * 0.34f).sp,
                fontWeight = FontWeight.Medium,
            )
        }
    }
}

@Composable
private fun MiniPlayer(
    track: Track,
    playing: Boolean,
    position: Double,
    duration: Double,
    onToggle: () -> Unit,
    onOpen: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier) {
        Row(
            Modifier.fillMaxWidth().height(76.dp)
                .clip(RoundedCornerShape(20.dp))
                .background(Panel)
                .clickable(onClick = onOpen)
                .padding(horizontal = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Artwork(track, 52.dp, 9.dp)
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(track.title, color = Paper, fontSize = 14.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(track.displaySubtitle(), color = Muted, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            IconButton(onClick = onToggle) {
                Icon(
                    if (playing) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                    contentDescription = null,
                    tint = Ink,
                    modifier = Modifier.size(36.dp).clip(CircleShape).background(Paper).padding(7.dp),
                )
            }
        }
        Box(Modifier.fillMaxWidth().height(2.dp).background(Color(0xFF202020))) {
            val fraction = if (duration > 0) (position / duration).coerceIn(0.0, 1.0) else 0.0
            Box(Modifier.fillMaxWidth(fraction.toFloat()).fillMaxHeight().background(Paper))
        }
    }
}

@Composable
private fun BottomNav(
    mode: Mode,
    onMode: (Mode) -> Unit,
    onSearch: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier.height(64.dp).clip(RoundedCornerShape(32.dp)).background(Panel).padding(6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        NavItem("Треки", Icons.Rounded.MusicNote, mode == Mode.SONGS) { onMode(Mode.SONGS) }
        NavItem("Альбомы", Icons.Rounded.Album, mode == Mode.ALBUMS) { onMode(Mode.ALBUMS) }
        NavItem("Артисты", Icons.Rounded.Person, mode == Mode.ARTISTS) { onMode(Mode.ARTISTS) }
        NavItem("Медиатека", Icons.Rounded.LibraryMusic, mode == Mode.LIBRARY) { onMode(Mode.LIBRARY) }
        Spacer(Modifier.width(8.dp))
        Box(
            Modifier.size(52.dp).clip(CircleShape).background(PanelHigh).clickable(onClick = onSearch),
            contentAlignment = Alignment.Center,
        ) {
            Icon(Icons.Rounded.Search, null, tint = Paper)
        }
    }
}

@Composable
private fun NavItem(label: String, icon: androidx.compose.ui.graphics.vector.ImageVector, selected: Boolean, onClick: () -> Unit) {
    val bg by animateColorAsState(if (selected) Color(0xFF1E1E1E) else Color.Transparent)
    Column(
        Modifier.height(52.dp).clip(RoundedCornerShape(26.dp)).background(bg).clickable(onClick = onClick).padding(horizontal = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Icon(icon, null, tint = if (selected) Paper else Color(0xFF9A9A9A), modifier = Modifier.size(19.dp))
        Spacer(Modifier.height(2.dp))
        Text(label, color = if (selected) Paper else Color(0xFF9A9A9A), fontSize = 9.sp)
    }
}

@Composable
private fun EmptyState(hasTracks: Boolean, onImport: () -> Unit, modifier: Modifier = Modifier) {
    Column(modifier, horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
        Text("LUMEN", color = Color(0x14FFFFFF), fontSize = 64.sp, fontWeight = FontWeight.Medium, letterSpacing = 8.sp)
        Spacer(Modifier.height(10.dp))
        Text(
            if (hasTracks) "Ничего не найдено" else "Здесь будет твоя музыка",
            color = Paper,
            fontSize = 22.sp,
            fontWeight = FontWeight.Medium,
        )
        Spacer(Modifier.height(8.dp))
        Text(
            if (hasTracks) "Попробуй другой запрос" else "MP3 · FLAC · WAV · OGG",
            color = Muted,
            fontSize = 12.sp,
            letterSpacing = 1.5.sp,
        )
        if (!hasTracks) {
            Spacer(Modifier.height(22.dp))
            Button(
                onClick = onImport,
                colors = ButtonDefaults.buttonColors(containerColor = Paper, contentColor = Ink),
                shape = RoundedCornerShape(24.dp),
            ) { Text("Добавить треки", fontWeight = FontWeight.Medium) }
        }
    }
}

@Composable
private fun FullPlayer(
    track: Track,
    playing: Boolean,
    position: Double,
    duration: Double,
    onClose: () -> Unit,
    onToggle: () -> Unit,
    onPrev: () -> Unit,
    onNext: () -> Unit,
    onSeek: (Double) -> Unit,
    favorite: Boolean,
    onFavorite: () -> Unit,
    onEdit: () -> Unit,
    onPlaylist: () -> Unit,
    syncedLyrics: Boolean,
    lyricsBlur: Boolean,
) {
    Box(
        Modifier.fillMaxSize().background(
            Brush.verticalGradient(listOf(Color(0xFF26231F), Color(0xFF0B0B0B), Ink))
        )
    ) {
        IconButton(onClick = onClose, modifier = Modifier.align(Alignment.TopStart).padding(18.dp)) {
            Icon(Icons.Rounded.ArrowBack, null, tint = Paper)
        }
        Row(
            Modifier.fillMaxSize().padding(horizontal = 48.dp, vertical = 36.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Artwork(track, 330.dp, 22.dp)
            Spacer(Modifier.width(52.dp))
            Column(
                Modifier.weight(1f).verticalScroll(rememberScrollState()),
            ) {
                Text("СЕЙЧАС ИГРАЕТ", color = Muted, fontSize = 10.sp, letterSpacing = 2.sp)
                Spacer(Modifier.height(14.dp))
                Text(
                    track.title,
                    color = Paper,
                    fontSize = 36.sp,
                    fontWeight = FontWeight.Medium,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    letterSpacing = (-0.5).sp,
                )
                Spacer(Modifier.height(6.dp))
                Text(track.displaySubtitle(), color = Muted, fontSize = 15.sp)
                Spacer(Modifier.height(26.dp))
                var dragging by remember { mutableStateOf(false) }
                var local by remember(position) { mutableStateOf(position) }
                Slider(
                    value = if (dragging) local.toFloat() else position.toFloat(),
                    onValueChange = { dragging = true; local = it.toDouble() },
                    onValueChangeFinished = { dragging = false; onSeek(local) },
                    valueRange = 0f..(duration.toFloat().coerceAtLeast(1f)),
                    colors = SliderDefaults.colors(
                        thumbColor = Paper,
                        activeTrackColor = Paper,
                        inactiveTrackColor = Color(0xFF333333),
                    ),
                    modifier = Modifier.fillMaxWidth(),
                )
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(formatTime((if (dragging) local else position) * 1000), color = Muted, fontSize = 11.sp)
                    Text(formatTime(duration * 1000), color = Muted, fontSize = 11.sp)
                }
                Spacer(Modifier.height(16.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = onPrev) { Icon(Icons.Rounded.SkipPrevious, null, tint = Paper, modifier = Modifier.size(30.dp)) }
                    Spacer(Modifier.width(18.dp))
                    Box(
                        Modifier.size(64.dp).clip(CircleShape).background(Paper).clickable(onClick = onToggle),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(if (playing) Icons.Rounded.Pause else Icons.Rounded.PlayArrow, null, tint = Ink, modifier = Modifier.size(30.dp))
                    }
                    Spacer(Modifier.width(18.dp))
                    IconButton(onClick = onNext) { Icon(Icons.Rounded.SkipNext, null, tint = Paper, modifier = Modifier.size(30.dp)) }
                    Spacer(Modifier.width(24.dp))
                    IconButton(onClick = onFavorite) {
                        Icon(if (favorite) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder, null, tint = if (favorite) Paper else Muted)
                    }
                    IconButton(onClick = onEdit) { Icon(Icons.Rounded.Edit, null, tint = Muted) }
                    IconButton(onClick = onPlaylist) { Icon(Icons.Rounded.PlaylistAdd, null, tint = Muted) }
                }
                Spacer(Modifier.height(16.dp))
                Text(track.album.ifBlank { "Локальный файл" }, color = Color(0xFF5C5C5C), fontSize = 10.sp, letterSpacing = 1.sp)
                Spacer(Modifier.height(8.dp))
                var showLyrics by remember(track.path) { mutableStateOf(false) }
                TextButton(onClick = { showLyrics = !showLyrics }) {
                    Icon(Icons.Rounded.TextSnippet, null, tint = Muted, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(if (showLyrics) "Скрыть текст" else "Текст песни", color = Muted, fontSize = 12.sp)
                }
                if (showLyrics) {
                    val lines = remember(track.path) { LibraryStore.readLyrics(track) }
                    if (lines.isEmpty()) {
                        Text("Текст не найден. Положи рядом .lrc файл.", color = Muted, fontSize = 12.sp)
                    } else {
                        val activeIndex = if (syncedLyrics) lines.indexOfLast { it.seconds in 0.0..position } else -1
                        Column(
                            Modifier.fillMaxWidth().height(190.dp).verticalScroll(rememberScrollState()),
                        ) {
                            lines.forEachIndexed { index, line ->
                                Text(
                                    line.text,
                                    color = if (index == activeIndex || !lyricsBlur) Paper else Color(0xFF777777),
                                    fontSize = if (index == activeIndex) 15.sp else 13.sp,
                                    fontWeight = if (index == activeIndex) FontWeight.Medium else FontWeight.Normal,
                                    modifier = Modifier.padding(vertical = 3.dp),
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun EditTagsDialog(
    track: Track,
    onDismiss: () -> Unit,
    onSave: (String, String, String) -> Unit,
) {
    var title by remember(track.path) { mutableStateOf(track.title) }
    var artist by remember(track.path) { mutableStateOf(track.artist) }
    var album by remember(track.path) { mutableStateOf(track.album) }
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Panel,
        titleContentColor = Paper,
        title = { Text("Теги") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                TagField("Название", title) { title = it }
                TagField("Исполнитель", artist) { artist = it }
                TagField("Альбом", album) { album = it }
                Text("Файл: ${File(track.path).name}", color = Muted, fontSize = 10.sp)
            }
        },
        confirmButton = {
            TextButton(onClick = { onSave(title.trim(), artist.trim(), album.trim()) }) {
                Text("Сохранить", color = Paper)
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Отмена", color = Muted) } },
    )
}

@Composable
private fun TagField(label: String, value: String, onValue: (String) -> Unit) {
    TextField(
        value = value,
        onValueChange = onValue,
        label = { Text(label) },
        singleLine = true,
        colors = TextFieldDefaults.colors(
            focusedContainerColor = PanelHigh,
            unfocusedContainerColor = PanelHigh,
            focusedIndicatorColor = Color.Transparent,
            unfocusedIndicatorColor = Color.Transparent,
            focusedTextColor = Paper,
            unfocusedTextColor = Paper,
            cursorColor = Paper,
        ),
    )
}

@Composable
private fun AddToPlaylistDialog(
    track: Track,
    playlists: List<Playlist>,
    onDismiss: () -> Unit,
    onAdd: (Playlist) -> Unit,
    onCreate: (String) -> Unit,
) {
    var name by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Panel,
        titleContentColor = Paper,
        title = { Text("В плейлист") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(track.title, color = Muted, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                playlists.forEach { playlist ->
                    TextButton(onClick = { onAdd(playlist) }, modifier = Modifier.fillMaxWidth()) {
                        Icon(Icons.Rounded.PlaylistPlay, null, tint = Paper, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(playlist.name, color = Paper, modifier = Modifier.weight(1f))
                        Text("${playlist.paths.size}", color = Muted, fontSize = 11.sp)
                    }
                }
                Spacer(Modifier.height(4.dp))
                TagField("Новый плейлист", name) { name = it }
                TextButton(
                    onClick = { if (name.isNotBlank()) onCreate(name.trim()) },
                    enabled = name.isNotBlank(),
                ) { Text("Создать и добавить", color = Paper) }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text("Закрыть", color = Muted) } },
    )
}

@Composable
private fun PlaylistsDialog(
    playlists: List<Playlist>,
    tracks: List<Track>,
    onDismiss: () -> Unit,
    onPlay: (Playlist) -> Unit,
    onDelete: (Playlist) -> Unit,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Panel,
        titleContentColor = Paper,
        title = { Text("Плейлисты") },
        text = {
            if (playlists.isEmpty()) {
                Text("Плейлистов пока нет. Добавь трек через иконку плейлиста.", color = Muted)
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    playlists.forEach { playlist ->
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            TextButton(onClick = { onPlay(playlist) }, modifier = Modifier.weight(1f)) {
                                Icon(Icons.Rounded.QueueMusic, null, tint = Paper, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(8.dp))
                                Text(playlist.name, color = Paper)
                                Spacer(Modifier.width(8.dp))
                                Text("${playlist.paths.count { p -> tracks.any { it.path == p } }}", color = Muted, fontSize = 11.sp)
                            }
                            IconButton(onClick = { onDelete(playlist) }) {
                                Icon(Icons.Rounded.Delete, null, tint = Muted, modifier = Modifier.size(17.dp))
                            }
                        }
                    }
                }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text("Закрыть", color = Paper) } },
    )
}

@Composable
private fun SettingsDialog(
    trackCount: Int,
    audioAvailable: Boolean,
    onClose: () -> Unit,
    onFiles: () -> Unit,
    onFolder: () -> Unit,
    onPlaylists: () -> Unit,
    glass: Boolean,
    onGlass: (Boolean) -> Unit,
    reduceBlur: Boolean,
    onReduceBlur: (Boolean) -> Unit,
    meshGradient: Boolean,
    onMeshGradient: (Boolean) -> Unit,
    syncedLyrics: Boolean,
    onSyncedLyrics: (Boolean) -> Unit,
    lyricsBlur: Boolean,
    onLyricsBlur: (Boolean) -> Unit,
    sleepMinutes: Int,
    onSleep: (Int) -> Unit,
    onClear: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onClose,
        containerColor = if (glass) Color(0xF00E0E0E) else Panel,
        titleContentColor = Paper,
        textContentColor = Muted,
        title = { Text("Lumen 1.7.0") },
        text = {
            Column {
                Text("ВНЕШНИЙ ВИД", color = Muted, fontSize = 9.sp, letterSpacing = 1.5.sp)
                Row(
                    Modifier.fillMaxWidth().padding(vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f)) {
                        Text("Liquid Glass", color = Paper, fontSize = 13.sp)
                        Text("Полупрозрачные панели и живой фон", color = Muted, fontSize = 10.sp)
                    }
                    Switch(checked = glass, onCheckedChange = onGlass)
                }
                SettingsToggle("Mesh gradient", "Цветной живой фон", meshGradient, onMeshGradient)
                SettingsToggle("Reduce blur", "Меньше размытия и нагрузки", reduceBlur, onReduceBlur)
                HorizontalDivider(color = Color(0xFF252525))
                Spacer(Modifier.height(10.dp))
                Text("ТЕКСТЫ", color = Muted, fontSize = 9.sp, letterSpacing = 1.5.sp)
                SettingsToggle("Synced lyrics", "Подсвечивать текущую строку", syncedLyrics, onSyncedLyrics)
                SettingsToggle("Blur inactive lyrics", "Приглушать неактивные строки", lyricsBlur, onLyricsBlur)
                HorizontalDivider(color = Color(0xFF252525))
                Spacer(Modifier.height(10.dp))
                Text("СОН-ТАЙМЕР", color = Muted, fontSize = 9.sp, letterSpacing = 1.5.sp)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf(15, 30, 60, 0).forEach { minutes ->
                        TextButton(
                            onClick = { onSleep(minutes) },
                            colors = ButtonDefaults.textButtonColors(
                                contentColor = if (sleepMinutes == minutes) Paper else Muted
                            ),
                        ) { Text(if (minutes == 0) "Выкл" else "${minutes}м") }
                    }
                }
                HorizontalDivider(color = Color(0xFF252525))
                Spacer(Modifier.height(10.dp))
                Text("БИБЛИОТЕКА", color = Muted, fontSize = 9.sp, letterSpacing = 1.5.sp)
                Text("Треков в библиотеке: $trackCount", color = Muted)
                Text(if (audioAvailable) "Аудиодвижок: WASAPI / miniaudio" else "Аудиодвижок недоступен", color = Muted)
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedAction("Файлы", Icons.Rounded.FolderOpen, onFiles)
                    OutlinedAction("Папка", Icons.Rounded.Add, onFolder)
                    OutlinedAction("Плейлисты", Icons.Rounded.QueueMusic, onPlaylists)
                }
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedAction("Очистить", Icons.Rounded.Delete, onClear)
                }
            }
        },
        confirmButton = { TextButton(onClick = onClose) { Text("Закрыть", color = Paper) } },
    )
}

@Composable
private fun SettingsToggle(
    title: String,
    subtitle: String,
    checked: Boolean,
    onChange: (Boolean) -> Unit,
) {
    Row(
        Modifier.fillMaxWidth().padding(vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(title, color = Paper, fontSize = 13.sp)
            Text(subtitle, color = Muted, fontSize = 10.sp)
        }
        Switch(checked = checked, onCheckedChange = onChange)
    }
}

@Composable
private fun OutlinedAction(label: String, icon: androidx.compose.ui.graphics.vector.ImageVector, onClick: () -> Unit) {
    TextButton(
        onClick = onClick,
        colors = ButtonDefaults.textButtonColors(contentColor = Paper),
    ) {
        Icon(icon, null, modifier = Modifier.size(17.dp))
        Spacer(Modifier.width(6.dp))
        Text(label)
    }
}

private fun Mode.title(): String = when (this) {
    Mode.SONGS -> "Треки"
    Mode.ALBUMS -> "Альбомы"
    Mode.ARTISTS -> "Артисты"
    Mode.FAVORITES -> "Избранное"
    Mode.LIBRARY -> "Медиатека"
}

private fun buildRows(mode: Mode, tracks: List<Track>, favoritePaths: Set<String>): List<LibraryRow> {
    if (mode == Mode.FAVORITES) {
        val picked = tracks.filter { it.path in favoritePaths }
        return picked.map { LibraryRow(it, it.title, it.displaySubtitle(), it.durationMs, picked) }
    }
    return when (mode) {
        Mode.SONGS, Mode.LIBRARY -> tracks.map {
            LibraryRow(it, it.title, it.displaySubtitle(), it.durationMs, tracks)
        }
        Mode.ALBUMS -> tracks.groupBy { it.album.ifBlank { "Без альбома" } }.map { (album, items) ->
            LibraryRow(items.first(), album, "${items.first().artist} · ${items.size} треков", items.sumOf { it.durationMs }, items)
        }
        Mode.ARTISTS -> tracks.groupBy { it.artist }.map { (artist, items) ->
            LibraryRow(items.first(), artist, "${items.size} треков", items.sumOf { it.durationMs }, items)
        }
        else -> emptyList()
    }
}

private fun playNext(queue: List<Track>, current: Track?, all: List<Track>): Track? {
    val list = queue.ifEmpty { all }
    if (list.isEmpty()) return null
    val index = list.indexOfFirst { it.path == current?.path }
    return list[(index + 1).mod(list.size)]
}

private fun previous(queue: List<Track>, current: Track?): Track? {
    if (queue.isEmpty()) return null
    val index = queue.indexOfFirst { it.path == current?.path }
    return queue[(index - 1 + queue.size).mod(queue.size)]
}

private fun formatTime(ms: Double): String {
    val total = (ms / 1000.0).roundToInt().coerceAtLeast(0)
    return "%d:%02d".format(total / 60, total % 60)
}

private fun chooseFiles(): List<File>? {
    val dialog = FileDialog(null as Frame?, "Добавить музыку", FileDialog.LOAD)
    dialog.isMultipleMode = true
    dialog.setFilenameFilter { _, name ->
        name.substringAfterLast('.', "").lowercase() in LibraryStore.AUDIO_EXTENSIONS
    }
    dialog.isVisible = true
    return dialog.files?.toList()?.takeIf { it.isNotEmpty() }
}

private fun chooseFolder(): File? {
    val chooser = JFileChooser()
    chooser.fileSelectionMode = JFileChooser.DIRECTORIES_ONLY
    chooser.dialogTitle = "Добавить папку с музыкой"
    return if (chooser.showOpenDialog(null) == JFileChooser.APPROVE_OPTION) chooser.selectedFile else null
}
