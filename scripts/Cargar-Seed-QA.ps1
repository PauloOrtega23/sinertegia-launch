# Ejecutar desde la raíz del proyecto:
# powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\Cargar-Seed-QA.ps1
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$api = Join-Path $root 'apps\api'
if (-not (Test-Path (Join-Path $api 'prisma\seed-qa.ts'))) {
    throw 'Falta apps\api\prisma\seed-qa.ts. Extrae el ZIP en la raíz de SinertegiaLaunch.'
}
Write-Host ''
Write-Host 'SINERTEGIA LAUNCH - CARGA QA LOCAL' -ForegroundColor Cyan
Write-Host 'Solo se permite la base localhost:5433/sinertegia.' -ForegroundColor Yellow
Write-Host 'No se borrarán ni reiniciarán registros existentes.'
Write-Host 'IMPORTANTE: confirma que tengas un respaldo antes de continuar.' -ForegroundColor Yellow
$approval = Read-Host 'Escribe CARGAR_QA para continuar (otra respuesta cancela)'
if ($approval -cne 'CARGAR_QA') { Write-Host 'Cancelado.'; exit 0 }
$secure = Read-Host 'Contraseña para las cuentas ficticias (mínimo 12 caracteres)' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
    $env:SEED_QA_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
}
$env:SEED_QA_CONFIRM = 'CARGAR_ESCENARIO_QA'
Push-Location $api
try {
    Write-Host '\nComprobando migraciones pendientes...' -ForegroundColor Cyan
    & npx prisma migrate status
    if ($LASTEXITCODE -ne 0) { throw 'El esquema no está al día. No se cargaron datos QA.' }
    Write-Host '\nCargando escenario de demostración...' -ForegroundColor Cyan
    & npx tsx prisma/seed-qa.ts
    if ($LASTEXITCODE -ne 0) { throw 'La carga QA falló. Consulta el error anterior; no ejecutes reset ni borres la base.' }
    Write-Host '\nCarga QA completada. Reinicia la aplicación con el .bat si es necesario.' -ForegroundColor Green
} finally {
    Pop-Location
    Remove-Item Env:\SEED_QA_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:\SEED_QA_CONFIRM -ErrorAction SilentlyContinue
}
