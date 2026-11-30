# Lumen 1.7.0

**Lumen** — музыкальный плеер для Android. Эта версия собрана на полноценном
движке MusicBeat: локальная библиотека, Hi-Res, теги, тексты, эквалайзер,
Liquid Glass и все экраны MusicBeat.

## Скачать

| Файл | Что это | Размер | SHA-256 |
| --- | --- | ---: | --- |
| [Lumen-1.7.0.apk](https://github.com/Monadei/lumen-music/releases/download/v1.7.0/Lumen-1.7.0.apk) | Lumen для Android 8.0+ | 34,7 МБ | `212edcbb8f6069d741197ff824c109bdbfa78ba4131f6b61a61e033f078a11c4` |
| [Lumen-1.7.0-Windows-portable.zip](https://github.com/Monadei/lumen-music/releases/download/v1.7.0/Lumen-1.7.0-Windows-portable.zip) | Lumen для Windows, portable | 93,3 МБ | `555251779e1d6e6dacec1936e89aebdc4788eb558fa7e989370a939fdcce3248` |

Иконка — фирменная Lumen-звезда. Имя приложения — **Lumen**, версия — **1.7.0**.

## Что внутри

- локальная музыка: MP3, FLAC, WAV, OGG, M4A, Hi-Res;
- сканирование библиотеки и папок;
- редактор тегов и встроенных обложек;
- синхронные и обычные тексты, встраивание lyrics;
- эквалайзер, усиление, аппаратные аудиоэффекты;
- Songs / Albums / Artists / Library, поиск, избранное, плейлисты;
- Liquid Glass-навигация, mesh-градиенты и темы MusicBeat;
- фоновое воспроизведение, уведомление, экран блокировки.

> Это форк MusicBeat / BitChord. Код распространяется под **GPL-3.0**;
> исходники и атрибуция обязательны при распространении APK.

## Исходники Android

- `apps/musicbeat-fork` — полный MusicBeat-движок, переименованный в Lumen;
- `apps/lumen-local` — отдельный минималистичный локальный MVP на Kotlin.

Сборка:

```bash
cd apps/musicbeat-fork
./gradlew :app:assembleStandardRelease
```

## Windows

Новая Windows-версия — `Lumen-1.7.0-Windows-portable.zip`. Распакуй архив и
запусти `Lumen.exe`. Внутри: локальная библиотека, импорт файлов и папок,
альбомы/артисты, поиск, мини-плеер и полноэкранный плеер, звук через
WASAPI/miniaudio.

Исходники: `apps/lumen-pc` (Kotlin + Compose Desktop).
