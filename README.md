# Lumen 1.7.0

**Lumen** — локальный музыкальный плеер. В репозитории две рабочие версии:

- **Android** — мобильный Lumen;
- **Windows** — отдельный нативный клиент на Kotlin + Compose Desktop
  с аудиодвижком WASAPI/miniaudio.

## Скачать

| Файл | Что это | Размер | SHA-256 |
| --- | --- | ---: | --- |
| [Lumen-1.7.0.apk](https://github.com/Monadei/lumen-music/releases/download/v1.7.0/Lumen-1.7.0.apk) | Lumen для Android 8.0+ | 34,7 МБ | `fb63bf79e593aa3c7cacf87ee4722ef7f456c7d33e9cf4e08fc4ab2e9317f457` |
| [Lumen-1.7.0-Setup.exe](https://github.com/Monadei/lumen-music/releases/download/v1.7.0/Lumen-1.7.0-Setup.exe) | установщик Lumen для Windows 10/11 x64 | 80,3 МБ | `e48e7005c5f7b4cda688b636cc4b1210c3132dc2a28735c21abff36ea331707d` |
| [Lumen-1.7.0-Windows-portable.zip](https://github.com/Monadei/lumen-music/releases/download/v1.7.0/Lumen-1.7.0-Windows-portable.zip) | portable-версия без установки | 93,3 МБ | `18139bc5bcd1eb7a959b4694e7ad7371e9321c24baa60f3bc50e8667f119b766` |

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

Установка: скачать `Lumen-1.7.0-Setup.exe`, запустить, пройти мастер.
Установка в профиль пользователя, без запроса администратора. Данные библиотеки —
в `%APPDATA%\Lumen`.

Если нужна portable-версия — распаковать `Lumen-1.7.0-Windows-portable.zip`
и открыть `Lumen.exe`.

Установщик собран Inno Setup и не ставит службы/драйверы. При этом у проекта
нет платного сертификата подписи кода, поэтому Windows SmartScreen может
показать предупреждение «Неизвестный издатель». Это не вирус, а отсутствие
платной подписи; полностью убрать предупреждение можно только сертификатом
Code Signing/EV.

Исходники: [`apps/lumen-pc`](apps/lumen-pc). Установщик собирается
[`installer.iss`](apps/lumen-pc/installer.iss) через Inno Setup.

### Что ещё переносится на Windows

Эквалайзер/аудиоэффекты, темы оформления и медиаклавиши. Это следующий этап
развития PC-клиента.

## Лицензия

Android-часть распространяется под **GPL-3.0**. Полный текст — [`LICENSE`](LICENSE),
сведения об авторах — [`NOTICE`](apps/lumen-android/NOTICE).
