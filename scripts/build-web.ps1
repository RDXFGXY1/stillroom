param([switch]$SkipVideos)
$ErrorActionPreference='Stop'
& (Join-Path $PSScriptRoot 'sync-together-config.ps1')
$project=Split-Path -Parent $PSScriptRoot
$output=Join-Path $project 'docs/app'
New-Item -ItemType Directory -Path $output -Force | Out-Null
& node (Join-Path $project 'scripts/build-activity.mjs')
if($LASTEXITCODE -ne 0){throw 'Discord Activity build failed. Run npm ci first.'}
foreach($folder in @('js','css','assets','fonts','vendor')){
    $destination=Join-Path $output $folder
    New-Item -ItemType Directory -Path $destination -Force | Out-Null
    Copy-Item -Path (Join-Path $project "$folder/*") -Destination $destination -Recurse -Force
}
foreach($file in @('icon-16.png','icon-48.png','icon-128.png','manifest.json','update-config.json','together-config.json')){Copy-Item -LiteralPath (Join-Path $project $file) -Destination $output -Force}
$version=(Get-Content (Join-Path $project 'manifest.json') -Raw|ConvertFrom-Json).version
$webConfiguration=Get-Content (Join-Path $project 'together-config.json') -Raw|ConvertFrom-Json
if($webConfiguration.webVersion){$version=$webConfiguration.webVersion}
if($version -notmatch '^\d+\.\d+\.\d+(?:-[A-Za-z0-9.-]+)?$'){throw 'Invalid online build version.'}
# Keep a release's module graph together when the browser has older cached files.
foreach($script in Get-ChildItem (Join-Path $output 'js') -Filter '*.js' -File -Recurse){
    $code=[System.IO.File]::ReadAllText($script.FullName)
    $code=[regex]::Replace($code,'((?:from\s+|import\s*)[''"])(\.[^''"]+\.js)([''"])',{param($match) $match.Groups[1].Value+$match.Groups[2].Value+'?v='+$version+$match.Groups[3].Value})
    [System.IO.File]::WriteAllText($script.FullName,$code,[System.Text.UTF8Encoding]::new($false))
}
$html=[System.IO.File]::ReadAllText((Join-Path $project 'index.html'))
$html=$html.Replace('<meta charset="utf-8">',('<meta charset="utf-8">'+"`n"+'  <meta name="stillroom-edition" content="web">'+"`n"+"  <meta name=`"stillroom-version`" content=`"$version`">"))
$html=[regex]::Replace($html,'((?:src|href)="[^"#]+\.(?:js|css))"',{param($match) $match.Groups[1].Value+'?v='+$version+'"'})
[System.IO.File]::WriteAllText((Join-Path $output 'index.html'),$html,[System.Text.UTF8Encoding]::new($false))
if(!$SkipVideos){
    if(!(Get-Command ffmpeg -ErrorAction SilentlyContinue)){throw 'FFmpeg is required to prepare the lightweight online scenes.'}
    $videoOutput=Join-Path $output 'wallpapers';New-Item -ItemType Directory -Path $videoOutput -Force | Out-Null
    foreach($video in Get-ChildItem (Join-Path $project 'wallpapers') -Filter '*.mp4' -File){
        $target=Join-Path $videoOutput $video.Name
        if((Test-Path $target)-and(Get-Item $target).Length -gt 0){continue}
        $temporary=Join-Path $project ('dist/web-'+$video.BaseName+'.mp4')
        & ffmpeg -hide_banner -loglevel error -y -i $video.FullName -map 0:v:0 -an -vf 'scale=1280:-2,fps=24' -c:v libx264 -preset fast -crf 29 -pix_fmt yuv420p -movflags +faststart -threads 4 $temporary
        if($LASTEXITCODE -ne 0){throw ('Could not encode '+$video.Name)}
        Copy-Item -LiteralPath $temporary -Destination $target -Force
        Write-Output ('Prepared online scene: '+$video.Name)
    }
}
Write-Output "Built Stillroom online $version in docs/app"
