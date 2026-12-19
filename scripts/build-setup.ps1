param([string]$Compiler='',[string]$TestBundleURL='',[string]$OutputName='Stillroom-Setup-x64',[switch]$IsolatedTest)
$ErrorActionPreference='Stop'
$project=Split-Path -Parent $PSScriptRoot
if(!$Compiler){
    $candidates=@((Join-Path $env:LOCALAPPDATA 'Programs/Inno Setup 6/ISCC.exe'),(Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6/ISCC.exe'),(Join-Path $env:ProgramFiles 'Inno Setup 6/ISCC.exe'))
    $Compiler=$candidates|Where-Object {Test-Path $_}|Select-Object -First 1
}
if(!$Compiler){throw 'Inno Setup 6.6 or later is required. Install it from https://jrsoftware.org/isdl.php.'}
$portable=Join-Path $project 'dist/Stillroom-Windows-x64.zip'
if(!(Test-Path $portable)){throw 'Build the Windows portable package first with scripts/build-launcher.ps1.'}
$version=(Get-Content (Join-Path $project 'launcher/VERSION') -Raw).Trim()
$webVersion=(Get-Content (Join-Path $project 'web-update.json') -Raw|ConvertFrom-Json).version
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip=[System.IO.Compression.ZipFile]::OpenRead($portable)
try{
    $entry=$zip.GetEntry('site/manifest.json')
    if(!$entry){throw 'The portable package has no app manifest.'}
    $reader=[System.IO.StreamReader]::new($entry.Open())
    try{$packagedVersion=($reader.ReadToEnd()|ConvertFrom-Json).version}finally{$reader.Dispose()}
    if($packagedVersion -ne $webVersion){throw 'The portable package version is stale. Rebuild it before compiling setup.'}
    if(@($zip.Entries|Where-Object {$_.FullName -like 'site/wallpapers/*.mp4'}).Count -ne 15){throw 'Setup requires the complete portable package with all 15 video scenes.'}
}finally{$zip.Dispose()}
$hash=(Get-FileHash -LiteralPath $portable -Algorithm SHA256).Hash.ToLowerInvariant()
$buildMetadata=Join-Path $project 'dist/launcher-build.json'
$icon=if(Test-Path $buildMetadata){(Get-Content $buildMetadata -Raw|ConvertFrom-Json).icon}else{Join-Path $project 'dist/Stillroom-Windows-x64/site/favicon.ico'}
if(!(Test-Path $icon)){throw 'The launcher build icon is missing. Build the Windows package first.'}
$arguments=@('/Qp',"/DStillroomVersion=$version","/DBundleSHA256=$hash","/DSetupIcon=$icon","/F$OutputName")
if($TestBundleURL){
    if($OutputName -eq 'Stillroom-Setup-x64'){throw 'Test download URLs must use a separate output name.'}
    if($TestBundleURL -notmatch '^http://127\.0\.0\.1:\d+/'){throw 'Test download overrides must stay on loopback.'}
    $arguments+="/DBundleURL=$TestBundleURL"
}
if($IsolatedTest){if(!$TestBundleURL -or $OutputName -eq 'Stillroom-Setup-x64'){throw 'An isolated installer test needs a loopback bundle URL and distinct output name.'};$arguments+='/DReleaseTest=1'}
$arguments+=(Join-Path $project 'packaging/stillroom.iss')
& $Compiler @arguments
if($LASTEXITCODE -ne 0){throw 'The Stillroom installer build failed.'}
Write-Output ('Built '+(Join-Path $project ('dist/'+$OutputName+'.exe')))
