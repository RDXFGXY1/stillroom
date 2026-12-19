param([switch]$WithoutVideos,[string]$OutputDirectory='',[string]$MusicToolsDirectory='',[switch]$FolderOnly,[switch]$IncludeMusicWorker)

$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot 'sync-together-config.ps1')
$projectFolder = Split-Path -Parent $PSScriptRoot
$outputFolder = if($OutputDirectory){if([System.IO.Path]::IsPathRooted($OutputDirectory)){[System.IO.Path]::GetFullPath($OutputDirectory)}else{[System.IO.Path]::GetFullPath((Join-Path $projectFolder $OutputDirectory))}}else{Join-Path $projectFolder 'dist/Stillroom-Windows-x64'}
$buildRoot=[System.IO.Path]::GetFullPath((Join-Path $projectFolder 'dist'))+[System.IO.Path]::DirectorySeparatorChar
if(!$outputFolder.StartsWith($buildRoot,[StringComparison]::OrdinalIgnoreCase)){throw 'Choose an output folder inside this project''s dist folder.'}
$siteFolder = Join-Path $outputFolder 'site'

if (!(Get-Command go -ErrorAction SilentlyContinue)) {
    throw 'Go 1.25 or later is required to build the launcher. Download it from https://go.dev/dl/.'
}
if (!$WithoutVideos -and (Get-ChildItem -LiteralPath (Join-Path $projectFolder 'wallpapers') -Filter '*.mp4' -File).Count -ne 15) {
    throw 'The 15 video backgrounds are missing. Copy wallpapers/ from the Stillroom release ZIP first, or use -WithoutVideos for a smaller development package.'
}

