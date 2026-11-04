@echo off
setlocal EnableExtensions
title Sinertegia Launch - Launcher
set "ROOT=%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%ROOT%scripts\Start-Sinertegia.ps1"
set "RESULT=%ERRORLEVEL%"
if not "%RESULT%"=="0" (
  echo.
  echo El inicio no se completo. Revisa el mensaje anterior.
  pause
)
exit /b %RESULT%
