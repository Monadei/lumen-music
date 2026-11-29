@echo off
chcp 65001 >nul
title Lumen — локальный плеер
cd /d "%~dp0"

where python >nul 2>nul
if errorlevel 1 (
  echo.
  echo Python не найден. Для запуска прототипа установи Python 3.
  echo Скачать: https://www.python.org/downloads/
  echo.
  pause
  exit /b 1
)

echo.
echo   LUMEN
echo   Музыка, которая светится.
echo   Открываю прототип: http://127.0.0.1:8877
echo   Не закрывай служебное окно сервера.
echo.

start "Lumen — локальный сервер" /min cmd /c "python -m http.server 8877 --bind 127.0.0.1"
timeout /t 1 /nobreak >nul
start "" "http://127.0.0.1:8877/"

exit /b 0
