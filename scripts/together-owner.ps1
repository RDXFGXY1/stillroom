param([Parameter(ValueFromRemainingArguments=$true)][string[]]$OwnerArguments)
$ErrorActionPreference='Stop'
$server=Join-Path (Split-Path -Parent $PSScriptRoot) 'together-server'
$ownerFile=Join-Path $server '.owner.json'
if(!(Test-Path -LiteralPath $ownerFile)){throw 'No local owner credentials. Run together-server/scripts/provision-owner.mjs with the deployed server URL first.'}
$owner=Get-Content -LiteralPath $ownerFile -Raw | ConvertFrom-Json
$previousUrl=$env:TOGETHER_API_URL
$previousToken=$env:TOGETHER_ADMIN_TOKEN
try{
 $env:TOGETHER_API_URL=$owner.apiBase
 $env:TOGETHER_ADMIN_TOKEN=$owner.adminToken
 & node (Join-Path $server 'scripts/admin.mjs') @OwnerArguments
 if($LASTEXITCODE -ne 0){throw 'Owner command failed.'}
}finally{
 $env:TOGETHER_API_URL=$previousUrl
 $env:TOGETHER_ADMIN_TOKEN=$previousToken
}
