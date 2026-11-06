[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$apiDirectory = Join-Path $root 'apps\api'
$composeFile = Join-Path $root 'docker-compose.integration.yml'
$composeProject = 'sinertegia-launch-clients-it'
$env:TEST_DATABASE_URL = 'postgresql://sinertegia_test:sinertegia_test_only@localhost:55532/sinertegia_test?schema=public'
$env:DATABASE_URL = $env:TEST_DATABASE_URL
$env:TEST_JWT_SECRET = 'integration-test-secret-not-for-production-2026'
$env:JWT_SECRET = $env:TEST_JWT_SECRET
$apiProcess = $null
$apiOutput = Join-Path $env:TEMP 'sinertegia-clients-http-api.out.log'
$apiError = Join-Path $env:TEMP 'sinertegia-clients-http-api.err.log'

function Fail([string]$Message) { throw $Message }
function Wait-Until([scriptblock]$Probe, [int]$Seconds, [string]$Failure) {
  $limit = (Get-Date).AddSeconds($Seconds)
  while ((Get-Date) -lt $limit) {
    if (& $Probe) { return }
    Start-Sleep -Seconds 2
  }
  Fail $Failure
}

try {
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

    $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
    $listener.Start()
    $port = ($listener.LocalEndpoint).Port
    $listener.Stop()
    $env:PORT = $port
    $env:TEST_API_BASE_URL = "http://127.0.0.1:$port"
    Remove-Item -LiteralPath $apiOutput, $apiError -Force -ErrorAction SilentlyContinue
    $apiProcess = Start-Process -FilePath 'node' -ArgumentList @('dist/main.js') -WorkingDirectory $apiDirectory -RedirectStandardOutput $apiOutput -RedirectStandardError $apiError -PassThru -WindowStyle Hidden
    Wait-Until {
      try {
        return (Invoke-WebRequest -UseBasicParsing -Uri "$env:TEST_API_BASE_URL/api/v1/health" -TimeoutSec 2).StatusCode -eq 200
      } catch { return $false }
    } 60 "La API Nest aislada no respondio. Revise $apiOutput y $apiError."

    & npm run test:clients:http
    if ($LASTEXITCODE -ne 0) { Fail 'Fallaron las pruebas HTTP de integración de Clientes.' }
  } finally {
    if ($apiProcess -and -not $apiProcess.HasExited) { Stop-Process -Id $apiProcess.Id -Force }
    Pop-Location
  }

  Write-Host '[OK] Pruebas HTTP de Clientes completadas contra base aislada.' -ForegroundColor Green
  Write-Host "[INFO] La base temporal permanece en el proyecto Docker '$composeProject' para inspección; no se eliminó ningún volumen." -ForegroundColor Yellow
} catch {
  Write-Host "[ERROR] $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
