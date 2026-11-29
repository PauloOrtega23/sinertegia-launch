@echo off
setlocal EnableExtensions DisableDelayedExpansion

title Sinertegia Launch - Preparar ZIP seguro para ChatGPT

rem Resolver la raiz desde la ubicacion del BAT. El sufijo punto evita
rem problemas al pasar una ruta entre comillas que termina en barra invertida.
for %%I in ("%~dp0.") do set "PROYECTO=%%~fI"
set "SCRIPT=%PROYECTO%\Comprimir_Sinertegia_Para_ChatGPT.ps1"

if not exist "%SCRIPT%" (
  echo [ERROR] Falta el archivo Comprimir_Sinertegia_Para_ChatGPT.ps1
  echo Coloca los dos archivos en la RAIZ de SinertegiaLaunch.
  pause
  exit /b 1
)

if not exist "%PROYECTO%\apps\api\prisma\schema.prisma" (
  echo [ERROR] Esta carpeta no parece la raiz de SinertegiaLaunch.
  echo Coloca los dos archivos junto a INICIAR_SINERTEGIA.bat
  pause
  exit /b 1
)

echo ================================================
echo  SINERTEGIA LAUNCH - ZIP PARA CHATGPT
echo ================================================
echo.
echo Proyecto: "%PROYECTO%"
echo No se modificaran archivos del proyecto ni bases de datos.
echo.

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT%" -ProjectRoot "%PROYECTO%"
set "RESULTADO=%ERRORLEVEL%"
echo.
if not "%RESULTADO%"=="0" (
  echo [ERROR] El empaquetado no se completo. Revisa el mensaje anterior.
) else (
  echo [LISTO] El ZIP se creo fuera del proyecto.
)
pause
exit /b %RESULTADO%
