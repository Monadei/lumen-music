# Lumen 1.7.0

**Lumen** — локальный музыкальный плеер. В репозитории две рабочие версии:

- **Android** — мобильный Lumen;
- **Windows** — отдельный нативный клиент на Kotlin + Compose Desktop
  с аудиодвижком WASAPI/miniaudio.

## Скачать

| Файл | Что это | Размер | SHA-256 |
| --- | --- | ---: | --- |
| [Lumen-1.7.0.apk](https://github.com/Monadei/lumen-music/releases/download/v1.7.0/Lumen-1.7.0.apk) | Lumen для Android 8.0+ | 34,7 МБ | `fb63bf79e593aa3c7cacf87ee4722ef7f456c7d33e9cf4e08fc4ab2e9317f457` |
| [Lumen-1.7.0-Windows-portable.zip](https://github.com/Monadei/lumen-music/releases/download/v1.7.0/Lumen-1.7.0-Windows-portable.zip) | Lumen для Windows, portable | 93,3 МБ | `16216af0f00798ae5fb03d590140cf9629b47102f3e4570cff3f58c5f625b274` |

Иконка — фирменная Lumen-звезда. Имя приложения — **Lumen**, версия — **1.7.0**.

## Android

Lumen Android: локальная библиотека, Hi-Res, теги, тексты, эквалайзер,
Liquid Glass, Songs / Albums / Artists / Library, поиск, фоновое
воспроизведение.

Исходники: [`apps/lumen-android`](apps/lumen-android).

## Windows

Нативный клиент, не WebView и не Android-эмулятор:

- локальная библиотека, импорт файлов и папок;
- MP3, FLAC, WAV, OGG, M4A;
- теги и обложки, встроенный редактор тегов;
- тексты песен: встроенные и sidecar `.lrc` с подсветкой строки;
- избранное и плейлисты;
- Треки / Альбомы / Артисты / Медиатека, поиск;
- мини-плеер и полноэкранный плеер;
- звук через нативный WASAPI/miniaudio.

Запуск: распаковать `Lumen-1.7.0-Windows-portable.zip` и открыть `Lumen.exe`.
Данные библиотеки хранятся в `%APPDATA%\Lumen`.

Исходники: [`apps/lumen-pc`](apps/lumen-pc).

### Что ещё переносится на Windows

Эквалайзер/аудиоэффекты, темы оформления и медиаклавиши. Это следующий этап
развития PC-клиента.

## Лицензия

Android-часть распространяется под **GPL-3.0**. Полный текст — [`LICENSE`](LICENSE),
сведения об авторах — [`NOTICE`](apps/lumen-android/NOTICE).
