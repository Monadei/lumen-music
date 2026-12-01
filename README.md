# Lumen 1.7.0

**Lumen** — локальный музыкальный плеер для Android, Windows и Linux.

## Скачать

| Файл | Для чего | Размер | SHA-256 |
| --- | --- | ---: | --- |
| [Lumen-1.7.1.apk](https://github.com/Monadei/lumen-music/releases/download/v1.7.1/Lumen-1.7.1.apk) | Android 8.0+ (стабильность OriginOS/Android 16) | 34,7 МБ | `0f497576d26f3935253803e3a5b36e58f6c482e2f186849430cb0b1020a675f6` |
| [Lumen-1.7.0-Setup.exe](https://github.com/Monadei/lumen-music/releases/download/v1.7.0/Lumen-1.7.0-Setup.exe) | Windows 10/11 x64, установщик | 80,3 МБ | `ac2025c08c2b710e7a4e7a9f3626b88a4550166a2a78fb8d3714d6f8024b9b3e` |
| [Lumen-1.7.0-Windows-portable.zip](https://github.com/Monadei/lumen-music/releases/download/v1.7.0/Lumen-1.7.0-Windows-portable.zip) | Windows portable | 93,3 МБ | `1d06aaa9d042f7d715011eed19dc3122f86e07a3a5c4ceb191f21c89fbaf486d` |
| [Lumen-1.7.0-Linux-x86_64.AppImage](https://github.com/Monadei/lumen-music/releases/download/v1.7.0/Lumen-1.7.0-Linux-x86_64.AppImage) | универсальный Linux | 100,2 МБ | `b40cf786e4ef067db4e655c003746e2f8a8b05b1187bebe2903d130dfe6befaa` |
| [Lumen-1.7.0-Linux-amd64.deb](https://github.com/Monadei/lumen-music/releases/download/v1.7.0/Lumen-1.7.0-Linux-amd64.deb) | Debian / Ubuntu | 88,2 МБ | `c2af38b189877d2497b893cc1a578ec0792b85811235853e1023ac33cec148e8` |
| [Lumen-1.7.0-Linux-x86_64.rpm](https://github.com/Monadei/lumen-music/releases/download/v1.7.0/Lumen-1.7.0-Linux-x86_64.rpm) | Fedora / RHEL / openSUSE | 99,3 МБ | `8020f8fbd0f2ab36ee290a7b4fbdc0c4cf86262e3ab4a96e9ae726cf416f01a1` |
| [Lumen-1.7.0-Linux-x64.tar.gz](https://github.com/Monadei/lumen-music/releases/download/v1.7.0/Lumen-1.7.0-Linux-x64.tar.gz) | любой Linux, portable | 99,4 МБ | `bc372e9bbabcf37e8e32e060f2e58119aa361ce889978bf380baa919f0f12c2a` |

## Linux

**AppImage — подходит для большинства дистрибутивов:**

```bash
chmod +x Lumen-1.7.0-Linux-x86_64.AppImage
./Lumen-1.7.0-Linux-x86_64.AppImage
```

Если в системе нет FUSE:

```bash
./Lumen-1.7.0-Linux-x86_64.AppImage --appimage-extract-and-run
```

**Debian / Ubuntu / Mint:**

```bash
sudo apt install ./Lumen-1.7.0-Linux-amd64.deb
```

**Fedora / RHEL / openSUSE:**

```bash
sudo rpm -i Lumen-1.7.0-Linux-x86_64.rpm
```

**Любой дистрибутив без пакетного менеджера:**

```bash
tar -xzf Lumen-1.7.0-Linux-x64.tar.gz
./Lumen/Lumen
```

Нужен x86_64 Linux с glibc и рабочим PulseAudio/ALSA. JVM и нативный
`libLumenAudio.so` уже внутри пакетов.

## Android

Lumen Android: локальная библиотека, Hi-Res, теги, тексты, эквалайзер,
Liquid Glass, Songs / Albums / Artists / Library, поиск, фоновое
воспроизведение. Исходники: [`apps/lumen-android`](apps/lumen-android).

## Windows

Установщик Inno Setup, per-user, без администратора. Portable-версия —
распаковать и запустить `Lumen.exe`. Без платного Code Signing сертификата
SmartScreen может показать «Неизвестный издатель»; это не вирус.

Исходники: [`apps/lumen-pc`](apps/lumen-pc).

## Лицензия

Android-часть — **GPL-3.0**, текст в [`LICENSE`](LICENSE), авторы —
[`NOTICE`](apps/lumen-android/NOTICE). Windows/Linux-клиент — Lumen.
