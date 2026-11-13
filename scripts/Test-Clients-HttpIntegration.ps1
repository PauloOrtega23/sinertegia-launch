[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$apiDirectory = Join-Path $root 'apps\api'
$composeFile = Join-Path $root 'docker-compose.integration.yml'
$composeProject = 'sinertegia-launch-clients-it'
$env:TEST_DATABASE_URL = 'postgresql://sinertegia_test:sinertegia_test_only@localhost:56532/sinertegia_test?schema=public'
$env:DATABASE_URL = $env:TEST_DATABASE_URL
$env:TEST_JWT_SECRET = 'integration-test-secret-not-for-production-2026'
$env:JWT_SECRET = $env:TEST_JWT_SECRET
$env:NODE_ENV = 'test'
  $env:PASSWORD_RESET_DELIVERY_MODE = 'test'
$env:PORT = '4010'
$env:TEST_API_BASE_URL = 'http://127.0.0.1:4010'
$integrationStorageRoot = Join-Path $env:TEMP ("sinertegia-client-files-" + [Guid]::NewGuid().ToString('N'))
$env:CLIENT_STORAGE_LOCAL_PATH = $integrationStorageRoot
$apiProcess = $null
$apiOutput = Join-Path $env:TEMP 'sinertegia-clients-http-api.out.log'
$apiError = Join-Path $env:TEMP 'sinertegia-clients-http-api.err.log'

function Fail([string]$Message) { throw $Message }
function Assert-IsolatedEnvironment {
  $databaseUri = [System.Uri]$env:TEST_DATABASE_URL
  $databaseName = $databaseUri.AbsolutePath.Trim('/')
  if ($databaseUri.Host -notin @('localhost', '127.0.0.1') -or $databaseUri.Port -ne 56532 -or $databaseName -ne 'sinertegia_test') {
    Fail 'TEST_DATABASE_URL fue rechazada: la integración solo permite localhost:56532/sinertegia_test.'
  }
  if ($env:DATABASE_URL -ne $env:TEST_DATABASE_URL) {
    Fail 'DATABASE_URL y TEST_DATABASE_URL deben ser idénticas durante la integración.'
  }

  $apiUri = [System.Uri]$env:TEST_API_BASE_URL
  if ($apiUri.Host -notin @('localhost', '127.0.0.1') -or $apiUri.Port -ne 4010) {
    Fail 'TEST_API_BASE_URL fue rechazada: la API de integración solo puede usar localhost:4010.'
  }
}
function Wait-Until([scriptblock]$Probe, [int]$Seconds, [string]$Failure) {
  $limit = (Get-Date).AddSeconds($Seconds)
  while ((Get-Date) -lt $limit) {
    if (& $Probe) { return }
    Start-Sleep -Seconds 2
  }
  Fail $Failure
}

try {
  Assert-IsolatedEnvironment
  if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { Fail 'Docker no está disponible en PATH.' }
  Push-Location $root
  try {
    & docker compose -p $composeProject -f $composeFile up -d
    if ($LASTEXITCODE -ne 0) { Fail 'No se pudo iniciar PostgreSQL aislado para integración.' }
    Wait-Until {
      $id = (& docker compose -p $composeProject -f $composeFile ps -q db).Trim()
      if (-not $id) { return $false }
      return ((& docker inspect --format '{{.State.Health.Status}}' $id).Trim() -eq 'healthy')
    } 60 'PostgreSQL aislado no alcanzó estado healthy.'
  } finally { Pop-Location }

  Push-Location $apiDirectory
  try {
    & npx prisma migrate deploy
    if ($LASTEXITCODE -ne 0) { Fail 'No se pudieron aplicar migraciones a la base aislada.' }
    & npm run build
    if ($LASTEXITCODE -ne 0) { Fail 'No se pudo compilar la API para las pruebas HTTP de integracion.' }

    $occupied = Get-NetTCPConnection -LocalPort ([int]$env:PORT) -State Listen -ErrorAction SilentlyContinue
    if ($occupied) { Fail "El puerto aislado $env:PORT ya está ocupado; no se reutilizará otro servicio." }
    Remove-Item -LiteralPath $apiOutput, $apiError -Force -ErrorAction SilentlyContinue
    $apiProcess = Start-Process -FilePath 'node' -ArgumentList @('dist/main.js') -WorkingDirectory $apiDirectory -RedirectStandardOutput $apiOutput -RedirectStandardError $apiError -PassThru -WindowStyle Hidden
    Wait-Until {
      try {
        return (Invoke-WebRequest -UseBasicParsing -Uri "$env:TEST_API_BASE_URL/api/v1/health/ready" -TimeoutSec 2).StatusCode -eq 200
      } catch { return $false }
    } 60 "La API Nest aislada no respondio. Revise $apiOutput y $apiError."

    & npm run test:http
    if ($LASTEXITCODE -ne 0) { Fail 'Fallaron las pruebas HTTP de integración.' }
  } finally {
    if ($apiProcess -and -not $apiProcess.HasExited) { Stop-Process -Id $apiProcess.Id -Force }
    Pop-Location
  }

  Write-Host '[OK] Pruebas HTTP de Autenticación/recuperación, Clientes, Proyectos, Tareas/Kanban, Chat WebSocket, Productividad, Agenda, Notificaciones, Usuarios, Solicitudes, Reportes, Entregables, Reuniones y proyección cliente de Proyectos completadas contra base aislada.' -ForegroundColor Green
  Write-Host "[INFO] El contenedor de pruebas se detendrá; el volumen aislado se conserva y no se elimina ningún dato." -ForegroundColor Yellow
} catch {
  Write-Host "[ERROR] $($_.Exception.Message)" -ForegroundColor Red
  exit 1
} finally {
  Push-Location $root
  try {
    $previousErrorPreference = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    & docker compose -p $composeProject -f $composeFile stop db 2>$null | Out-Null
    $ErrorActionPreference = $previousErrorPreference
  } finally { Pop-Location }
  if (Test-Path -LiteralPath $integrationStorageRoot) {
    $resolvedStorage = [System.IO.Path]::GetFullPath($integrationStorageRoot)
    $resolvedTemp = [System.IO.Path]::GetFullPath($env:TEMP).TrimEnd([System.IO.Path]::DirectorySeparatorChar) + [System.IO.Path]::DirectorySeparatorChar
    if (-not $resolvedStorage.StartsWith($resolvedTemp, [System.StringComparison]::OrdinalIgnoreCase) -or -not ([System.IO.Path]::GetFileName($resolvedStorage)).StartsWith('sinertegia-client-files-')) {
      Fail 'Se rechazó la limpieza porque la ruta temporal no es segura.'
    }
    Remove-Item -LiteralPath $resolvedStorage -Recurse -Force
  }
}
