package com.lumen.music.data.local

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.core.stringSetPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.lumen.music.domain.model.WaveFamiliarity
import com.lumen.music.domain.model.WaveMood
import com.lumen.music.domain.model.WavePreferences
import dagger.hilt.android.qualifiers.ApplicationContext
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map

private val Context.settingsDataStore by preferencesDataStore(name = "lumen_settings")

@Singleton
class SettingsRepository @Inject constructor(
    @ApplicationContext private val context: Context
) {
    private object Keys {
        val mood = stringPreferencesKey("wave_mood")
        val familiarity = stringPreferencesKey("wave_familiarity")
        val folders = stringSetPreferencesKey("selected_folders")
        val liquidGlass = booleanPreferencesKey("liquid_glass")
    }

    val wavePreferences: Flow<WavePreferences> =
        context.settingsDataStore.data.map { prefs ->
            WavePreferences(
                mood = runCatching { WaveMood.valueOf(prefs[Keys.mood] ?: "") }
                    .getOrDefault(WaveMood.CALM),
                familiarity = runCatching {
                    WaveFamiliarity.valueOf(prefs[Keys.familiarity] ?: "")
                }.getOrDefault(WaveFamiliarity.FAMILIAR)
            )
        }

    val selectedFolders: Flow<Set<String>> =
        context.settingsDataStore.data.map { it[Keys.folders].orEmpty() }

    val liquidGlass: Flow<Boolean> =
        context.settingsDataStore.data.map { it[Keys.liquidGlass] ?: true }

    suspend fun setWavePreferences(preferences: WavePreferences) {
        context.settingsDataStore.edit {
            it[Keys.mood] = preferences.mood.name
            it[Keys.familiarity] = preferences.familiarity.name
        }
    }

    suspend fun setWaveMood(mood: WaveMood) {
        val current = wavePreferences.first()
        setWavePreferences(current.copy(mood = mood))
    }

    suspend fun setWaveFamiliarity(familiarity: WaveFamiliarity) {
        val current = wavePreferences.first()
        setWavePreferences(current.copy(familiarity = familiarity))
    }

    suspend fun setFolderSelected(folder: String, selected: Boolean) {
        context.settingsDataStore.edit { prefs ->
            val current = prefs[Keys.folders].orEmpty().toMutableSet()
            if (selected) current.add(folder) else current.remove(folder)
            prefs[Keys.folders] = current
        }
    }

    suspend fun clearFolderSelection() {
        context.settingsDataStore.edit { prefs ->
            prefs.remove(Keys.folders)
        }
    }

    suspend fun setLiquidGlass(enabled: Boolean) {
        context.settingsDataStore.edit { prefs ->
            prefs[Keys.liquidGlass] = enabled
        }
    }
}
