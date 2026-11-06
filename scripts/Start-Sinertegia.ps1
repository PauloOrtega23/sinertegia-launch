[CmdletBinding()]
param([switch]$NoBrowser)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$apiDirectory = Join-Path $root 'apps\api'
$webDirectory = Join-Path $root 'apps\web'
$dockerEnv = Join-Path $root '.env.docker'

function Fail([string]$Message) { throw $Message }
function Require-Command([string]$Name) {
  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) { Fail "$Name no está instalado o no está disponible en PATH." }
}
function Test-TcpPort([int]$Port) {
  $client = [Net.Sockets.TcpClient]::new()
  try {
    $task = $client.ConnectAsync('127.0.0.1', $Port)
    if (-not $task.Wait(1000)) { return $false }
    return $client.Connected
  } catch { return $false } finally { $client.Dispose() }
}
function Wait-Until([scriptblock]$Probe, [int]$Seconds, [string]$Failure) {
  $limit = (Get-Date).AddSeconds($Seconds)
  while ((Get-Date) -lt $limit) {
    if (& $Probe) { return }
    Start-Sleep -Seconds 2
  }
  Fail $Failure
}
function Invoke-DockerQuiet([scriptblock]$Command) {
  # Docker Desktop devuelve un código distinto de cero mientras inicia. En
  # PowerShell 7 no debe convertirse en excepción aunque EAP sea Stop.
  $previousErrorActionPreference = $ErrorActionPreference
  $hasNativePreference = $PSVersionTable.PSVersion.Major -ge 7
  if ($hasNativePreference) { $previousNativePreference = $PSNativeCommandUseErrorActionPreference }
  try {
    $ErrorActionPreference = 'Continue'
    if ($hasNativePreference) { $PSNativeCommandUseErrorActionPreference = $false }
    & $Command *> $null
    return $LASTEXITCODE
  } catch { return 1 } finally {
    if ($hasNativePreference) { $PSNativeCommandUseErrorActionPreference = $previousNativePreference }
    $ErrorActionPreference = $previousErrorActionPreference
  }
}
function Test-DockerEngine { return (Invoke-DockerQuiet { & docker info }) -eq 0 }
function Get-DockerDesktopPath {
  $candidates = @(
    (Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'),
    (Join-Path $env:LOCALAPPDATA 'Docker\Docker Desktop.exe')
  )
  return $candidates | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
}
function Start-DockerDesktopIfNeeded {
  if (Test-DockerEngine) { return }
  $desktop = Get-DockerDesktopPath
  if (-not $desktop) { Fail 'Docker CLI está instalado, pero Docker Desktop no se encontró. Instálalo o inicia un Docker Engine compatible.' }
  if (Get-Process -Name 'Docker Desktop' -ErrorAction SilentlyContinue) {
    Write-Host '[INFO] Docker Desktop está abierto; esperando al motor Linux...'
  } else {
    Write-Host '[INFO] Docker Desktop está cerrado; iniciándolo...'
    Start-Process -FilePath $desktop | Out-Null
  }
  Wait-Until { Test-DockerEngine } 120 'Docker Engine no estuvo disponible después de 120 segundos. Revisa Docker Desktop y la integración WSL 2.'
}
function Get-ComposeDbId {
  Push-Location $root
  try {
    $id = & docker compose --env-file $dockerEnv ps -q db 2>$null
    if ($LASTEXITCODE -ne 0) { return '' }
    return ([string]$id).Trim()
  } catch { return '' } finally { Pop-Location }
}
function Test-PostgreSqlReady {
  $id = Get-ComposeDbId
  if (-not $id) { return $false }
  try {
    $status = (& docker inspect --format '{{.State.Health.Status}}' $id 2>$null).Trim()
    return $LASTEXITCODE -eq 0 -and $status -eq 'healthy'
  } catch { return $false }
}
function Test-SinertegiaApi {
  for ($attempt = 1; $attempt -le 3; $attempt++) {
    try {
      $response = Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:4000/api/v1/health' -TimeoutSec 5
      if ($response.StatusCode -eq 200) {
        $health = $response.Content | ConvertFrom-Json
        if ([string]::Equals([string]$health.status, 'ok', [StringComparison]::Ordinal) -and [string]::Equals([string]$health.service, 'sinertegia-api', [StringComparison]::Ordinal)) { return $true }
      }
    } catch { }
    if ($attempt -lt 3) { Start-Sleep -Seconds 1 }
  }
  return $false
}
function Test-SinertegiaWeb {
  try {
    $response = Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:3000/login' -TimeoutSec 2
    return $response.StatusCode -eq 200 -and $response.Content -match 'Sinertegia Launch'
  } catch { return $false }
}

$createdNew = $false
$launcherMutex = [Threading.Mutex]::new($false, 'Local\SinertegiaLaunchLauncher', [ref]$createdNew)
if (-not $createdNew) {
  Write-Host '[INFO] Ya hay un lanzador de Sinertegia Launch en ejecución. Espera a que termine.' -ForegroundColor Yellow
  $launcherMutex.Dispose()
  exit 0
}

try {
  Write-Host '===================================='
  Write-Host ' SINERTEGIA LAUNCH - entorno local'
  Write-Host '===================================='
  Require-Command node
  Require-Command npm
  Require-Command docker
  if (-not (Test-Path -LiteralPath $dockerEnv -PathType Leaf)) { Fail 'Falta .env.docker. Copia .env.docker.example y configura las credenciales locales existentes.' }
  if (-not (Test-Path -LiteralPath (Join-Path $apiDirectory '.env') -PathType Leaf)) { Fail 'Falta apps\api\.env. Copia apps\api\.env.example y configura los secretos locales.' }
  if (-not (Test-Path -LiteralPath (Join-Path $webDirectory '.env.local') -PathType Leaf)) { Fail 'Falta apps\web\.env.local. Copia apps\web\.env.example.' }

  Start-DockerDesktopIfNeeded
  Write-Host '[OK] Docker Engine Linux disponible' -ForegroundColor Green
  Push-Location $root
  try {
    # --no-recreate preserva el contenedor y el volumen existentes; si no existe,
    # Compose crea db normalmente.
    & docker compose --env-file $dockerEnv up -d --no-recreate db
    if ($LASTEXITCODE -ne 0) { Fail 'No se pudo iniciar PostgreSQL con Docker Compose.' }
  } finally { Pop-Location }
  Write-Host '[INFO] Esperando a que PostgreSQL esté healthy...'
  Wait-Until { Test-PostgreSqlReady } 60 'PostgreSQL no quedó healthy. Ejecuta: docker compose logs db'
  Write-Host '[OK] PostgreSQL disponible' -ForegroundColor Green

  if (-not (Test-SinertegiaApi)) {
    if (Test-TcpPort 4000) { Fail 'El puerto 4000 está ocupado por un servicio que no es Sinertegia Launch API.' }
    Write-Host '[INFO] Iniciando API NestJS...'
    Start-Process -FilePath 'cmd.exe' -WorkingDirectory $apiDirectory -ArgumentList '/k', 'title Sinertegia Launch - API & npm run start:dev' | Out-Null
  } else { Write-Host '[INFO] API NestJS ya estaba disponible.' }
  Wait-Until { Test-SinertegiaApi } 60 'La API no respondió correctamente en http://localhost:4000/api/v1/health. Revisa la ventana Sinertegia Launch - API.'
  Write-Host '[OK] API NestJS disponible' -ForegroundColor Green

  if (-not (Test-SinertegiaWeb)) {
    if (Test-TcpPort 3000) { Fail 'El puerto 3000 está ocupado por una aplicación que no es Sinertegia Launch Web.' }
    Write-Host '[INFO] Iniciando aplicación web Next.js...'
    Start-Process -FilePath 'cmd.exe' -WorkingDirectory $webDirectory -ArgumentList '/k', 'title Sinertegia Launch - Web & npm run dev -- --port 3000' | Out-Null
  } else { Write-Host '[INFO] Aplicación web Next.js ya estaba disponible.' }
  Wait-Until { Test-SinertegiaWeb } 60 'La aplicación web no respondió correctamente en http://localhost:3000/login. Revisa la ventana Sinertegia Launch - Web.'
  Write-Host '[OK] Aplicación web disponible' -ForegroundColor Green
  if (-not $NoBrowser) { Start-Process 'http://localhost:3000/login' }
  Write-Host 'Sinertegia Launch está lista.' -ForegroundColor Green
} catch {
  Write-Host "[ERROR] $($_.Exception.Message)" -ForegroundColor Red
  exit 1
} finally {
  $launcherMutex.Dispose()
}
