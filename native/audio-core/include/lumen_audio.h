#ifndef LUMEN_AUDIO_H
#define LUMEN_AUDIO_H

#ifdef _WIN32
#define LUMEN_AUDIO_API __declspec(dllexport)
#else
#define LUMEN_AUDIO_API
#endif

#ifdef __cplusplus
extern "C" {
#endif

/* Native audio core for the Windows desktop shell.
 *
 * The web UI owns layout and queue state; this library owns the real-time
 * output path: WASAPI device, decode, buffer and seek. It intentionally has a
 * tiny C ABI so WebView2's C# host can P/Invoke it without COM or C++ ABI
 * coupling.
 */

LUMEN_AUDIO_API int lumen_audio_init(void);
LUMEN_AUDIO_API int lumen_audio_play_file(const wchar_t* path);
LUMEN_AUDIO_API void lumen_audio_stop(void);
LUMEN_AUDIO_API void lumen_audio_pause(void);
LUMEN_AUDIO_API void lumen_audio_resume(void);
LUMEN_AUDIO_API void lumen_audio_seek(double seconds);
LUMEN_AUDIO_API double lumen_audio_position(void);
LUMEN_AUDIO_API double lumen_audio_duration(void);
/* 0 = stopped, 1 = playing, 2 = paused, -1 = error */
LUMEN_AUDIO_API int lumen_audio_state(void);
LUMEN_AUDIO_API void lumen_audio_set_volume(float volume);
LUMEN_AUDIO_API const wchar_t* lumen_audio_last_error(void);
LUMEN_AUDIO_API void lumen_audio_shutdown(void);

#ifdef __cplusplus
}
#endif

#endif /* LUMEN_AUDIO_H */
