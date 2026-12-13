package com.lumen.music.ui.player

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.lumen.music.data.repository.LibraryRepository
import com.lumen.music.data.repository.LyricsRepository
import com.lumen.music.domain.model.Lyrics
import com.lumen.music.domain.model.Track
import com.lumen.music.playback.PlaybackController
import com.lumen.music.playback.PlaybackUiState
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class PlayerUiState(
    val track: Track? = null,
    val isFavorite: Boolean = false,
    val lyrics: Lyrics? = null,
    val isLoadingLyrics: Boolean = false,
    val lyricsError: String? = null
)

@HiltViewModel
class PlayerViewModel @Inject constructor(
    private val playbackController: PlaybackController,
    private val lyricsRepository: LyricsRepository,
    private val library: LibraryRepository
) : ViewModel() {

    val playback: StateFlow<PlaybackUiState> = playbackController.state

    private val _uiState = MutableStateFlow(PlayerUiState())
    val uiState: StateFlow<PlayerUiState> = _uiState.asStateFlow()

    private var lyricsJob: Job? = null
    private var favoriteJob: Job? = null

    init {
        viewModelScope.launch {
            playbackController.state
                .map { it.currentTrack }
                .distinctUntilChanged { old, new -> old?.key == new?.key }
                .collect { track ->
                    favoriteJob?.cancel()
                    lyricsJob?.cancel()
                    _uiState.value = PlayerUiState(
                        track = track,
                        isLoadingLyrics = track != null
                    )
                    if (track != null) {
                        favoriteJob = viewModelScope.launch {
                            library.observeIsFavorite(track.key)
                                .distinctUntilChanged()
                                .collect { favorite ->
                                    if (_uiState.value.track?.key == track.key) {
                                        _uiState.update { it.copy(isFavorite = favorite) }
                                    }
                                }
                        }
                        loadLyrics(track)
                    }
                }
        }
    }

    private fun loadLyrics(track: Track, force: Boolean = false) {
        lyricsJob?.cancel()
        lyricsJob = viewModelScope.launch {
            _uiState.update {
                it.copy(isLoadingLyrics = true, lyricsError = null)
            }
            runCatching { lyricsRepository.loadLyrics(track, force) }
                .onSuccess { lyrics ->
                    if (_uiState.value.track?.key == track.key) {
                        _uiState.update {
                            it.copy(lyrics = lyrics, isLoadingLyrics = false)
                        }
                    }
                }
                .onFailure { error ->
                    if (_uiState.value.track?.key == track.key) {
                        _uiState.update {
                            it.copy(
                                isLoadingLyrics = false,
                                lyricsError = error.localizedMessage ?: "Текст не загрузился"
                            )
                        }
                    }
                }
        }
    }

    fun retryLyrics() {
        currentTrack()?.let { loadLyrics(it, force = true) }
    }

    fun shiftLyrics(deltaMs: Long) {
        val lyrics = _uiState.value.lyrics ?: return
        val track = currentTrack() ?: return
        val newOffset = (lyrics.offsetMs + deltaMs).coerceIn(-15_000L, 15_000L)
        _uiState.update { it.copy(lyrics = lyrics.copy(offsetMs = newOffset)) }
        viewModelScope.launch {
            lyricsRepository.updateOffset(track.key, newOffset)
        }
    }

    fun importLrc(content: String) {
        val track = currentTrack() ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(isLoadingLyrics = true, lyricsError = null) }
            runCatching { lyricsRepository.importLrc(track, content) }
                .onSuccess { lyrics ->
                    if (_uiState.value.track?.key == track.key) {
                        _uiState.update {
                            it.copy(lyrics = lyrics, isLoadingLyrics = false)
                        }
                    }
                }
                .onFailure { error ->
                    _uiState.update {
                        it.copy(
                            isLoadingLyrics = false,
                            lyricsError = error.localizedMessage
                        )
                    }
                }
        }
    }

    fun toggleFavorite() {
        currentTrack()?.let { track ->
            viewModelScope.launch { library.toggleFavorite(track) }
        }
    }

    fun reportImportError(message: String) {
        _uiState.update { it.copy(isLoadingLyrics = false, lyricsError = message) }
    }

    private fun currentTrack(): Track? = _uiState.value.track ?: playback.value.currentTrack

    fun seekToLyricLine(timeMs: Long) {
        val offset = _uiState.value.lyrics?.offsetMs ?: 0L
        playbackController.seekTo((timeMs + offset).coerceAtLeast(0L))
    }

    fun playPause() = playbackController.playPause()
    fun next() = playbackController.next()
    fun previous() = playbackController.previous()
    fun seekTo(positionMs: Long) = playbackController.seekTo(positionMs)
    fun seekToIndex(index: Int) = playbackController.seekToIndex(index)
    fun toggleShuffle() = playbackController.toggleShuffle()
    fun cycleRepeat() = playbackController.cycleRepeat()
}
