[CmdletBinding()]
param([switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$apiDirectory = Join-Path $root 'apps\api'
$webDirectory = Join-Path $root 'apps\web'
$dockerEnv = Join-Path $root '.env.docker'
function Fail([string]$Message) { Write-Host "[ERROR] $Message" -ForegroundColor Red; exit 1 }
function Require-Command([string]$Name) { if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) { Fail "$Name no está instalado o no está disponible en PATH." } }
function Test-TcpPort([int]$Port) { $client = [Net.Sockets.TcpClient]::new(); try { $task = $client.ConnectAsync('127.0.0.1', $Port); if (-not $task.Wait(1000)) { return $false }; return $client.Connected } catch { return $false } finally { $client.Dispose() } }
function Wait-Until([scriptblock]$Probe, [int]$Seconds, [string]$Failure) { $limit = (Get-Date).AddSeconds($Seconds); while ((Get-Date) -lt $limit) { if (& $Probe) { return }; Start-Sleep -Seconds 2 }; Fail $Failure }
function Test-SinertegiaApi {
  # Tras reiniciar/recrear PostgreSQL, Nest puede tardar unos segundos en atender
  # aunque el proceso Node ya tenga reservado el puerto. No clasificarlo como ajeno
  # hasta que varios intentos HTTP hayan fallado.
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
function Test-SinertegiaWeb { try { $response = Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:3000/login' -TimeoutSec 2; return $response.StatusCode -eq 200 -and $response.Content -match 'Sinertegia Launch' } catch { return $false } }

Write-Host '===================================='
Write-Host ' SINERTEGIA LAUNCH - entorno local'
Write-Host '===================================='
Require-Command node; Require-Command npm; Require-Command docker
if (-not (Test-Path -LiteralPath $dockerEnv -PathType Leaf)) { Fail 'Falta .env.docker. Copia .env.docker.example y configura las credenciales locales existentes.' }
if (-not (Test-Path -LiteralPath (Join-Path $apiDirectory '.env') -PathType Leaf)) { Fail 'Falta apps\api\.env. Copia apps\api\.env.example y configura los secretos locales.' }
if (-not (Test-Path -LiteralPath (Join-Path $webDirectory '.env.local') -PathType Leaf)) { Fail 'Falta apps\web\.env.local. Copia apps\web\.env.example.' }
& docker info *> $null
if ($LASTEXITCODE -ne 0) { Write-Host '[INFO] Docker Engine no responde; intentando abrir Docker Desktop...'; $desktop = @("$env:ProgramFiles\Docker\Docker\Docker Desktop.exe", "$env:LOCALAPPDATA\Docker\Docker Desktop.exe") | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1; if (-not $desktop) { Fail 'Docker Engine no responde y no se encontró Docker Desktop. Inícialo manualmente.' }; Start-Process -FilePath $desktop; Wait-Until { & docker info *> $null; $LASTEXITCODE -eq 0 } 90 'Docker Engine no inició en 90 segundos. Revisa Docker Desktop.' }
Write-Host '[OK] Docker funcionando' -ForegroundColor Green
Push-Location $root
try { & docker compose --env-file $dockerEnv up -d db; if ($LASTEXITCODE -ne 0) { Fail 'No se pudo iniciar PostgreSQL con Docker Compose.' } } finally { Pop-Location }
Wait-Until { Push-Location $root; try { $id = (& docker compose --env-file $dockerEnv ps -q db).Trim(); if (-not $id) { return $false }; return ((& docker inspect --format '{{.State.Health.Status}}' $id).Trim() -eq 'healthy') } catch { return $false } finally { Pop-Location } } 60 'PostgreSQL no quedó healthy. Ejecuta: docker compose logs db'
Write-Host '[OK] PostgreSQL disponible' -ForegroundColor Green
if (-not (Test-SinertegiaApi)) { if (Test-TcpPort 4000) { Fail 'El puerto 4000 está ocupado por un servicio que no es Sinertegia Launch API.' }; Start-Process -FilePath 'cmd.exe' -WorkingDirectory $apiDirectory -ArgumentList '/k', 'title Sinertegia Launch - API & npm run start:dev' }
Wait-Until { Test-SinertegiaApi } 60 'La API no respondió correctamente en http://localhost:4000/api/v1/health. Revisa la ventana Sinertegia Launch - API.'
Write-Host '[OK] API NestJS disponible' -ForegroundColor Green
if (-not (Test-SinertegiaWeb)) { if (Test-TcpPort 3000) { Fail 'El puerto 3000 está ocupado por una aplicación que no es Sinertegia Launch Web.' }; Start-Process -FilePath 'cmd.exe' -WorkingDirectory $webDirectory -ArgumentList '/k', 'title Sinertegia Launch - Web & npm run dev -- --port 3000' }
Wait-Until { Test-SinertegiaWeb } 60 'La aplicación web no respondió correctamente en http://localhost:3000/login. Revisa la ventana Sinertegia Launch - Web.'
Write-Host '[OK] Aplicación web disponible' -ForegroundColor Green
if (-not $NoBrowser) { Start-Process 'http://localhost:3000/login' }
Write-Host 'Sinertegia Launch está lista.' -ForegroundColor Green
