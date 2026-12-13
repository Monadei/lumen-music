package com.lumen.music.playback

import android.content.ComponentName
import android.content.Context
import android.net.Uri
import androidx.core.content.ContextCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.lumen.music.data.repository.LibraryRepository
import com.lumen.music.domain.model.SourceType
import com.lumen.music.domain.model.Track
import dagger.hilt.android.qualifiers.ApplicationContext
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

data class PlaybackUiState(
    val connected: Boolean = false,
    val isPlaying: Boolean = false,
    val isBuffering: Boolean = false,
    val hasEnded: Boolean = false,
    val currentTrack: Track? = null,
    val queue: List<Track> = emptyList(),
    val currentIndex: Int = 0,
    val positionMs: Long = 0L,
    val durationMs: Long = 0L,
    val shuffle: Boolean = false,
    val repeatMode: Int = Player.REPEAT_MODE_OFF,
    val error: String? = null
)

@Singleton
class PlaybackController @Inject constructor(
    @ApplicationContext private val context: Context,
    private val library: LibraryRepository
) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val knownTracks = linkedMapOf<String, Track>()
    private var controller: MediaController? = null
    private var progressJob: Job? = null
    private var lastTrackKey: String? = null
    private var lastPositionMs: Long = 0L
    private var lastDurationMs: Long = 0L

    private val _state = MutableStateFlow(PlaybackUiState())
    val state: StateFlow<PlaybackUiState> = _state.asStateFlow()

    init {
        connect()
    }

    private fun connect() {
        val token = SessionToken(
            context,
            ComponentName(context, LumenPlaybackService::class.java)
        )
        val future = MediaController.Builder(context, token).buildAsync()
        future.addListener({
            runCatching { future.get() }
                .onSuccess { mediaController ->
                    controller = mediaController
                    mediaController.addListener(listener)
                    refreshState()
                    startProgressUpdates()
                }
                .onFailure {
                    _state.value = _state.value.copy(
                        error = "Не удалось подключиться к плееру"
                    )
                }
        }, ContextCompat.getMainExecutor(context))
    }

    private val listener = object : Player.Listener {
        override fun onEvents(player: Player, events: Player.Events) {
            refreshState()
        }

        override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
            recordHistoryForPreviousItem()
            mediaItem?.let { rememberTrack(it) }
            refreshState()
        }

        override fun onIsPlayingChanged(isPlaying: Boolean) {
            refreshState()
        }

        override fun onPlaybackStateChanged(playbackState: Int) {
            if (playbackState == Player.STATE_ENDED) {
                lastTrackKey?.let { key ->
                    scope.launch { library.markHistoryCompleted(key, true) }
                }
            }
            refreshState()
        }

        override fun onPlayerError(error: PlaybackException) {
            _state.value = _state.value.copy(
                error = error.localizedMessage ?: "Ошибка воспроизведения"
            )
        }
    }

    private fun recordHistoryForPreviousItem() {
        val previousKey = lastTrackKey ?: return
        if (previousKey == lastTrackKey && lastDurationMs <= 0) return
        val completed = lastDurationMs > 0 && lastPositionMs >= lastDurationMs * 0.8
        scope.launch {
            library.markHistoryCompleted(previousKey, completed)
            val nextKey = controller?.currentMediaItem?.mediaId
            if (nextKey != null && nextKey != previousKey) {
                library.recordHistory(nextKey, false)
            }
        }
    }

    fun playQueue(tracks: List<Track>, startIndex: Int = 0, startPlaying: Boolean = true) {
        val playable = tracks.filter { it.isPlayable && !it.playbackUri.isNullOrBlank() }
        if (playable.isEmpty()) {
            _state.value = _state.value.copy(error = "В этой подборке нет воспроизводимых треков")
            return
        }
        val safeIndex = startIndex.coerceIn(0, playable.lastIndex)
        playable.forEach { knownTracks[it.key] = it }
        val items = playable.mapNotNull { it.toMediaItem() }
        if (items.isEmpty()) {
            _state.value = _state.value.copy(error = "Не удалось подготовить очередь")
            return
        }
        val mediaController = controller ?: run {
            _state.value = _state.value.copy(error = "Плеер ещё загружается")
            return
        }
        mediaController.setMediaItems(items, safeIndex, 0L)
        mediaController.prepare()
        mediaController.playWhenReady = startPlaying
        val first = playable.getOrNull(safeIndex)
        if (first != null) {
            lastTrackKey = first.key
            lastPositionMs = 0L
            lastDurationMs = first.durationMs
            scope.launch { library.recordHistory(first.key, false) }
        }
        refreshState()
    }

    fun playTrack(track: Track, queue: List<Track> = listOf(track)) {
        val index = queue.indexOfFirst { it.key == track.key }.coerceAtLeast(0)
        playQueue(queue, index)
    }

    fun addToQueue(tracks: List<Track>) {
        val mediaController = controller ?: return
        val playable = tracks.filter { it.isPlayable && !it.playbackUri.isNullOrBlank() }
        playable.forEach { knownTracks[it.key] = it }
        mediaController.addMediaItems(playable.mapNotNull { it.toMediaItem() })
        refreshState()
    }

    fun playPause() {
        val mediaController = controller ?: return
        if (mediaController.isPlaying) mediaController.pause()
        else if (mediaController.mediaItemCount > 0) mediaController.play()
    }

    fun play() {
        controller?.play()
    }

    fun pause() {
        controller?.pause()
    }

    fun next() {
        val mediaController = controller ?: return
        if (mediaController.hasNextMediaItem()) mediaController.seekToNextMediaItem()
    }

    fun previous() {
        val mediaController = controller ?: return
        if (mediaController.currentPosition > 4_000L) {
            mediaController.seekTo(0)
        } else if (mediaController.hasPreviousMediaItem()) {
            mediaController.seekToPreviousMediaItem()
        } else {
            mediaController.seekTo(0)
        }
    }

    fun seekTo(positionMs: Long) {
        controller?.seekTo(positionMs.coerceAtLeast(0))
    }

    fun seekToIndex(index: Int) {
        controller?.seekToDefaultPosition(index.coerceIn(0, (controller?.mediaItemCount ?: 1) - 1))
    }

    fun toggleShuffle() {
        val mediaController = controller ?: return
        mediaController.shuffleModeEnabled = !mediaController.shuffleModeEnabled
    }

    fun cycleRepeat() {
        val mediaController = controller ?: return
        mediaController.repeatMode = when (mediaController.repeatMode) {
            Player.REPEAT_MODE_OFF -> Player.REPEAT_MODE_ALL
            Player.REPEAT_MODE_ALL -> Player.REPEAT_MODE_ONE
            else -> Player.REPEAT_MODE_OFF
        }
    }

    fun clearError() {
        _state.value = _state.value.copy(error = null)
    }

    private fun refreshState() {
        val mediaController = controller
        if (mediaController == null) {
            _state.value = _state.value.copy(connected = false)
            return
        }
        val queue = buildList {
            for (index in 0 until mediaController.mediaItemCount) {
                val item = mediaController.getMediaItemAt(index)
                add(rememberTrack(item))
            }
        }
        val currentItem = mediaController.currentMediaItem
        val currentTrack = currentItem?.let { rememberTrack(it) }
        val position = runCatching { mediaController.currentPosition }.getOrDefault(0L)
        val duration = runCatching { mediaController.duration }
            .getOrDefault(-1L)
            .takeIf { it > 0 }
            ?: currentTrack?.durationMs
            ?: 0L
        lastPositionMs = position
        lastDurationMs = duration
        if (currentTrack != null) lastTrackKey = currentTrack.key
        _state.value = PlaybackUiState(
            connected = true,
            isPlaying = mediaController.isPlaying,
            isBuffering = mediaController.playbackState == Player.STATE_BUFFERING,
            hasEnded = mediaController.playbackState == Player.STATE_ENDED,
            currentTrack = currentTrack,
            queue = queue,
            currentIndex = mediaController.currentMediaItemIndex.coerceAtLeast(0),
            positionMs = position,
            durationMs = duration,
            shuffle = mediaController.shuffleModeEnabled,
            repeatMode = mediaController.repeatMode,
            error = _state.value.error
        )
    }

    private fun startProgressUpdates() {
        if (progressJob?.isActive == true) return
        progressJob = scope.launch {
            while (true) {
                delay(500)
                val mediaController = controller ?: continue
                val position = runCatching { mediaController.currentPosition }.getOrDefault(0L)
                if (position != _state.value.positionMs) {
                    lastPositionMs = position
                    _state.value = _state.value.copy(positionMs = position)
                }
            }
        }
    }

    private fun rememberTrack(item: MediaItem): Track {
        knownTracks[item.mediaId]?.let { return it }
        val key = item.mediaId
        val source = SourceType.entries.firstOrNull {
            key.startsWith("${it.name.lowercase()}:")
        } ?: SourceType.LOCAL
        val track = Track(
            key = key,
            source = source,
            sourceId = key.substringAfter(':', key),
            title = item.mediaMetadata.title?.toString().orEmpty().ifBlank { "Без названия" },
            artist = item.mediaMetadata.artist?.toString().orEmpty().ifBlank { "Неизвестный артист" },
            album = item.mediaMetadata.albumTitle?.toString().orEmpty(),
            durationMs = item.mediaMetadata.durationMs ?: 0L,
            artworkUri = item.mediaMetadata.artworkUri?.toString(),
            streamUri = item.localConfiguration?.uri?.toString(),
            localUri = if (source == SourceType.LOCAL) item.localConfiguration?.uri?.toString() else null
        )
        knownTracks[key] = track
        return track
    }

    private fun Track.toMediaItem(): MediaItem? {
        val uri = playbackUri ?: return null
        val metadataBuilder = MediaMetadata.Builder()
            .setTitle(title)
            .setArtist(artist)
            .setAlbumTitle(album)
            .setDurationMs(durationMs.takeIf { it > 0 })
        artworkUri?.let { metadataBuilder.setArtworkUri(Uri.parse(it)) }
        return MediaItem.Builder()
            .setMediaId(key)
            .setUri(uri)
            .setMediaMetadata(metadataBuilder.build())
            .build()
    }
}
