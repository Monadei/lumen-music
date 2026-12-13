package com.lumen.music.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.lumen.music.data.local.SettingsRepository
import com.lumen.music.data.repository.LibraryRepository
import com.lumen.music.data.repository.WaveRepository
import com.lumen.music.domain.model.PlaylistSummary
import com.lumen.music.domain.model.Track
import com.lumen.music.domain.model.WaveFamiliarity
import com.lumen.music.domain.model.WaveMood
import com.lumen.music.domain.model.WavePreferences
import com.lumen.music.playback.PlaybackController
import com.lumen.music.playback.PlaybackUiState
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

@HiltViewModel
class MainViewModel @Inject constructor(
    private val library: LibraryRepository,
    private val playbackController: PlaybackController,
    private val settings: SettingsRepository,
    private val waveRepository: WaveRepository
) : ViewModel() {

    val playback: StateFlow<PlaybackUiState> = playbackController.state

    val localTracks = library.localTracks.stateIn(
        viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList()
    )
    val favoriteTracks = library.favoriteTracks.stateIn(
        viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList()
    )
    val favoriteKeys = library.favoriteKeys.stateIn(
        viewModelScope, SharingStarted.WhileSubscribed(5_000), emptySet()
    )
    val historyTracks = library.historyTracks.stateIn(
        viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList()
    )
    val playlists = library.playlists().stateIn(
        viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList()
    )
    val folders = library.folders.stateIn(
        viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList()
    )
    val selectedFolders = library.selectedFolders.stateIn(
        viewModelScope, SharingStarted.WhileSubscribed(5_000), emptySet()
    )
    val wavePreferences = settings.wavePreferences.stateIn(
        viewModelScope, SharingStarted.WhileSubscribed(5_000), WavePreferences()
    )
    val liquidGlass = settings.liquidGlass.stateIn(
        viewModelScope, SharingStarted.WhileSubscribed(5_000), true
    )

    private val _isLoading = MutableStateFlow(true)
    val isLoading: StateFlow<Boolean> = _isLoading.asStateFlow()

    private val _isWaveActive = MutableStateFlow(false)
    val isWaveActive: StateFlow<Boolean> = _isWaveActive.asStateFlow()

    private val _isWaveLoading = MutableStateFlow(false)
    val isWaveLoading: StateFlow<Boolean> = _isWaveLoading.asStateFlow()

    private val _waveMessage = MutableStateFlow<String?>(null)
    val waveMessage: StateFlow<String?> = _waveMessage.asStateFlow()

    private val _isScanning = MutableStateFlow(false)
    val isScanning: StateFlow<Boolean> = _isScanning.asStateFlow()

    private val _scanMessage = MutableStateFlow<String?>(null)
    val scanMessage: StateFlow<String?> = _scanMessage.asStateFlow()

    private var waveRefilling = false
    private var waveJob: Job? = null

    init {
        viewModelScope.launch {
            delay(850)
            _isLoading.value = false
        }
        viewModelScope.launch {
            playback.collect { state ->
                if (_isWaveActive.value && state.queue.isNotEmpty()) {
                    val remaining = state.queue.size - state.currentIndex - 1
                    if (remaining <= 3) refillWave(state)
                }
            }
        }
    }

    fun scanLocal() {
        if (_isScanning.value) return
        viewModelScope.launch {
            _isScanning.value = true
            _scanMessage.value = null
            val result = library.scanLocal()
            _isScanning.value = false
            _scanMessage.value = result.fold(
                { count -> if (count == 0) "Аудиофайлы не найдены" else "Добавлено треков: $count" },
                { "Не удалось прочитать музыку. Проверьте разрешение." }
            )
        }
    }

    fun clearScanMessage() {
        _scanMessage.value = null
    }

    fun clearWaveMessage() {
        _waveMessage.value = null
    }

    fun playTracks(tracks: List<Track>, startIndex: Int = 0) {
        if (tracks.isEmpty()) return
        _isWaveActive.value = false
        playbackController.playQueue(tracks, startIndex)
    }

    fun playTrack(track: Track, queue: List<Track>) {
        _isWaveActive.value = false
        playbackController.playTrack(track, queue.filter { it.isPlayable })
    }

    fun playPlaylist(tracks: List<Track>) {
        if (tracks.isEmpty()) return
        _isWaveActive.value = false
        playbackController.playQueue(tracks)
    }

    fun onLumenTap() {
        if (_isWaveActive.value && !playback.value.hasEnded) {
            playbackController.playPause()
        } else {
            startWave()
        }
    }

    fun startWave() {
        if (_isWaveLoading.value) return
        waveJob?.cancel()
        waveJob = viewModelScope.launch {
            _isWaveLoading.value = true
            _waveMessage.value = null
            val preferences = settings.wavePreferences.first()
            val exclude = playback.value.queue.map { it.key }.toSet()
            runCatching {
                waveRepository.nextBatch(
                    preferences = preferences,
                    exclude = exclude,
                    limit = 24
                )
            }.onSuccess { tracks ->
                if (tracks.isEmpty()) {
                    _waveMessage.value =
                        "Пока не из чего собрать волну. Добавьте музыку в локальную библиотеку."
                } else {
                    _isWaveActive.value = true
                    playbackController.playQueue(tracks)
                }
            }.onFailure {
                _waveMessage.value = "Не удалось собрать волну: ${it.localizedMessage}"
            }
            _isWaveLoading.value = false
        }
    }

    private fun refillWave(state: PlaybackUiState) {
        if (waveRefilling || !_isWaveActive.value) return
        waveRefilling = true
        viewModelScope.launch {
            val exclude = state.queue.map { it.key }.toSet()
            val preferences = settings.wavePreferences.first()
            runCatching {
                waveRepository.nextBatch(preferences, exclude, limit = 16)
            }.onSuccess { tracks ->
                if (tracks.isNotEmpty() && _isWaveActive.value) {
                    playbackController.addToQueue(tracks)
                }
            }
            waveRefilling = false
        }
    }

    fun setWaveMood(mood: WaveMood) {
        viewModelScope.launch { settings.setWaveMood(mood) }
    }

    fun setWaveFamiliarity(familiarity: WaveFamiliarity) {
        viewModelScope.launch { settings.setWaveFamiliarity(familiarity) }
    }

    fun setFolderSelected(folder: String, selected: Boolean) {
        viewModelScope.launch { library.setFolderSelected(folder, selected) }
    }

    fun clearFolders() {
        viewModelScope.launch { library.clearFolderSelection() }
    }

    fun setLiquidGlass(enabled: Boolean) {
        viewModelScope.launch { settings.setLiquidGlass(enabled) }
    }

    suspend fun playlistName(playlistId: Long): String? = library.getPlaylistName(playlistId)

    fun playPause() = playbackController.playPause()
    fun next() = playbackController.next()
    fun previous() = playbackController.previous()
    fun seekTo(positionMs: Long) = playbackController.seekTo(positionMs)
    fun seekToIndex(index: Int) = playbackController.seekToIndex(index)
    fun toggleShuffle() = playbackController.toggleShuffle()
    fun cycleRepeat() = playbackController.cycleRepeat()
    fun clearPlaybackError() = playbackController.clearError()

    fun toggleFavorite(track: Track) {
        viewModelScope.launch { library.toggleFavorite(track) }
    }

    fun createPlaylist(name: String, onCreated: (Long) -> Unit = {}) {
        viewModelScope.launch {
            val id = library.createPlaylist(name)
            onCreated(id)
        }
    }

    fun deletePlaylist(playlistId: Long) {
        viewModelScope.launch { library.deletePlaylist(playlistId) }
    }

    fun addToPlaylist(playlistId: Long, track: Track) {
        viewModelScope.launch { library.addToPlaylist(playlistId, track) }
    }

    fun removeFromPlaylist(playlistId: Long, trackKey: String) {
        viewModelScope.launch { library.removeFromPlaylist(playlistId, trackKey) }
    }

    fun playlistTracks(playlistId: Long) = library.playlistTracks(playlistId)

    fun playlistSummaries(): List<PlaylistSummary> = playlists.value
}
