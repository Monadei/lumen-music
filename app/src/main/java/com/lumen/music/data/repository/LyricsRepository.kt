package com.lumen.music.data.repository

import android.content.ContentUris
import android.content.Context
import android.provider.MediaStore
import com.lumen.music.BuildConfig
import com.lumen.music.data.local.LumenDao
import com.lumen.music.data.local.LyricsEntity
import com.lumen.music.data.remote.LrclibApi
import com.lumen.music.data.remote.LrclibTrackDto
import com.lumen.music.domain.LrcParser
import com.lumen.music.domain.model.LyricLine
import com.lumen.music.domain.model.Lyrics
import com.lumen.music.domain.model.SourceType
import com.lumen.music.domain.model.Track
import dagger.hilt.android.qualifiers.ApplicationContext
import java.io.File
import java.net.URLEncoder
import java.text.Normalizer
import java.util.concurrent.TimeUnit
import javax.inject.Inject
import javax.inject.Singleton
import kotlin.math.abs
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject

@Singleton
class LyricsRepository @Inject constructor(
    @ApplicationContext private val context: Context,
    private val dao: LumenDao,
    private val api: LrclibApi
) {
    suspend fun loadLyrics(track: Track, forceRefresh: Boolean = false): Lyrics? =
        withContext(Dispatchers.IO) {
            val cached = dao.getLyrics(track.key)
            val cachedIsOnline = cached?.source in setOf("LRCLIB", "Apple Music", "lyrics.ovh")
            // Internet results are shown instantly from the cache. Local .lrc files
            // are only a fallback and never block going online first.
            if (!forceRefresh && cachedIsOnline && cached != null) {
                cached.toLyrics()?.let { return@withContext it }
            }

            // 1. LRCLIB: синхронизированный текст — приоритет.
            // 2. Apple Music: страница трека с полным текстом.
            // 3. lyrics.ovh: широкий текстовый резерв.
            val lrclib = fetchFromLrclib(track)
            val apple = if (lrclib?.syncedLyrics.isNullOrBlank()) fetchFromAppleMusic(track) else null
            val ovh = if (lrclib == null && apple == null) fetchFromLyricsOvh(track) else null
            val remote = lrclib ?: apple ?: ovh

            if (remote != null) {
                val entity = LyricsEntity(
                    trackKey = track.key,
                    syncedLyrics = remote.syncedLyrics,
                    plainLyrics = remote.plainLyrics,
                    source = remote.source,
                    offsetMs = cached?.offsetMs ?: 0L
                )
                dao.upsertLyrics(entity)
                entity.toLyrics()?.let { return@withContext it }
            }

            // 4. Свой импортированный .lrc.
            val imported = runCatching { dao.getLyrics(track.key) }.getOrNull()
            // 5. .lrc рядом с аудио — только если интернет не дал результата.
            val sidecar = findSidecarLrc(track)
            if (sidecar != null) {
                val parsed = LrcParser.parse(sidecar)
                val entity = LyricsEntity(
                    trackKey = track.key,
                    syncedLyrics = sidecar.takeIf { parsed.lines.isNotEmpty() },
                    plainLyrics = parsed.plainText,
                    source = "Файл рядом с треком",
                    offsetMs = cached?.offsetMs ?: 0L
                )
                dao.upsertLyrics(entity)
                entity.toLyrics()?.let { return@withContext it }
            }

            return@withContext imported?.toLyrics() ?: cached?.toLyrics()
        }

    suspend fun importLrc(track: Track, content: String): Lyrics {
        val parsed = LrcParser.parse(content)
        val entity = LyricsEntity(
            trackKey = track.key,
            syncedLyrics = if (parsed.lines.isNotEmpty()) content else null,
            plainLyrics = parsed.plainText,
            source = "Свой .lrc",
            offsetMs = dao.getLyrics(track.key)?.offsetMs ?: 0L
        )
        dao.upsertLyrics(entity)
        return entity.toLyrics() ?: Lyrics(track.key, emptyList(), content, "Свой файл")
    }

    suspend fun savePlainLyrics(track: Track, content: String): Lyrics {
        val entity = LyricsEntity(
            trackKey = track.key,
            syncedLyrics = null,
            plainLyrics = content,
            source = "Свой текст",
            offsetMs = dao.getLyrics(track.key)?.offsetMs ?: 0L
        )
        dao.upsertLyrics(entity)
        return entity.toLyrics()!!
    }

    suspend fun updateOffset(trackKey: String, offsetMs: Long) {
        val current = dao.getLyrics(trackKey) ?: return
        dao.upsertLyrics(current.copy(offsetMs = offsetMs))
    }

    suspend fun clear(trackKey: String) {
        dao.deleteLyrics(trackKey)
    }

    private fun findSidecarLrc(track: Track): String? {
        if (track.source != SourceType.LOCAL) return null
        val id = track.sourceId.toLongOrNull() ?: return null
        val uri = ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, id)
        val path = runCatching {
            context.contentResolver.query(
                uri,
                arrayOf(MediaStore.Audio.Media.DATA),
                null,
                null,
                null
            )?.use { cursor ->
                if (cursor.moveToFirst()) cursor.getString(0) else null
            }
        }.getOrNull() ?: return null
        val audio = File(path)
        val parent = audio.parentFile ?: return null
        val base = audio.nameWithoutExtension
        val direct = File(parent, "$base.lrc")
        if (direct.isFile) return runCatching { direct.readText() }.getOrNull()
        return runCatching {
            parent.listFiles()?.firstOrNull {
                it.isFile &&
                    it.extension.equals("lrc", ignoreCase = true) &&
                    it.nameWithoutExtension.equals(base, ignoreCase = true)
            }?.readText()
        }.getOrNull()
    }

    private suspend fun fetchFromLrclib(track: Track): RemoteLyrics? {
        val title = cleanTitle(track.title)
        val artist = cleanArtist(track.artist)
        val album = track.album.trim().takeIf { it.isNotBlank() && it != artist }
        val duration = track.durationMs.takeIf { it > 0 }?.div(1000)

        val queries = buildList {
            add(Query(title, artist, album, duration))
            add(Query(title, artist, null, null))
            if (album != null) add(Query(title, artist, album, null))
            if (artist.isNotBlank()) add(Query(title, "", null, null))
            val raw = track.title.trim()
            if (raw.isNotBlank() && raw != title) {
                add(Query(raw, artist, null, null))
            }
        }.distinct()

        val candidates = LinkedHashMap<String, LrclibTrackDto>()
        var networkFailed = false
        for (query in queries) {
            val response = try {
                api.search(
                    userAgent = "Lumen/${BuildConfig.VERSION_NAME} (Android local music player)",
                    trackName = query.title,
                    artistName = query.artist,
                    albumName = query.album,
                    durationSeconds = query.duration
                )
            } catch (_: Exception) {
                // LRCLIB may be blocked or slow. Don't make the user wait for every query:
                // fall through to Apple Music/lyrics.ovh immediately.
                networkFailed = true
                break
            }

            response.filter { candidate ->
                !candidate.instrumental &&
                    (!candidate.syncedLyrics.isNullOrBlank() || !candidate.plainLyrics.isNullOrBlank())
            }.forEach { candidate ->
                val key = "${candidate.id}:${candidate.trackName}:${candidate.artistName}"
                candidates.putIfAbsent(key, candidate)
            }

            // Хорошее совпадение уже найдено — не тратим лишние запросы.
            if (candidates.values.any { candidateScore(track, title, artist, it) >= 11.5 }) break
        }

        if (candidates.isEmpty() && !networkFailed) {
            try {
                api.searchQuery(
                    userAgent = "Lumen/${BuildConfig.VERSION_NAME} (Android local music player)",
                    query = listOf(title, artist).filter { it.isNotBlank() }.joinToString(" ")
                ).forEach { candidate ->
                    if (!candidate.instrumental &&
                        (!candidate.syncedLyrics.isNullOrBlank() || !candidate.plainLyrics.isNullOrBlank())
                    ) {
                        candidates.putIfAbsent(
                            "${candidate.id}:${candidate.trackName}:${candidate.artistName}",
                            candidate
                        )
                    }
                }
            } catch (_: Exception) {
                networkFailed = true
            }
        }

        val best = candidates.values.maxByOrNull { candidateScore(track, title, artist, it) }
            ?.takeIf { candidateScore(track, title, artist, it) >= 2.5 }
            ?: return null
        return RemoteLyrics(
            syncedLyrics = best.syncedLyrics,
            plainLyrics = best.plainLyrics,
            source = "LRCLIB"
        )
    }

    private val httpClient: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .connectTimeout(8, TimeUnit.SECONDS)
            .readTimeout(12, TimeUnit.SECONDS)
            .followRedirects(true)
            .build()
    }

    private val appleLyricsRegex = Regex(
        """"lyrics"\s*:\s*\{[^{}]*?"text"\s*:\s*"((?:[^"\\]|\\.)*)"""",
        RegexOption.DOT_MATCHES_ALL
    )

    private fun fetchFromAppleMusic(track: Track): RemoteLyrics? {
        val title = cleanTitle(track.title)
        val artist = cleanArtist(track.artist)
        val term = listOf(artist, title).filter { it.isNotBlank() }.joinToString(" ")
        if (term.isBlank()) return null
        val searchUrl = """https://itunes.apple.com/search?term=${enc(term)}&entity=song&limit=10&country=US"""
        val searchBody = runCatching {
            httpClient.newCall(
                Request.Builder()
                    .url(searchUrl)
                    .header("User-Agent", "Lumen/${BuildConfig.VERSION_NAME} (Android local music player)")
                    .build()
            ).execute().use { response ->
                if (!response.isSuccessful) return null
                response.body?.string()
            }
        }.getOrNull() ?: return null

        val results = runCatching {
            JSONObject(searchBody).optJSONArray("results")
        }.getOrNull() ?: return null

        data class ItunesCandidate(
            val name: String,
            val artist: String,
            val durationMs: Long,
            val url: String,
            val score: Double
        )

        val wantedTitle = normalize(title)
        val wantedArtist = normalize(artist)
        val candidates = buildList {
            for (index in 0 until results.length()) {
                val item = results.optJSONObject(index) ?: continue
                val name = item.optString("trackName").trim()
                val itemArtist = item.optString("artistName").trim()
                val url = item.optString("trackViewUrl").trim()
                if (name.isBlank() || url.isBlank()) continue
                val normalizedName = normalize(name)
                val normalizedArtist = normalize(itemArtist)
                var score = 0.0
                if (normalizedName == wantedTitle) score += 6.0
                else if (normalizedName.contains(wantedTitle) || wantedTitle.contains(normalizedName)) score += 3.0
                if (wantedArtist.isNotBlank()) {
                    if (normalizedArtist == wantedArtist) score += 5.0
                    else if (normalizedArtist.contains(wantedArtist) || wantedArtist.contains(normalizedArtist)) score += 2.0
                }
                val duration = item.optLong("trackTimeMillis", 0L)
                if (track.durationMs > 0 && duration > 0) {
                    val diff = abs(duration - track.durationMs)
                    if (diff < 2_000) score += 3.0
                    else if (diff < 8_000) score += 1.5
                    else if (diff > 45_000) score -= 2.0
                }
                if (score >= 2.5) {
                    add(ItunesCandidate(name, itemArtist, duration, url, score))
                }
            }
        }.sortedByDescending { it.score }.take(3)

        for (candidate in candidates) {
            val html = runCatching {
                httpClient.newCall(
                    Request.Builder()
                        .url(candidate.url)
                        .header(
                            "User-Agent",
                            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"
                        )
                        .header("Accept-Language", "en-US,en;q=0.8,ru;q=0.6")
                        .build()
                ).execute().use { response ->
                    if (!response.isSuccessful) return@use null
                    response.body?.string()
                }
            }.getOrNull() ?: continue

            val decoded = appleLyricsRegex.findAll(html)
                .map { decodeJsonString(it.groupValues[1]) }
                .map { it.replace("\r\n", "\n").replace('\r', '\n').trim() }
                .filter { it.length >= 40 }
                .maxByOrNull { it.length }
                ?: continue
            return RemoteLyrics(
                syncedLyrics = null,
                plainLyrics = decoded,
                source = "Apple Music"
            )
        }
        return null
    }

    private fun fetchFromLyricsOvh(track: Track): RemoteLyrics? {
        val artist = cleanArtist(track.artist)
        val title = cleanTitle(track.title)
        if (artist.isBlank() || title.isBlank()) return null
        val url = """https://api.lyrics.ovh/v1/${enc(artist)}/${enc(title)}"""
        val body = runCatching {
            httpClient.newCall(
                Request.Builder()
                    .url(url)
                    .header("User-Agent", "Lumen/${BuildConfig.VERSION_NAME}")
                    .build()
            ).execute().use { response ->
                if (!response.isSuccessful) return null
                response.body?.string()
            }
        }.getOrNull() ?: return null
        val text = runCatching {
            JSONObject(body).optString("lyrics")
        }.getOrNull()?.trim().orEmpty()
        if (text.length < 20) return null
        return RemoteLyrics(
            syncedLyrics = null,
            plainLyrics = text,
            source = "lyrics.ovh"
        )
    }

    private fun decodeJsonString(raw: String): String {
        return runCatching {
            org.json.JSONTokener("\"$raw\"").nextValue() as String
        }.getOrElse {
            raw.replace("\\n", "\n").replace("\\r", "\r").replace("\\t", "\t")
                .replace("\\\"", "\"").replace("\\\\", "\\")
        }
    }

    private data class RemoteLyrics(
        val syncedLyrics: String?,
        val plainLyrics: String?,
        val source: String
    )

    private fun candidateScore(
        track: Track,
        cleanTitle: String,
        cleanArtist: String,
        candidate: LrclibTrackDto
    ): Double {
        val wantedTitle = normalize(cleanTitle)
        val candidateTitle = normalize(candidate.trackName)
        val wantedArtist = normalize(cleanArtist)
        val candidateArtist = normalize(candidate.artistName)
        var score = 0.0

        score += when {
            candidateTitle == wantedTitle -> 6.0
            candidateTitle.contains(wantedTitle) || wantedTitle.contains(candidateTitle) -> 2.0
            else -> 0.0
        }
        score += when {
            wantedArtist.isBlank() -> 0.0
            candidateArtist == wantedArtist -> 5.0
            candidateArtist.contains(wantedArtist) || wantedArtist.contains(candidateArtist) -> 2.0
            else -> 0.0
        }
        if (!candidate.syncedLyrics.isNullOrBlank()) score += 2.5

        if (track.durationMs > 0 && candidate.duration > 0) {
            val diffMs = abs(candidate.duration * 1000.0 - track.durationMs)
            score += when {
                diffMs < 1_500 -> 3.0
                diffMs < 4_000 -> 2.0
                diffMs < 10_000 -> 0.8
                diffMs > 30_000 -> -1.0
                else -> 0.0
            }
        }
        return score
    }

    private fun cleanTitle(title: String): String =
        title.replace(
            Regex(
                """\s*[\(\[].*?(remaster|remastered|live|version|edit|feat|ft|with|prod)\.?.*?[\)\]]""",
                RegexOption.IGNORE_CASE
            ),
            ""
        )
            .replace(
                Regex("""\s*-\s*(remaster(ed)?|live|radio edit|acoustic|demo).*$""", RegexOption.IGNORE_CASE),
                ""
            )
            .replace(Regex("""\s+(feat\.?|ft\.?|при уч\.?)\s+.*$""", RegexOption.IGNORE_CASE), "")
            .trim()
            .ifBlank { title }

    private fun enc(value: String): String =
        URLEncoder.encode(value, Charsets.UTF_8.name())

    private fun cleanArtist(artist: String): String =
        artist.split(",", "&", " feat", " feat.", " ft", " ft.", " x ", " × ")
            .firstOrNull()
            ?.trim()
            .orEmpty()
            .ifBlank { artist.trim() }

    private fun normalize(value: String): String =
        Normalizer.normalize(value.lowercase(), Normalizer.Form.NFD)
            .replace(Regex("""\p{Mn}+"""), "")
            .replace(Regex("""[^\p{L}\p{N}]+"""), " ")
            .trim()

    private data class Query(
        val title: String,
        val artist: String,
        val album: String?,
        val duration: Long?
    )

    private fun LyricsEntity.toLyrics(): Lyrics? {
        val synced = syncedLyrics
        if (!synced.isNullOrBlank()) {
            val parsed = LrcParser.parse(synced)
            if (parsed.lines.isNotEmpty()) {
                return Lyrics(
                    trackKey = trackKey,
                    lines = parsed.lines,
                    plainText = null,
                    source = source,
                    offsetMs = offsetMs
                )
            }
        }
        if (!plainLyrics.isNullOrBlank()) {
            return Lyrics(
                trackKey = trackKey,
                lines = emptyList(),
                plainText = plainLyrics,
                source = source,
                offsetMs = offsetMs
            )
        }
        return null
    }

    fun activeLineIndex(lines: List<LyricLine>, positionMs: Long, offsetMs: Long): Int {
        if (lines.isEmpty()) return -1
        val target = positionMs - offsetMs
        var current = -1
        for (index in lines.indices) {
            if (lines[index].timeMs <= target) current = index else break
        }
        return current
    }
}
