@echo off
chcp 65001 >nul
title экран · звонок
cd /d "%~dp0"

rem ==== настройки ====
set "PORT=8080"
set "STRICT=1"
rem =====================

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo [x] Node.js не найден.
  echo     Установи LTS с https://nodejs.org и запусти этот файл снова.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules\socket.io" (
  echo [*] Первый запуск — устанавливаю зависимости, это займёт минуту...
  call npm install
  if errorlevel 1 (
    echo.
    echo [x] npm install не удался. Проверь интернет, VPN или прокси.
    echo.
    pause
    exit /b 1
  )
)

echo [*] Сервер стартует на http://localhost:%PORT%
echo [*] Закрыть — Ctrl+C или просто закрой это окно.
echo.

rem Открываем браузер через 2 секунды, когда сервер уже слушает порт
start "" /min cmd /c "timeout /t 2 >nul & start http://localhost:%PORT%"

node server.js

echo.
echo [!] Сервер остановлен.
pause