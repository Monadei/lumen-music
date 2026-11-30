package com.lumen.pc

import com.google.gson.Gson
import com.google.gson.GsonBuilder
import org.jaudiotagger.audio.AudioFileIO
import org.jaudiotagger.tag.FieldKey
import java.io.File

data class Track(
    val path: String,
    val title: String,
    val artist: String,
    val album: String,
    val durationMs: Long,
    @Transient val artBytes: ByteArray? = null,
) {
    constructor() : this("", "", "", "", 0L, null)

    val durationSeconds: Double get() = durationMs / 1000.0

    fun displaySubtitle(): String = artist.ifBlank { "Неизвестный исполнитель" }
}

data class LyricLine(val seconds: Double, val text: String)

data class Playlist(
    val name: String = "",
    val paths: MutableList<String> = mutableListOf(),
)

object LibraryStore {
    private val gson: Gson = GsonBuilder()
        .excludeFieldsWithModifiers(java.lang.reflect.Modifier.TRANSIENT)
        .create()

    private val root: File by lazy {
        val appData = System.getenv("APPDATA")
        val dir = if (appData.isNullOrBlank()) File(System.getProperty("user.home"), ".lumen")
        else File(appData, "Lumen")
        dir.mkdirs()
        dir
    }

    private val libraryFile: File get() = File(root, "library.json")
    private val favoritesFile: File get() = File(root, "favorites.txt")
    private val playlistsFile: File get() = File(root, "playlists.json")
    private val settingsFile: File get() = File(root, "settings.properties")
    private val artworkDir: File by lazy { File(root, "artwork").apply { mkdirs() } }

    fun load(): MutableList<Track> {
        if (!libraryFile.isFile) return mutableListOf()
        return runCatching {
            val data = gson.fromJson(libraryFile.readText(Charsets.UTF_8), Array<Track>::class.java)
            data.filter { File(it.path).isFile }.map { track ->
                track.copy(artBytes = loadArtwork(track.path))
            }.toMutableList().also { debug("loaded ${it.size} from $libraryFile") }
        }.onFailure { debug("load failed: ${it.stackTraceToString()}") }.getOrDefault(mutableListOf())
    }

    private fun debug(message: String) {
        runCatching { File(root, "debug.log").appendText(message + "\n") }
    }

    fun save(tracks: List<Track>) {
        runCatching {
            libraryFile.writeText(gson.toJson(tracks), Charsets.UTF_8)
        }
    }

    fun loadFavorites(): MutableSet<String> {
        if (!favoritesFile.isFile) return mutableSetOf()
        return favoritesFile.readLines().filter { it.isNotBlank() }.toMutableSet()
    }

    fun saveFavorites(paths: Set<String>) {
        runCatching { favoritesFile.writeText(paths.joinToString("\n"), Charsets.UTF_8) }
    }

    private fun properties(): java.util.Properties = java.util.Properties().apply {
        settingsFile.takeIf { it.isFile }?.inputStream()?.use { load(it) }
    }

    fun loadBool(key: String, default: Boolean): Boolean =
        properties().getProperty(key, default.toString()).toBoolean()

    fun saveBool(key: String, value: Boolean) {
        runCatching {
            val props = properties()
            props.setProperty(key, value.toString())
            settingsFile.outputStream().use { props.store(it, "Lumen settings") }
        }
    }

    fun loadGlass(): Boolean = loadBool("liquidGlass", true)
    fun saveGlass(enabled: Boolean) = saveBool("liquidGlass", enabled)

    fun loadPlaylists(): MutableList<Playlist> {
        if (!playlistsFile.isFile) return mutableListOf()
        return runCatching {
            gson.fromJson(playlistsFile.readText(Charsets.UTF_8), Array<Playlist>::class.java).toMutableList()
        }.getOrDefault(mutableListOf())
    }

    fun savePlaylists(playlists: List<Playlist>) {
        runCatching { playlistsFile.writeText(gson.toJson(playlists), Charsets.UTF_8) }
    }

    fun writeTags(track: Track, title: String, artist: String, album: String): Track? {
        return runCatching {
            val audio = AudioFileIO.read(File(track.path))
            val tag = audio.tagOrCreateAndSetDefault
            tag.setField(FieldKey.TITLE, title)
            tag.setField(FieldKey.ARTIST, artist)
            tag.setField(FieldKey.ALBUM, album)
            AudioFileIO.write(audio)
            track.copy(title = title, artist = artist, album = album)
        }.getOrNull()
    }

