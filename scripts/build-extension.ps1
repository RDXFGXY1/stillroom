$ErrorActionPreference='Stop'
& (Join-Path $PSScriptRoot 'sync-together-config.ps1')
$projectFolder=Split-Path -Parent $PSScriptRoot
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$stream=[System.IO.File]::Open((Join-Path $projectFolder 'stillroom.zip'),[System.IO.FileMode]::Create)
$zip=[System.IO.Compression.ZipArchive]::new($stream,[System.IO.Compression.ZipArchiveMode]::Create)
try{
    $files=@(foreach($name in @('index.html','manifest.json','background.js','update-config.json','together-config.json','icon-16.png','icon-48.png','icon-128.png','README.md','INSTALL.md','UPDATES.md','WINDOWS-APP.md','WEBSITE.md','STUDY-PLANS.md','TOGETHER.md','examples/module-study-plan.yaml')){Get-Item -LiteralPath (Join-Path $projectFolder $name)})+@(Get-ChildItem -LiteralPath (Join-Path $projectFolder 'js'),(Join-Path $projectFolder 'css'),(Join-Path $projectFolder 'assets'),(Join-Path $projectFolder 'fonts'),(Join-Path $projectFolder 'vendor'),(Join-Path $projectFolder 'wallpapers') -Recurse -File | Where-Object {$_.Extension -ne '.md'})
    foreach($file in $files){$relative=$file.FullName.Substring($projectFolder.Length+1).Replace('\','/');$compression=[System.IO.Compression.CompressionLevel]::Optimal;if($file.Extension -eq '.mp4'){$compression=[System.IO.Compression.CompressionLevel]::NoCompression};[System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$file.FullName,$relative,$compression)|Out-Null}
}finally{$zip.Dispose();$stream.Dispose()}
Write-Output 'Built stillroom.zip'
