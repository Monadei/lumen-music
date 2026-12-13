package com.lumen.music.ui.search

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.lumen.music.data.repository.SearchRepository
import com.lumen.music.domain.model.Track
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class SearchUiState(
    val query: String = "",
    val isLoading: Boolean = false,
    val results: List<Track> = emptyList(),
    val message: String? = null
)

@HiltViewModel
class SearchViewModel @Inject constructor(
    private val searchRepository: SearchRepository
) : ViewModel() {
    private val _state = MutableStateFlow(SearchUiState())
    val state: StateFlow<SearchUiState> = _state.asStateFlow()

    private var searchJob: Job? = null

    fun onQueryChange(query: String) {
        _state.update { it.copy(query = query) }
        searchJob?.cancel()
        if (query.isBlank()) {
            _state.update { it.copy(results = emptyList(), isLoading = false, message = null) }
            return
        }
        searchJob = viewModelScope.launch {
            delay(220)
            _state.update { it.copy(isLoading = true, message = null) }
            runCatching { searchRepository.search(query) }
                .onSuccess { results ->
                    _state.update { it.copy(results = results, isLoading = false) }
                }
                .onFailure { error ->
                    _state.update {
                        it.copy(
                            isLoading = false,
                            message = "Поиск не удался: ${error.localizedMessage}"
                        )
                    }
                }
        }
    }

    fun retry() {
        val query = _state.value.query
        if (query.isNotBlank()) onQueryChange(query)
    }
}