New-Item -ItemType Directory -Path $siteFolder -Force | Out-Null
$appVersion = (Get-Content (Join-Path $projectFolder 'launcher/VERSION') -Raw).Trim()
$webVersion = (Get-Content -LiteralPath (Join-Path $projectFolder 'web-update.json') -Raw | ConvertFrom-Json).version
if ($appVersion -notmatch '^\d+(\.\d+){0,3}$') { throw 'The release version must be numeric.' }
$packagedSiteFiles = [System.Collections.Generic.List[string]]::new()
$packagedMusicFiles = @()
if ($MusicToolsDirectory) {
    $musicSource = (Resolve-Path -LiteralPath $MusicToolsDirectory).Path
    if (!(Test-Path -LiteralPath (Join-Path $musicSource 'yt-dlp.exe'))) { throw 'The music tools folder must contain yt-dlp.exe.' }
    $musicDestination = Join-Path $outputFolder 'tools'
    New-Item -ItemType Directory -Path $musicDestination -Force | Out-Null
    if ($IncludeMusicWorker) {
        $archive = Join-Path $musicDestination 'yt-dlp.pyz'
        $digest = '64dc23fcd1838b1c085d20b4e60c63add7d8847f93348f58f28dc91ddf9a07cf'
        if (!(Test-Path -LiteralPath $archive) -or (Get-FileHash -LiteralPath $archive).Hash -ne $digest) {
            Invoke-WebRequest 'https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp' -OutFile $archive
        }
        if ((Get-FileHash -LiteralPath $archive).Hash -ne $digest) { throw 'Music worker checksum mismatch.' }
        $packagedMusicFiles += Get-Item -LiteralPath $archive
    }
    foreach ($name in @('yt-dlp.exe','deno.exe','ffmpeg.exe','yt-dlp-LICENSE.txt','yt-dlp-THIRD-PARTY-LICENSES.txt','yt-dlp-NOTICES.txt','deno-LICENSE.txt','ffmpeg-LICENSE.txt','SHA2-256SUMS')) {
        $sourceFile = Join-Path $musicSource $name
        if (Test-Path -LiteralPath $sourceFile) {
            Copy-Item -LiteralPath $sourceFile -Destination $musicDestination -Force
            $packagedMusicFiles += Get-Item -LiteralPath (Join-Path $musicDestination $name)
        }
    }
}
Push-Location (Join-Path $projectFolder 'launcher')
$previousOS = $env:GOOS
$previousArch = $env:GOARCH
try {
    $env:GOOS = 'windows'
    $env:GOARCH = 'amd64'
    & go build -trimpath -ldflags "-s -w -H=windowsgui -X main.launcherVersion=$appVersion" -o (Join-Path $outputFolder 'Stillroom.exe') .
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
    Get-ChildItem -LiteralPath (Join-Path $projectFolder $folder) -Recurse -File | ForEach-Object { $packagedSiteFiles.Add($_.FullName.Substring($projectFolder.Length+1).Replace('\','/')) }
}
foreach ($file in @('index.html','manifest.json','update-config.json','icon-16.png','icon-48.png','icon-128.png')) {
    Copy-Item -LiteralPath (Join-Path $projectFolder $file) -Destination $siteFolder -Force
    $packagedSiteFiles.Add($file)
}
$siteManifest=Join-Path $siteFolder 'manifest.json'
$meta=Get-Content -LiteralPath $siteManifest -Raw -Encoding UTF8 | ConvertFrom-Json
$meta.version=$webVersion
[IO.File]::WriteAllText($siteManifest,($meta|ConvertTo-Json -Depth 20),[Text.UTF8Encoding]::new($false))
$siteHtml=Join-Path $siteFolder 'index.html'
[IO.File]::WriteAllText($siteHtml,[IO.File]::ReadAllText($siteHtml).Replace('<head>',("<head><meta name="+[char]34+"stillroom-desktop"+[char]34+" content="+[char]34+$webVersion+[char]34+">")),[Text.UTF8Encoding]::new($false))
if (!$WithoutVideos) {
    $videos = Join-Path $siteFolder 'wallpapers'
    New-Item -ItemType Directory -Path $videos -Force | Out-Null
    Get-ChildItem -LiteralPath (Join-Path $projectFolder 'wallpapers') -File -Filter '*.mp4' | Copy-Item -Destination $videos -Force
    Get-ChildItem -LiteralPath (Join-Path $projectFolder 'wallpapers') -File -Filter '*.mp4' | ForEach-Object {$packagedSiteFiles.Add('wallpapers/'+$_.Name)}
}

Copy-Item -LiteralPath (Join-Path $projectFolder 'launcher/pip.ico') -Destination (Join-Path $siteFolder 'favicon.ico') -Force
$packagedSiteFiles.Add('favicon.ico')

Copy-Item -LiteralPath (Join-Path $projectFolder 'WINDOWS-APP.md') -Destination (Join-Path $outputFolder 'README.md') -Force
$goRootPath = (& go env GOROOT).Trim()
if ($LASTEXITCODE -ne 0) { throw 'Could not locate the Go runtime license.' }
Copy-Item -LiteralPath (Join-Path $goRootPath 'LICENSE') -Destination (Join-Path $outputFolder 'GO-LICENSE.txt') -Force
if ($FolderOnly) { Write-Output "Built $outputFolder"; return }
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zipPath = Join-Path $projectFolder 'dist/Stillroom-Windows-x64.zip'
# Zip only this build's explicit file list, so previous development packages cannot
# accidentally add unrelated output to the download.
$zipStream = [System.IO.File]::Open($zipPath, [System.IO.FileMode]::Create)
$zip = [System.IO.Compression.ZipArchive]::new($zipStream, [System.IO.Compression.ZipArchiveMode]::Create)
try {
    $files = @(foreach($name in @('Stillroom.exe','README.md','GO-LICENSE.txt')){Get-Item -LiteralPath (Join-Path $outputFolder $name)}) + @(foreach($name in $packagedSiteFiles){Get-Item -LiteralPath (Join-Path $siteFolder $name)}) + $packagedMusicFiles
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

# Self-updates include the launcher and website, with existing videos preserved.
$updateManifest = Join-Path $projectFolder 'dist/update-manifest.json'
[System.IO.File]::WriteAllText($updateManifest,(@{format=1;version=$appVersion;webVersion=$webVersion}|ConvertTo-Json),[System.Text.UTF8Encoding]::new($false))
$updateZipPath = Join-Path $projectFolder 'dist/Stillroom-Update-x64.zip'
$updateStream = [System.IO.File]::Open($updateZipPath,[System.IO.FileMode]::Create)
$updateZip = [System.IO.Compression.ZipArchive]::new($updateStream,[System.IO.Compression.ZipArchiveMode]::Create)
try {
    foreach($name in @('Stillroom.exe','README.md','GO-LICENSE.txt')){[System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($updateZip,(Join-Path $outputFolder $name),$name,[System.IO.Compression.CompressionLevel]::Optimal)|Out-Null}
    foreach($name in $packagedSiteFiles){if($name.StartsWith('wallpapers/')){continue};[System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($updateZip,(Join-Path $siteFolder $name),('site/'+$name),[System.IO.Compression.CompressionLevel]::Optimal)|Out-Null}
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($updateZip,$updateManifest,'update-manifest.json',[System.IO.Compression.CompressionLevel]::Optimal)|Out-Null
} finally {$updateZip.Dispose();$updateStream.Dispose()}
$windows=@{format=1;version=$appVersion;url="https://github.com/RDXFGXY1/stillroom/releases/download/v$appVersion/Stillroom-Update-x64.zip";sha256=(Get-FileHash -LiteralPath $updateZipPath -Algorithm SHA256).Hash.ToLower();size=(Get-Item -LiteralPath $updateZipPath).Length}
[System.IO.File]::WriteAllText((Join-Path $projectFolder 'dist/windows-update.json'),($windows|ConvertTo-Json),[System.Text.UTF8Encoding]::new($false))
Write-Output "Built $updateZipPath (metadata in dist/windows-update.json)"
[System.IO.File]::WriteAllText((Join-Path $projectFolder 'dist/launcher-build.json'),(@{version=$appVersion;folder=$outputFolder;icon=(Join-Path $siteFolder 'favicon.ico')}|ConvertTo-Json),[System.Text.UTF8Encoding]::new($false))
