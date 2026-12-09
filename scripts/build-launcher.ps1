param([switch]$WithoutVideos)

$ErrorActionPreference = 'Stop'
$projectFolder = Split-Path -Parent $PSScriptRoot
$outputFolder = Join-Path $projectFolder 'dist/Stillroom-Windows-x64'
$siteFolder = Join-Path $outputFolder 'site'

if (!(Get-Command go -ErrorAction SilentlyContinue)) {
    throw 'Go 1.25 or later is required to build the launcher. Download it from https://go.dev/dl/.'
}
if (!$WithoutVideos -and (Get-ChildItem -LiteralPath (Join-Path $projectFolder 'wallpapers') -Filter '*.mp4' -File).Count -ne 15) {
    throw 'The 15 video backgrounds are missing. Copy wallpapers/ from the Stillroom release ZIP first, or use -WithoutVideos for a smaller development package.'
}

New-Item -ItemType Directory -Path $siteFolder -Force | Out-Null
Push-Location (Join-Path $projectFolder 'launcher')
$previousOS = $env:GOOS
$previousArch = $env:GOARCH
try {
    $env:GOOS = 'windows'
    $env:GOARCH = 'amd64'
    & go build -trimpath -ldflags '-s -w -H=windowsgui' -o (Join-Path $outputFolder 'Stillroom.exe') .
    if ($LASTEXITCODE -ne 0) { throw 'The Windows launcher build failed.' }
} finally {
    $env:GOOS = $previousOS
    $env:GOARCH = $previousArch
    Pop-Location
}

foreach ($folder in @('js','css','assets','fonts','vendor')) {
    $destination = Join-Path $siteFolder $folder
    New-Item -ItemType Directory -Path $destination -Force | Out-Null
    Copy-Item -Path (Join-Path $projectFolder "$folder/*") -Destination $destination -Recurse -Force
}
foreach ($file in @('index.html','manifest.json','update-config.json','icon-16.png','icon-48.png','icon-128.png')) {
    Copy-Item -LiteralPath (Join-Path $projectFolder $file) -Destination $siteFolder -Force
}
if (!$WithoutVideos) {
    $videos = Join-Path $siteFolder 'wallpapers'
    New-Item -ItemType Directory -Path $videos -Force | Out-Null
    Get-ChildItem -LiteralPath (Join-Path $projectFolder 'wallpapers') -File -Filter '*.mp4' | Copy-Item -Destination $videos -Force
}

# Windows can load PNG image data inside an ICO container. Reuse Stillroom's icon.
$png = [System.IO.File]::ReadAllBytes((Join-Path $projectFolder 'icon-128.png'))
$icon = [System.IO.MemoryStream]::new()
$writer = [System.IO.BinaryWriter]::new($icon)
try {
    $writer.Write([uint16]0); $writer.Write([uint16]1); $writer.Write([uint16]1)
    $writer.Write([byte]128); $writer.Write([byte]128); $writer.Write([byte]0); $writer.Write([byte]0)
    $writer.Write([uint16]1); $writer.Write([uint16]32); $writer.Write([uint32]$png.Length); $writer.Write([uint32]22)
    $writer.Write($png)
    [System.IO.File]::WriteAllBytes((Join-Path $siteFolder 'favicon.ico'), $icon.ToArray())
} finally { $writer.Dispose(); $icon.Dispose() }

Copy-Item -LiteralPath (Join-Path $projectFolder 'WINDOWS-APP.md') -Destination (Join-Path $outputFolder 'README.md') -Force
$goRootPath = (& go env GOROOT).Trim()
if ($LASTEXITCODE -ne 0) { throw 'Could not locate the Go runtime license.' }
Copy-Item -LiteralPath (Join-Path $goRootPath 'LICENSE') -Destination (Join-Path $outputFolder 'GO-LICENSE.txt') -Force
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zipPath = Join-Path $projectFolder 'dist/Stillroom-Windows-x64.zip'
# Zip only this build's explicit file list, so previous development packages cannot
# accidentally add unrelated output to the download.
$zipStream = [System.IO.File]::Open($zipPath, [System.IO.FileMode]::Create)
$zip = [System.IO.Compression.ZipArchive]::new($zipStream, [System.IO.Compression.ZipArchiveMode]::Create)
try {
    $files = @(Get-ChildItem -LiteralPath $outputFolder -File) + @(Get-ChildItem -LiteralPath $siteFolder -Recurse -File)
    foreach ($file in $files) {
        $relative = $file.FullName.Substring($outputFolder.Length + 1).Replace('\','/')
        if ($WithoutVideos -and $relative.StartsWith('site/wallpapers/')) { continue }
        $compression = [System.IO.Compression.CompressionLevel]::Optimal
        if ($file.Extension -eq '.mp4') { $compression = [System.IO.Compression.CompressionLevel]::NoCompression }
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$file.FullName,$relative,$compression) | Out-Null
    }
} finally { $zip.Dispose(); $zipStream.Dispose() }
Write-Output "Built $zipPath"

$smallZipPath = Join-Path $projectFolder 'dist/Stillroom-Launcher-x64.zip'
$smallStream = [System.IO.File]::Open($smallZipPath, [System.IO.FileMode]::Create)
$smallZip = [System.IO.Compression.ZipArchive]::new($smallStream, [System.IO.Compression.ZipArchiveMode]::Create)
try {
    foreach ($name in @('Stillroom.exe','README.md','GO-LICENSE.txt')) {
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($smallZip,(Join-Path $outputFolder $name),$name,[System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
    }
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($smallZip,(Join-Path $siteFolder 'favicon.ico'),'favicon.ico',[System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
} finally { $smallZip.Dispose(); $smallStream.Dispose() }
Write-Output "Built $smallZipPath"
