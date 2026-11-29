@echo off
setlocal EnableExtensions DisableDelayedExpansion
title Sinertegia Launch - Exportar base de datos PostgreSQL
set "ROOT=%~dp0"
set "SCRIPT=%ROOT%Exportar_BD_Sinertegia.ps1"

if not exist "%SCRIPT%" (
  echo [ERROR] Falta Exportar_BD_Sinertegia.ps1 junto al BAT.
  pause
  exit /b 1
)
if not exist "%ROOT%docker-compose.yml" (
  echo [ERROR] Coloca ambos archivos en la raiz de SinertegiaLaunch.
  echo Deben estar junto a INICIAR_SINERTEGIA.bat y docker-compose.yml.
  pause
  exit /b 1
)

echo ====================================================
echo    SINERTEGIA LAUNCH - EXPORTADOR DE BASE DE DATOS
echo ====================================================
echo Base permitida: localhost:5433/sinertegia
echo Operacion: SOLO LECTURA, no modifica la base de datos.
echo.
echo [1] Solo estructura SQL ^(tablas, relaciones, indices^)
echo [2] SQL completo ^(estructura + TODOS los datos^)
echo [3] Ambos archivos
 echo.
set "OPT="
set /p "OPT=Elige 1, 2 o 3 [1]: "
if "%OPT%"=="" set "OPT=1"
if not "%OPT%"=="1" if not "%OPT%"=="2" if not "%OPT%"=="3" (
  echo [ERROR] Opcion invalida.
  pause
  exit /b 1
)

echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT%" -Mode %OPT%
set "RESULT=%ERRORLEVEL%"
echo.
if not "%RESULT%"=="0" (
  echo [ERROR] No se completo la exportacion. Revisa el detalle.
) else (
  echo [OK] Exportacion terminada. Recuerda proteger el SQL completo.
)
pause
exit /b %RESULT%
