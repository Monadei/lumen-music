# Lumen 1.7.0

**Lumen** — локальный музыкальный плеер. В репозитории две рабочие версии:

- **Android** — полный движок MusicBeat, переименованный в Lumen;
- **Windows** — отдельный нативный клиент на Kotlin + Compose Desktop
  с аудиодвижком WASAPI/miniaudio.

## Скачать

| Файл | Что это | Размер | SHA-256 |
| --- | --- | ---: | --- |
| [Lumen-1.7.0.apk](https://github.com/Monadei/lumen-music/releases/download/v1.7.0/Lumen-1.7.0.apk) | Lumen для Android 8.0+ | 34,7 МБ | `212edcbb8f6069d741197ff824c109bdbfa78ba4131f6b61a61e033f078a11c4` |
| [Lumen-1.7.0-Windows-portable.zip](https://github.com/Monadei/lumen-music/releases/download/v1.7.0/Lumen-1.7.0-Windows-portable.zip) | Lumen для Windows, portable | 93,3 МБ | `63627c4ae471a9d46e498b424a52b30c3e6291637398fd1d3da46454e3640a64` |

Иконка — фирменная Lumen-звезда. Имя приложения — **Lumen**, версия — **1.7.0**.

## Android

Полный MusicBeat-движок: локальная библиотека, Hi-Res, теги, тексты,
эквалайзер, Liquid Glass, Songs / Albums / Artists / Library, поиск,
фоновое воспроизведение.

Исходники: [`apps/musicbeat-fork`](apps/musicbeat-fork).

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

Android-часть — форк MusicBeat / BitChord под **GPL-3.0**. Полный текст —
[`LICENSE`](LICENSE). Windows-клиент использует тот же бренд Lumen.