    fun readLyrics(track: Track): List<LyricLine> {
        val sidecar = File(track.path).parentFile?.let { dir ->
            File(dir, File(track.path).nameWithoutExtension + ".lrc")
        }
        val raw = when {
            sidecar?.isFile == true -> sidecar.readText(Charsets.UTF_8)
            else -> runCatching {
                val audio = AudioFileIO.read(File(track.path))
                audio.tag?.getFirst(FieldKey.LYRICS).orEmpty()
            }.getOrDefault("")
        }
        if (raw.isBlank()) return emptyList()
        val timed = mutableListOf<LyricLine>()
        val plain = mutableListOf<LyricLine>()
        raw.lineSequence().forEach { line ->
            val match = Regex("""^\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?]\s*(.*)$""").find(line.trim())
            if (match != null) {
                val minutes = match.groupValues[1].toIntOrNull() ?: 0
                val seconds = match.groupValues[2].toIntOrNull() ?: 0
                val fraction = match.groupValues[3].let { if (it.isBlank()) 0.0 else "0.$it".toDouble() }
                val text = match.groupValues[4].trim()
                if (text.isNotEmpty()) timed.add(LyricLine(minutes * 60 + seconds + fraction, text))
            } else if (line.isNotBlank() && !line.startsWith("[") && !line.startsWith("{")) {
                plain.add(LyricLine(-1.0, line.trim()))
            }
        }
        return if (timed.isNotEmpty()) timed.sortedBy { it.seconds } else plain
    }

    fun addFiles(files: List<File>): List<Track> = files.mapNotNull { readMetadata(it) }

    fun scanFolder(folder: File): List<Track> {
        if (!folder.isDirectory) return emptyList()
        return folder.walkTopDown()
            .filter { it.isFile && it.extension.lowercase() in AUDIO_EXTENSIONS }
            .mapNotNull { readMetadata(it) }
            .toList()
    }

    fun readMetadata(file: File): Track? {
        if (!file.isFile) return null
        var title = ""
        var artist = ""
        var album = ""
        var durationMs = 0L
        var art: ByteArray? = null
        try {
            val audio = AudioFileIO.read(file)
            val tag = audio.tag
            if (tag != null) {
                title = tag.getFirst(FieldKey.TITLE).orEmpty().trim()
                artist = tag.getFirst(FieldKey.ARTIST).orEmpty().trim()
                album = tag.getFirst(FieldKey.ALBUM).orEmpty().trim()
                art = runCatching { tag.firstArtwork?.binaryData }.getOrNull()
            }
            durationMs = (audio.audioHeader.trackLength * 1000L).coerceAtLeast(0L)
        } catch (_: Throwable) {
            // WAV and some unusual containers have no readable tag; still add the file.
        }
        if (durationMs <= 0) durationMs = probeDurationWithJavax(file)
        if (title.isBlank()) title = file.nameWithoutExtension
        if (artist.isBlank() && title.contains(" - ")) {
            val parts = title.split(" - ", limit = 2)
            artist = parts[0].trim()
            title = parts[1].trim()
        }
        if (artist.isBlank()) artist = "Неизвестный исполнитель"
        val result = Track(file.absolutePath, title, artist, album, durationMs, art)
        if (art != null) saveArtwork(result.path, art)
        return result
    }

    private fun probeDurationWithJavax(file: File): Long {
        return runCatching {
            javax.sound.sampled.AudioSystem.getAudioInputStream(file).use { stream ->
                val frames = stream.frameLength
                val rate = stream.format.sampleRate.toLong()
                if (frames > 0 && rate > 0) frames * 1000L / rate else 0L
            }
        }.getOrDefault(0L)
    }

    private fun artworkFile(path: String): File =
        File(artworkDir, path.hashCode().toUInt().toString(16) + ".art")

    private fun saveArtwork(path: String, bytes: ByteArray) {
        runCatching { artworkFile(path).writeBytes(bytes) }
    }

    private fun loadArtwork(path: String): ByteArray? =
        runCatching { artworkFile(path).takeIf { it.isFile }?.readBytes() }.getOrNull()

    val AUDIO_EXTENSIONS = setOf("mp3", "flac", "wav", "ogg", "m4a", "aac", "opus", "wma")
}
