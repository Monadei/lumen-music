# LumenAudioCore

Нативный аудиодвижок Windows-клиента. Интерфейс остаётся в WebView2
(JavaScript/HTML/CSS), а реальное воспроизведение, декодирование, буфер и
WASAPI-вывод выполняет C++.

## Сборка

```powershell
# MinGW-w64 (w64devkit)
g++ -std=c++17 -O2 -DNDEBUG -shared -static-libgcc -static-libstdc++ `
  -I include -I third_party src/audio_core.cpp `
  -o LumenAudio.dll -lole32 -lwinmm -luuid -lshlwapi
```

Или CMake:

```powershell
cmake -S . -B build
cmake --build build --config Release
```

## API

`include/lumen_audio.h` — C ABI, чтобы C#-хост WebView2 мог вызывать движок
через P/Invoke без COM и C++ ABI.

- `lumen_audio_init`
- `lumen_audio_play_file`
- `lumen_audio_pause` / `resume` / `stop`
- `lumen_audio_seek`
- `lumen_audio_position` / `duration`
- `lumen_audio_state`
- `lumen_audio_set_volume`
- `lumen_audio_shutdown`

## Интеграция

`tools/pc/NativeAudio.cs` — COM-visible host object `lumenAudio` внутри
WebView2. JS вызывает:

```js
await window.chrome.webview.hostObjects.lumenAudio.Play("assets/audio/night-transit.wav");
```

Сейчас это отдельный нативный путь, который можно проверить в
**Настройки → Звук и управление → Нативный звук C++**. Следующий этап —
перевести на него локальные треки и офлайн-кэш, оставив HLS в web-слое.

## Зависимости

`third_party/miniaudio.h` — public domain / MIT-0, декодирование WAV, MP3,
FLAC и WASAPI-вывод. Лицензия заголовка находится в самом файле.
