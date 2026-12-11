$ErrorActionPreference='Stop'
$project=Split-Path -Parent $PSScriptRoot
$configuration=Get-Content -LiteralPath (Join-Path $project 'together-config.json') -Raw | ConvertFrom-Json
$path=Join-Path $project 'update-config.json'
$bootstrap=Get-Content -LiteralPath $path -Raw | ConvertFrom-Json
$bootstrap | Add-Member -NotePropertyName together -NotePropertyValue $configuration -Force
[IO.File]::WriteAllText($path,($bootstrap | ConvertTo-Json -Depth 10)+"`n",[Text.UTF8Encoding]::new($false))
