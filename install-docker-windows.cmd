@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0install-docker-windows.ps1"
if errorlevel 1 (
  echo.
  echo Docker 安裝程序未完成，請依上方訊息處理後再試。
  pause
)
