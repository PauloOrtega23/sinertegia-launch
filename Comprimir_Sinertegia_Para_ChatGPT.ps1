#Requires -Version 5.1
<#
  Sinertegia Launch - Empaquetado seguro para revision de codigo en ChatGPT.
  No instala dependencias, no ejecuta SQL y no altera la carpeta original.
#>
param(
    [string]$ProjectRoot
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

# Detectar la raiz desde la ubicacion de este .ps1; evita las comillas escapadas
# por la barra invertida final que algunas llamadas .bat producen.
if ([string]::IsNullOrWhiteSpace($ProjectRoot)) { $ProjectRoot = $PSScriptRoot }
$ProjectRoot = $ProjectRoot.Trim().Trim('"')
$root = [System.IO.Path]::GetFullPath($ProjectRoot).TrimEnd('\', '/')
$schema = Join-Path $root 'apps\api\prisma\schema.prisma'
if (-not [System.IO.File]::Exists($schema)) {
    throw "No se encontro apps/api/prisma/schema.prisma. Ejecuta el .bat desde la raiz del proyecto."
}

# Lista de directorios que jamas deben enviarse a ChatGPT con el codigo.
$skipDirs = @(
    '.git', '.svn', '.hg', '.idea', '.vscode', '.fleet',
    'node_modules', '.pnpm-store', '.yarn', '.npm',
    '.next', '.nuxt', '.output', '.turbo', '.cache', '.parcel-cache',
    'dist', 'build', 'out', 'coverage', 'test-results', 'playwright-report',
    '.gradle', '.kotlin', '.cxx', 'target', 'bin', 'obj', 'vendor',
    'tmp', 'temp', 'logs', 'log', 'backups', 'backup', 'respaldos', 'respaldo',
    'pgdata', 'postgres_data', 'volumes', 'uploads', 'storage',
    'secrets', 'secret', 'credentials', 'certificates', 'certs', 'keys',
    '.ssh', '.aws', '.azure', '.gcloud', '.terraform',
    '__pycache__', '.pytest_cache', '.mypy_cache',
    'generated', '.expo'
)
$skipDirSet = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
foreach ($name in $skipDirs) { [void]$skipDirSet.Add($name) }

# Tipos de archivo que no son necesarios para revisar e implementar el codigo.
$skipExts = @(
    '.zip', '.7z', '.rar', '.tar', '.gz', '.tgz', '.bz2', '.xz',
    '.exe', '.dll', '.pdb', '.so', '.dylib', '.msi', '.msix', '.apk', '.aab',
    '.pem', '.key', '.p12', '.pfx', '.jks', '.keystore', '.der', '.crt', '.cer',
    '.ppk', '.csr', '.srl', '.asc', '.gpg', '.pgp',
    '.kdbx', '.ovpn', '.mobileprovision', '.provisionprofile',
    '.db', '.sqlite', '.sqlite3', '.dump', '.backup', '.bak',
    '.log', '.csv', '.tsv', '.jsonl', '.ndjson',
    '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
    '.mp4', '.mov', '.avi', '.mkv', '.mp3', '.wav', '.flac',
    '.psd', '.ai', '.blend', '.sketch', '.fig',
    '.woff', '.woff2', '.ttf', '.otf', '.eot'
)
$skipExtSet = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
foreach ($ext in $skipExts) { [void]$skipExtSet.Add($ext) }

$skipFileNames = @(
    '.npmrc', '.pypirc', '.netrc', '.pgpass',
    'id_rsa', 'id_rsa.pub', 'id_ed25519', 'id_ed25519.pub',
    'known_hosts', 'authorized_keys',
    'local.properties', 'gradle.properties',
    'google-services.json', 'GoogleService-Info.plist',
    'firebase-adminsdk.json', 'credentials.json', 'application_default_credentials.json',
    '.DS_Store', 'Thumbs.db'
)
$skipNameSet = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
foreach ($name in $skipFileNames) { [void]$skipNameSet.Add($name) }

# Solo respaldamos codigo, configuracion estructural y recursos visuales pequenos.
# No se incluyen archivos desconocidos o binarios aunque esten dentro del repositorio.
$allowedExts = @(
    '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts',
    '.json', '.json5', '.yaml', '.yml', '.toml', '.xml', '.html',
    '.css', '.scss', '.sass', '.less',
    '.prisma', '.sql', '.graphql', '.gql', '.proto',
    '.kt', '.kts', '.java', '.gradle', '.properties',
    '.sh', '.ps1', '.bat', '.cmd', '.py', '.go', '.rs',
    '.md', '.mdx', '.txt', '.conf', '.config', '.ini',
    '.svg', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico',
    '.lock', '.gitignore', '.gitattributes', '.editorconfig', '.nvmrc',
    '.prettierrc', '.prettierignore', '.eslintignore'
)
$allowedExtSet = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
foreach ($ext in $allowedExts) { [void]$allowedExtSet.Add($ext) }
$allowedPlainNames = @('Dockerfile', 'Makefile', 'Procfile', '.gitignore', '.gitattributes', '.editorconfig', '.nvmrc', '.prettierignore')
$allowedPlainSet = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
foreach ($name in $allowedPlainNames) { [void]$allowedPlainSet.Add($name) }

# Limite de cada archivo: 3 MiB. Limite de ZIP final: 25 MiB.
$maxSingleFile = 3MB
$maxZip = 25MB
$secretSignature = [regex]'(?i)(-----BEGIN\s+(?:RSA\s+|EC\s+|OPENSSH\s+|DSA\s+|ENCRYPTED\s+)?PRIVATE\s+KEY-----|github_pat_[a-zA-Z0-9_]{20,}|gh[pousr]_[a-zA-Z0-9]{20,}|sk-(?:proj-)?[a-zA-Z0-9_-]{25,}|sk_(?:live|test)_[a-zA-Z0-9]{16,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|xox[baprs]-[a-zA-Z0-9-]{20,})'
$textExtensions = @('.ts','.tsx','.js','.jsx','.mjs','.cjs','.mts','.cts','.json','.yaml','.yml','.toml','.xml','.html','.css','.scss','.prisma','.sql','.kt','.kts','.java','.gradle','.properties','.sh','.ps1','.bat','.cmd','.py','.md','.mdx','.txt','.ini','.conf','.config')
$textSet = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
foreach ($ext in $textExtensions) { [void]$textSet.Add($ext) }

$files = New-Object 'System.Collections.Generic.List[System.IO.FileInfo]'
$skipped = 0
$skippedFiles = 0
$skippedDirectories = 0
$skippedUnreadable = 0
$textFilesInspected = 0
$secretRisk = New-Object 'System.Collections.Generic.List[string]'
$dirStack = New-Object 'System.Collections.Generic.Stack[string]'
$dirStack.Push($root)

while ($dirStack.Count -gt 0) {
    $currentDir = $dirStack.Pop()
    foreach ($path in [System.IO.Directory]::EnumerateFileSystemEntries($currentDir)) {
        try {
            $attr = [System.IO.File]::GetAttributes($path)
        } catch {
            $skipped++
            $skippedUnreadable++
            continue
        }
        if (($attr -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
            $skipped++
            if (($attr -band [System.IO.FileAttributes]::Directory) -ne 0) {
                $skippedDirectories++
            } else {
                $skippedFiles++
            }
            continue
        }
        $fileName = [System.IO.Path]::GetFileName($path)
        if (($attr -band [System.IO.FileAttributes]::Directory) -ne 0) {
            if ($skipDirSet.Contains($fileName)) {
                $skipped++
                $skippedDirectories++
            } else {
                $dirStack.Push($path)
            }
            continue
        }
        $ext = [System.IO.Path]::GetExtension($fileName)
        if ($skipNameSet.Contains($fileName) -or $skipExtSet.Contains($ext) -or $fileName -match '(?i)^\.env(?:$|\.)' -or $fileName -match '(?i)(?:^|[_.-])(?:backup|dump|export|snapshot|respaldo)(?:$|[_.-])' -or $fileName -match '(?i)(?:service[-_]?account|credential|private[-_]?key|secrets?\.[a-z0-9]+)' -or $fileName -match '(?i)^id_(?:rsa|ed25519)') {
            $skipped++
            $skippedFiles++
            continue
        }
        if (-not $allowedExtSet.Contains($ext) -and -not $allowedPlainSet.Contains($fileName)) {
            $skipped++
            $skippedFiles++
            continue
        }
        $item = New-Object System.IO.FileInfo($path)
        if ($item.Length -gt $maxSingleFile) {
            Write-Host "[OMITIDO >3 MiB] $($path.Substring($root.Length + 1))" -ForegroundColor DarkYellow
            $skipped++
            $skippedFiles++
            continue
        }
        if ($textSet.Contains($ext)) {
            try {
                $textFilesInspected++
                $content = [System.IO.File]::ReadAllText($path)
                if ($secretSignature.IsMatch($content)) {
                    [void]$secretRisk.Add($path.Substring($root.Length + 1))
                    $skipped++
                    $skippedFiles++
                    continue
                }
            } catch {
                # Si no se puede inspeccionar un archivo de texto, no se incluye.
                $skipped++
                $skippedFiles++
                $skippedUnreadable++
                continue
            }
        }
        [void]$files.Add($item)
    }
}

$desktop = [Environment]::GetFolderPath('Desktop')
if ([string]::IsNullOrWhiteSpace($desktop) -or -not (Test-Path -LiteralPath $desktop)) {
    $desktop = [System.IO.Path]::GetDirectoryName($root)
}
$desktop = [System.IO.Path]::GetFullPath($desktop).TrimEnd('\', '/')
if ($desktop.Equals($root, [System.StringComparison]::OrdinalIgnoreCase) -or
    $desktop.StartsWith($root + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase)) {
    $desktop = [System.IO.Path]::GetDirectoryName($root)
}
$timestamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$zipPath = Join-Path $desktop "SinertegiaLaunch_PARA_CHATGPT_$timestamp.zip"

Write-Host "[INFO] Archivos de codigo y recursos permitidos: $($files.Count)"
Write-Host "[INFO] Archivos excluidos: $skippedFiles"
Write-Host "[INFO] Directorios excluidos: $skippedDirectories"
Write-Host "[INFO] Elementos no legibles: $skippedUnreadable"
Write-Host "[INFO] Archivos de texto inspeccionados: $textFilesInspected"
if ($secretRisk.Count -gt 0) {
    Write-Host "[ALERTA] Se detectaron patrones de posibles credenciales:" -ForegroundColor Red
    foreach ($relative in $secretRisk) { Write-Host "  - $relative" }
    throw "Empaquetado cancelado por seguridad. No se genero ningun ZIP. Revisa los archivos indicados sin compartir sus contenidos."
}
if ($files.Count -lt 30) {
    throw "Se encontraron menos de 30 archivos. Comprueba que estas empaquetando el repositorio correcto."
}

$stream = $null
$zip = $null
try {
    $stream = [System.IO.File]::Open($zipPath, [System.IO.FileMode]::CreateNew)
    $zip = [System.IO.Compression.ZipArchive]::new($stream, [System.IO.Compression.ZipArchiveMode]::Create, $false)
    foreach ($file in $files) {
        $relative = $file.FullName.Substring($root.Length + 1).Replace('\', '/')
        $entry = $zip.CreateEntry("SinertegiaLaunch/$relative", [System.IO.Compression.CompressionLevel]::Optimal)
        $fileDate = $file.LastWriteTime
        if ($fileDate.Year -lt 1980) { $fileDate = [datetime]'1980-01-01' }
        $entry.LastWriteTime = [System.DateTimeOffset]$fileDate
        $read = [System.IO.File]::OpenRead($file.FullName)
        $write = $entry.Open()
        try {
            $read.CopyTo($write)
        } finally {
            $write.Dispose()
            $read.Dispose()
        }
    }
} catch {
    if ($zip -ne $null) { $zip.Dispose(); $zip = $null }
    if ($stream -ne $null) { $stream.Dispose(); $stream = $null }
    if (Test-Path -LiteralPath $zipPath) { Remove-Item -LiteralPath $zipPath -Force }
    throw
} finally {
    if ($zip -ne $null) { $zip.Dispose() }
    if ($stream -ne $null) { $stream.Dispose() }
}

$size = (Get-Item -LiteralPath $zipPath).Length
if ($size -gt $maxZip) {
    Remove-Item -LiteralPath $zipPath -Force
    throw "El ZIP supero el limite conservador de 25 MiB. No se conservo: avisanos para preparar una version por partes."
}

# Comprobar que el ZIP puede abrirse, leerse por completo y contiene los archivos base.
$verify = $null
try {
    $verify = [System.IO.Compression.ZipFile]::OpenRead($zipPath)
    $zipNames = @($verify.Entries | ForEach-Object { $_.FullName })
    if ($verify.Entries.Count -ne $files.Count) {
        throw "El ZIP contiene $($verify.Entries.Count) entradas, pero se esperaban $($files.Count)."
    }
    foreach ($required in @('SinertegiaLaunch/apps/api/prisma/schema.prisma', 'SinertegiaLaunch/apps/api/package.json', 'SinertegiaLaunch/apps/web/package.json')) {
        if ($zipNames -cnotcontains $required) { throw "El ZIP no contiene $required" }
    }
    foreach ($entry in $verify.Entries) {
        $entryStream = $entry.Open()
        try {
            $entryStream.CopyTo([System.IO.Stream]::Null)
        } finally {
            $entryStream.Dispose()
        }
    }
} catch {
    if ($verify -ne $null) { $verify.Dispose(); $verify = $null }
    if (Test-Path -LiteralPath $zipPath) { Remove-Item -LiteralPath $zipPath -Force }
    throw "La verificacion de integridad del ZIP fallo y el archivo parcial fue eliminado. $($_.Exception.Message)"
} finally {
    if ($verify -ne $null) { $verify.Dispose() }
}

Write-Host ''
Write-Host '[LISTO] Archivo creado:' -ForegroundColor Green
Write-Host "  $zipPath"
Write-Host ("  Tamano: {0:N2} MiB" -f ($size / 1MB))
Write-Host ("  Archivos incluidos: {0}" -f $files.Count)
Write-Host ("  Elementos excluidos: {0} archivos, {1} directorios" -f $skippedFiles, $skippedDirectories)
Write-Host '  Integridad: verificada; todas las entradas se abrieron y leyeron correctamente'
Write-Host '  Revision de secretos conocidos: aprobada'
Write-Host ''
Write-Host 'REVISAR ANTES DE SUBIR: el filtro excluye secretos conocidos, pero no puede garantizar' -ForegroundColor Yellow
Write-Host 'que no existan claves escritas directamente en archivos de codigo o documentos.' -ForegroundColor Yellow
Write-Host 'Abre el ZIP y verifica su contenido antes de adjuntarlo en el chat.' -ForegroundColor Yellow
exit 0
