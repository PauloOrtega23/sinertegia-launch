[CmdletBinding()]
param([switch]$NoBrowser)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$apiDirectory = Join-Path $root 'apps\api'
$webDirectory = Join-Path $root 'apps\web'
$dockerEnv = Join-Path $root '.env.docker'
$apiEnv = Join-Path $apiDirectory '.env'
$webEnv = Join-Path $webDirectory '.env.local'

function Fail([string]$Message) { throw $Message }
function Require-Command([string]$Name) {
  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) { Fail "$Name no está instalado o no está disponible en PATH." }
}
function Get-DotEnvValue([string]$Path, [string]$Name) {
  $escapedName = [Regex]::Escape($Name)
  $line = Get-Content -LiteralPath $Path -Encoding UTF8 |
    Where-Object { $_ -match "^\s*$escapedName\s*=" } |
    Select-Object -Last 1
  if (-not $line) { return '' }
  $value = ($line -split '=', 2)[1].Trim()
  return $value.Trim('"').Trim("'")
}
function Assert-EnvironmentConsistency {
  $databaseUrl = Get-DotEnvValue $apiEnv 'DATABASE_URL'
  $apiPortValue = Get-DotEnvValue $apiEnv 'PORT'
  $apiBaseUrl = Get-DotEnvValue $webEnv 'API_BASE_URL'
  $dockerDatabase = Get-DotEnvValue $dockerEnv 'POSTGRES_DB'
  if (-not $databaseUrl -or -not $apiBaseUrl -or -not $dockerDatabase) {
    Fail 'Faltan DATABASE_URL, API_BASE_URL o POSTGRES_DB en la configuración local.'
  }
  try { $database = [Uri]$databaseUrl } catch { Fail 'DATABASE_URL no tiene un formato válido.' }
  try { $apiBase = [Uri]$apiBaseUrl } catch { Fail 'API_BASE_URL no tiene un formato válido.' }
  $databaseName = $database.AbsolutePath.Trim('/')
  $apiPort = if ($apiPortValue) { [int]$apiPortValue } else { 4000 }
  if ($database.Host -notin @('localhost', '127.0.0.1') -or $database.Port -ne 5433 -or $databaseName -ne $dockerDatabase) {
    Fail "La API no apunta al PostgreSQL local esperado (localhost:5433/$dockerDatabase). No se cambiará de base silenciosamente."
  }
  if ($apiPort -ne 4000 -or $apiBase.Host -notin @('localhost', '127.0.0.1') -or $apiBase.Port -ne $apiPort -or $apiBase.AbsolutePath.TrimEnd('/') -ne '/api/v1') {
    Fail 'La Web y la API no coinciden con el destino local esperado (localhost:4000/api/v1). Revisa PORT y API_BASE_URL.'
  }
  Write-Host "[OK] Configuración coherente: PostgreSQL localhost:5433/$databaseName; API localhost:$apiPort" -ForegroundColor Green
}
function Assert-PrismaMigrationsCurrent {
  Push-Location $apiDirectory
  try {
    $previousErrorActionPreference = $ErrorActionPreference
    $hasNativePreference = $PSVersionTable.PSVersion.Major -ge 7
    if ($hasNativePreference) { $previousNativePreference = $PSNativeCommandUseErrorActionPreference }
    try {
      $ErrorActionPreference = 'Continue'
      if ($hasNativePreference) { $PSNativeCommandUseErrorActionPreference = $false }
      $statusOutput = @(& npx.cmd prisma migrate status 2>&1)
      $statusCode = $LASTEXITCODE
    } finally {
      if ($hasNativePreference) { $PSNativeCommandUseErrorActionPreference = $previousNativePreference }
      $ErrorActionPreference = $previousErrorActionPreference
    }
  } finally { Pop-Location }
  if ($statusCode -eq 0) {
    Write-Host '[OK] Esquema Prisma y migraciones al día' -ForegroundColor Green
    return
  }
  $pending = @($statusOutput | ForEach-Object { [string]$_ } | Where-Object { $_ -match '^\d{14}_[A-Za-z0-9_]+$' })
  if ($pending.Count -gt 0) {
    $databaseName = ([Uri](Get-DotEnvValue $apiEnv 'DATABASE_URL')).AbsolutePath.Trim('/')
    Fail "La base local '$databaseName' tiene $($pending.Count) migración(es) pendiente(s): $($pending -join ', '). No se aplicaron automáticamente. Crea un respaldo y ejecuta 'cd apps/api; npx prisma migrate deploy'."
  }
  Fail 'No se pudo verificar el estado de migraciones. Ejecuta manualmente: cd apps/api; npx prisma migrate status'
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
      $response = Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:4000/api/v1/health/ready' -TimeoutSec 5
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
  if (-not (Test-Path -LiteralPath $apiEnv -PathType Leaf)) { Fail 'Falta apps\api\.env. Copia apps\api\.env.example y configura los secretos locales.' }
  if (-not (Test-Path -LiteralPath $webEnv -PathType Leaf)) { Fail 'Falta apps\web\.env.local. Copia apps\web\.env.example.' }
  Assert-EnvironmentConsistency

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
  Assert-PrismaMigrationsCurrent

  if (-not (Test-SinertegiaApi)) {
    if (Test-TcpPort 4000) { Fail 'El puerto 4000 está ocupado por un servicio que no es Sinertegia Launch API.' }
    Write-Host '[INFO] Iniciando API NestJS...'
    Start-Process -FilePath 'cmd.exe' -WorkingDirectory $apiDirectory -ArgumentList '/k', 'title Sinertegia Launch - API & npm run start:dev' | Out-Null
  } else { Write-Host '[INFO] API NestJS ya estaba disponible.' }
  Wait-Until { Test-SinertegiaApi } 60 'La API o su esquema de base de datos no están disponibles. Revisa la ventana Sinertegia Launch - API y ejecuta prisma migrate status.'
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
