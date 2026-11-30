#define MINIAUDIO_IMPLEMENTATION
#include "miniaudio.h"

#include "lumen_audio.h"

#include <mutex>
#include <string>
#include <vector>
#include <codecvt>
#include <locale>

namespace {

std::recursive_mutex g_lock;
ma_engine g_engine{};
ma_sound g_sound{};
bool g_engineReady = false;
bool g_loaded = false;
bool g_paused = false;
float g_volume = 1.0f;
std::wstring g_lastError;

std::string utf8(const wchar_t* value) {
    if (value == nullptr) return {};
#ifdef _WIN32
    int size = WideCharToMultiByte(CP_UTF8, 0, value, -1, nullptr, 0, nullptr, nullptr);
    if (size <= 1) return {};
    std::string result(static_cast<size_t>(size - 1), '\0');
    WideCharToMultiByte(CP_UTF8, 0, value, -1, &result[0], size, nullptr, nullptr);
    return result;
#else
    try {
        std::wstring_convert<std::codecvt_utf8<wchar_t>> converter;
        return converter.to_bytes(value);
    } catch (...) {
        return {};
    }
#endif
}

void setError(const wchar_t* text) {
    g_lastError = text == nullptr ? L"" : text;
}

void unloadLocked() {
    if (g_loaded) {
        ma_sound_uninit(&g_sound);
        g_loaded = false;
    }
    g_paused = false;
}

}  // namespace

extern "C" {

int lumen_audio_init(void) {
    std::lock_guard<std::recursive_mutex> guard(g_lock);
    if (g_engineReady) return 0;
    ma_engine_config config = ma_engine_config_init();
    config.noAutoStart = MA_FALSE;
    if (ma_engine_init(&config, &g_engine) != MA_SUCCESS) {
        setError(L"WASAPI audio device is unavailable");
        return -1;
    }
    g_engineReady = true;
    g_lastError.clear();
    return 0;
}

int lumen_audio_play_file(const wchar_t* path) {
    std::lock_guard<std::recursive_mutex> guard(g_lock);
    if (path == nullptr || path[0] == L'\0') {
        setError(L"Empty audio path");
        return -1;
    }
    if (!g_engineReady && lumen_audio_init() != 0) return -1;
    unloadLocked();

    const std::string file = utf8(path);
    ma_result result = ma_sound_init_from_file(
        &g_engine, file.c_str(),
        MA_SOUND_FLAG_STREAM | MA_SOUND_FLAG_NO_SPATIALIZATION,
        nullptr, nullptr, &g_sound);
    if (result != MA_SUCCESS) {
        setError(L"Unsupported or unreadable audio file");
        return static_cast<int>(result);
    }
    g_loaded = true;
    g_paused = false;
    ma_sound_set_volume(&g_sound, g_volume);
    if (ma_sound_start(&g_sound) != MA_SUCCESS) {
        setError(L"Could not start native playback");
        unloadLocked();
        return -1;
    }
    g_lastError.clear();
    return 0;
}

void lumen_audio_stop(void) {
    std::lock_guard<std::recursive_mutex> guard(g_lock);
    unloadLocked();
}

void lumen_audio_pause(void) {
    std::lock_guard<std::recursive_mutex> guard(g_lock);
    if (!g_loaded) return;
    ma_sound_stop(&g_sound);
    g_paused = true;
}

void lumen_audio_resume(void) {
    std::lock_guard<std::recursive_mutex> guard(g_lock);
    if (!g_loaded) return;
    ma_sound_start(&g_sound);
    g_paused = false;
}

void lumen_audio_seek(double seconds) {
    std::lock_guard<std::recursive_mutex> guard(g_lock);
    if (!g_loaded) return;
    ma_sound_seek_to_second(&g_sound, static_cast<float>(seconds < 0.0 ? 0.0 : seconds));
}

double lumen_audio_position(void) {
    std::lock_guard<std::recursive_mutex> guard(g_lock);
    if (!g_loaded) return 0.0;
    float position = 0.0f;
    if (ma_sound_get_cursor_in_seconds(&g_sound, &position) != MA_SUCCESS) return 0.0;
    return static_cast<double>(position);
}

double lumen_audio_duration(void) {
    std::lock_guard<std::recursive_mutex> guard(g_lock);
    if (!g_loaded) return 0.0;
    float length = 0.0f;
    if (ma_sound_get_length_in_seconds(&g_sound, &length) != MA_SUCCESS) return 0.0;
    return static_cast<double>(length);
}

int lumen_audio_state(void) {
    std::lock_guard<std::recursive_mutex> guard(g_lock);
    if (!g_loaded) return 0;
    if (g_paused) return 2;
    return ma_sound_is_playing(&g_sound) ? 1 : 0;
}

void lumen_audio_set_volume(float volume) {
    std::lock_guard<std::recursive_mutex> guard(g_lock);
    if (volume < 0.0f) volume = 0.0f;
    if (volume > 1.0f) volume = 1.0f;
    g_volume = volume;
    if (g_loaded) ma_sound_set_volume(&g_sound, g_volume);
}

const wchar_t* lumen_audio_last_error(void) {
    return g_lastError.c_str();
}

void lumen_audio_shutdown(void) {
    std::lock_guard<std::recursive_mutex> guard(g_lock);
    unloadLocked();
    if (g_engineReady) {
        ma_engine_uninit(&g_engine);
        g_engineReady = false;
    }
}

}  // extern "C"
