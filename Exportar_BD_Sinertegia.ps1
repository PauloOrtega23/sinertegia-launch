[CmdletBinding()]
param(
  [ValidateSet('1','2','3')]
  [string]$Mode = '1'
)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$dbName = 'sinertegia'

function Fail([string]$Message) { throw $Message }

function Read-DotEnv([string]$Path, [string]$Name) {
  if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { Fail "Falta un archivo de configuracion local requerido: $Path" }
  $escaped = [regex]::Escape($Name)
  $lines = @(Get-Content -LiteralPath $Path -Encoding UTF8 | Where-Object { $_ -match "^\s*$escaped\s*=" })
  if ($lines.Count -eq 0) { Fail "Falta $Name en $(Split-Path -Leaf $Path)." }
  $value = ([string]$lines[-1] -split '=', 2)[1].Trim()
  if ($value.Length -ge 2 -and (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'")))) {
    $value = $value.Substring(1, $value.Length - 2)
  }
  return $value
}

function Assert-DatabaseTarget {
  $composePath = Join-Path $root 'docker-compose.yml'
  $dockerEnv = Join-Path $root '.env.docker'
  $apiEnv = Join-Path $root 'apps\api\.env'
  if (-not (Test-Path -LiteralPath $composePath -PathType Leaf)) { Fail 'No se encontro docker-compose.yml. Coloca los archivos en la raiz del proyecto.' }
  if (-not (Test-Path -LiteralPath $dockerEnv -PathType Leaf)) { Fail 'No se encontro .env.docker. Ejecuta desde el proyecto local configurado.' }
  $user = Read-DotEnv $dockerEnv 'POSTGRES_USER'
  $dockerDb = Read-DotEnv $dockerEnv 'POSTGRES_DB'
  if ($dockerDb -cne $dbName) { Fail "La base configurada no es '$dbName'. Se cancelo por seguridad." }
  if ($user -cnotmatch '^[A-Za-z0-9_]+$') { Fail 'POSTGRES_USER no tiene un formato permitido para este exportador.' }
  $databaseUrl = Read-DotEnv $apiEnv 'DATABASE_URL'
  try { $uri = [Uri]$databaseUrl } catch { Fail 'DATABASE_URL no es una URL valida.' }
  if ($uri.Scheme -notin @('postgresql','postgres') -or
      $uri.Host -notin @('localhost','127.0.0.1') -or
      $uri.Port -ne 5433 -or
      $uri.AbsolutePath.Trim('/') -cne $dbName) {
    Fail 'La API no apunta a localhost:5433/sinertegia. Exportacion cancelada para evitar otra base.'
  }
  return @{ DbUser = $user; DockerEnv = $dockerEnv }
}

function Get-DatabaseContainer([string]$DockerEnv) {
  Push-Location $root
  try {
    $output = @(& docker compose --env-file "$DockerEnv" ps -q db 2>&1)
    if ($LASTEXITCODE -ne 0) { Fail 'Docker Compose no pudo localizar la base. Inicia Docker Desktop y PostgreSQL.' }
    $id = ([string]($output | Select-Object -Last 1)).Trim()
    if ($id -notmatch '^[a-f0-9]{12,64}$') { Fail 'El contenedor de PostgreSQL no esta iniciado. Abre Sinertegia Launch o inicia docker compose.' }
    $portOutput = @(& docker port $id '5432/tcp' 2>&1)
    if ($LASTEXITCODE -ne 0 -or -not (($portOutput -join "`n") -match '(?m):5433\s*$')) {
      Fail 'El contenedor seleccionado no expone PostgreSQL en el puerto local 5433.'
    }
    return $id
  } finally { Pop-Location }
}

function Export-Sql([string]$DockerExe, [string]$ContainerId, [string]$User, [string]$Kind, [string]$Destination) {
  $temporaryPath = "$Destination.partial"
  if (Test-Path -LiteralPath $temporaryPath) { Fail "Existe un archivo parcial anterior: $temporaryPath" }
  if (Test-Path -LiteralPath $Destination) { Fail "El archivo de destino ya existe: $Destination" }

  $modeArg = if ($Kind -eq 'estructura') { '--schema-only' } else { '' }
  $args = "exec $ContainerId pg_dump -U $User -d $dbName --format=plain --encoding=UTF8 --no-owner --no-privileges $modeArg"
  $info = New-Object System.Diagnostics.ProcessStartInfo
  $info.FileName = $DockerExe
  $info.Arguments = $args
  $info.WorkingDirectory = $root
  $info.UseShellExecute = $false
  $info.RedirectStandardOutput = $true
  $info.RedirectStandardError = $true
  $info.CreateNoWindow = $true
  $process = New-Object System.Diagnostics.Process
  $process.StartInfo = $info
  try {
    Write-Host "[INFO] Exportando $Kind (sin modificar PostgreSQL)..." -ForegroundColor Cyan
    if (-not $process.Start()) { Fail 'No se pudo iniciar Docker.' }
    $stderrTask = $process.StandardError.ReadToEndAsync()
    $stream = [System.IO.File]::Open($temporaryPath, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::Write)
    try {
      # Copia binaria: evita que Windows PowerShell 5.1 convierta el SQL a UTF-16.
      $process.StandardOutput.BaseStream.CopyTo($stream)
    } finally { $stream.Dispose() }
    $process.WaitForExit()
    $stderr = $stderrTask.GetAwaiter().GetResult()
    if ($process.ExitCode -ne 0) { Fail "pg_dump fallo (codigo $($process.ExitCode)): $stderr" }
    if ((Get-Item -LiteralPath $temporaryPath).Length -lt 100) { Fail 'El archivo SQL salio vacio o incompleto.' }
    Move-Item -LiteralPath $temporaryPath -Destination $Destination -ErrorAction Stop
    $size = [Math]::Round((Get-Item -LiteralPath $Destination).Length / 1KB, 1)
    Write-Host "[OK] $Destination ($size KiB)" -ForegroundColor Green
  } finally {
    if (Test-Path -LiteralPath $temporaryPath) { Remove-Item -LiteralPath $temporaryPath -Force -ErrorAction SilentlyContinue }
    $process.Dispose()
  }
}

try {
  $target = Assert-DatabaseTarget
  $dockerCommand = Get-Command docker.exe -ErrorAction SilentlyContinue
  if (-not $dockerCommand) { Fail 'No encuentro Docker CLI (docker.exe). Instala o inicia Docker Desktop.' }
  $containerId = Get-DatabaseContainer $target.DockerEnv
  $desktop = [Environment]::GetFolderPath('Desktop')
  if ([string]::IsNullOrWhiteSpace($desktop)) { $desktop = Join-Path $env:USERPROFILE 'Desktop' }
  $outDir = Join-Path $desktop 'Sinertegia_RESPALDOS_BD'
  if (-not (Test-Path -LiteralPath $outDir)) { New-Item -ItemType Directory -Path $outDir -Force | Out-Null }
  $stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
  if ($Mode -in @('1','3')) {
    $file = Join-Path $outDir "sinertegia_estructura_$stamp.sql"
    Export-Sql $dockerCommand.Source $containerId $target.DbUser 'estructura' $file
  }
  if ($Mode -in @('2','3')) {
    $file = Join-Path $outDir "sinertegia_completa_$stamp.sql"
    Export-Sql $dockerCommand.Source $containerId $target.DbUser 'completa' $file
    Write-Warning 'EL SQL COMPLETO CONTIENE TODOS LOS DATOS: pueden incluir correos, hashes de contrasenas y tokens. NO subir a GitHub ni compartirlo sin revisarlo.'
  }
  Write-Host "`n[LISTO] Carpeta de destino: $outDir" -ForegroundColor Green
  Write-Host '[INFO] No se ejecutaron migraciones, cambios de esquema ni escrituras en la base.'
  exit 0
} catch {
  Write-Host "`n[ERROR] $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
