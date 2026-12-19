param([string]$Setup='dist/Stillroom-Setup-local-test.exe',[switch]$ExpectFailure,[switch]$IsolatedIdentity)
$ErrorActionPreference='Stop'
$project=Split-Path -Parent $PSScriptRoot
$registration='HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{6D72D5B7-65EB-4CE0-B6D4-D9A938A41F7C}_is1'
if($IsolatedIdentity){$registration='HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{6D72D5B7-65EB-4CE0-B6D4-D9A938A41F7D}_is1'}
if(Test-Path $registration){throw 'An existing Stillroom setup registration is present. The isolated test will not replace it.'}
$shortcut=Join-Path ([Environment]::GetFolderPath('StartMenu')) $(if($IsolatedIdentity){'Programs/Stillroom Release Test/Stillroom.lnk'}else{'Programs/Stillroom/Stillroom.lnk'})
if(Test-Path $shortcut){throw 'An existing Stillroom Start menu shortcut is present. The isolated test will not replace it.'}
$runKey='HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$startupBefore=(Get-ItemProperty $runKey -Name Stillroom -ErrorAction SilentlyContinue).Stillroom
$version=(Get-Content (Join-Path $project 'launcher/VERSION') -Raw).Trim()
$webVersion=(Get-Content (Join-Path $project 'web-update.json') -Raw|ConvertFrom-Json).version
$name='setup-'+[guid]::NewGuid().ToString('N')
$testRoot=Join-Path $project ('dist/'+$name)
$install=Join-Path $testRoot 'app'
$profile=Join-Path $testRoot 'userdata'
New-Item -ItemType Directory -Path (Join-Path $testRoot 'installer'),(Join-Path $profile 'Stillroom/workspace') -Force | Out-Null
$setupPath=Join-Path $testRoot 'installer/setup.exe'
$source=if([System.IO.Path]::IsPathRooted($Setup)){$Setup}else{Join-Path $project $Setup}
Copy-Item -LiteralPath $source -Destination $setupPath
$marker=Join-Path $profile 'Stillroom/workspace/keep-note.txt'
[System.IO.File]::WriteAllText($marker,'Keep my saved workspace')
$process=$null;$appProcess=$null;$oldLocal=$env:LOCALAPPDATA
$log=Join-Path $testRoot 'install.log'
try{
    $arguments=@('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/SP-',('/DIR="'+$install+'"'),'/TASKS=',('/LOG="'+$log+'"'))
    $process=Start-Process -FilePath $setupPath -ArgumentList $arguments -WindowStyle Hidden -PassThru
    $clock=[System.Diagnostics.Stopwatch]::StartNew()
    while(!$process.WaitForExit(1000)){if($clock.Elapsed.TotalMinutes -gt 12){Stop-Process -Id $process.Id;throw 'Setup test timed out.'}}
    if($ExpectFailure){
        if($process.ExitCode -eq 0 -or (Test-Path (Join-Path $install 'Stillroom.exe')) -or (Test-Path $registration)){throw 'An invalid download was not rejected before installing.'}
        Write-Output ('Invalid download was rejected with exit code '+$process.ExitCode+'. No app was installed.')
        exit 0
    }
    if($process.ExitCode -ne 0){throw ('Setup failed with exit code '+$process.ExitCode+'. See '+$log)}
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive=[System.IO.Compression.ZipFile]::OpenRead((Join-Path $project 'dist/Stillroom-Windows-x64.zip'))
    $verified=0
    try{
        foreach($entry in $archive.Entries){
            if($entry.FullName.EndsWith('/')){continue}
            $target=[System.IO.Path]::GetFullPath((Join-Path $install $entry.FullName))
            if(!$target.StartsWith($install+[System.IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)){throw 'Unsafe package entry.'}
            if(!(Test-Path $target)-or(Get-Item $target).Length -ne $entry.Length){throw ('Missing installed file: '+$entry.FullName)}
            $stream=$entry.Open();$sha=[System.Security.Cryptography.SHA256]::Create()
            try{$expected=[BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-','')}finally{$stream.Dispose();$sha.Dispose()}
            if((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash -ne $expected){throw ('Installed file differs: '+$entry.FullName)}
            $verified++
        }
    }finally{$archive.Dispose()}
    if(!(Test-Path $shortcut)){throw 'Start menu shortcut was not created.'}
    $registered=Get-ItemProperty $registration
    if($registered.DisplayVersion -ne $version){throw 'Wrong installed version in Windows Apps.'}
    $exe=(Resolve-Path (Join-Path $install 'Stillroom.exe')).Path
    $env:LOCALAPPDATA=$profile
    $appProcess=Start-Process -FilePath $exe -ArgumentList @('--headless','--no-browser','--port','4189') -WindowStyle Hidden -PassThru
    $env:LOCALAPPDATA=$oldLocal
    $health=$null
    for($attempt=0;$attempt -lt 20;$attempt++){try{$health=Invoke-RestMethod 'http://127.0.0.1:4189/_stillroom/health';break}catch{Start-Sleep -Milliseconds 250}}
    if($health.version -ne $webVersion -or $health.launcher_version -ne $version){throw 'Installed app did not start with the expected version.'}
    $bootstrap=Invoke-RestMethod 'http://127.0.0.1:4189/update-config.json'
    if($bootstrap.together.apiBase -ne 'https://stillroom-together.stillroom-together-server.workers.dev'){throw 'Installed Together bootstrap is missing'}
    $motion=Invoke-WebRequest 'http://127.0.0.1:4189/js/motion.js'
    if($motion.StatusCode -ne 200){throw 'Installed motion runtime is unavailable'}
    Write-Output ("Installed $verified verified files from the downloaded ZIP. Start menu, Windows Apps registration, and launcher $version work.")
}finally{
    $env:LOCALAPPDATA=$oldLocal
    if($appProcess -and !$appProcess.HasExited){$owned=Get-Process -Id $appProcess.Id -ErrorAction SilentlyContinue;if($owned.Path -eq (Join-Path $install 'Stillroom.exe')){Stop-Process -Id $appProcess.Id}}
    $uninstaller=Join-Path $install 'unins000.exe'
    if(Test-Path $uninstaller){
        $uninstall=Start-Process -FilePath $uninstaller -ArgumentList @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART',('/LOG="'+(Join-Path $testRoot 'uninstall.log')+'"')) -WindowStyle Hidden -PassThru
        $uninstall.WaitForExit(60000)|Out-Null
        for($attempt=0;$attempt -lt 20 -and (Test-Path $registration);$attempt++){Start-Sleep -Milliseconds 250}
        if(Test-Path $registration){throw 'The test uninstaller registration was not removed.'}
        if((Get-Content -LiteralPath $marker -Raw) -ne 'Keep my saved workspace'){throw 'Saved data did not survive uninstall.'}
        $startupAfter=(Get-ItemProperty $runKey -Name Stillroom -ErrorAction SilentlyContinue).Stillroom
        if($startupAfter -ne $startupBefore){throw 'An unrelated Windows startup entry changed.'}
        Write-Output 'Uninstall removed the test app registration and preserved saved workspace data and existing startup preferences.'
    }
}
