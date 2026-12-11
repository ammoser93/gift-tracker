param(
  [string]$Version = ""
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$versionJsonPath = Join-Path $root "version.json"
$versionJsPath = Join-Path $root "js\version.js"
$swPath = Join-Path $root "sw.js"

$current = Get-Content $versionJsonPath -Raw | ConvertFrom-Json
if ([string]::IsNullOrWhiteSpace($Version)) {
  $Version = $current.version
}

$date = (Get-Date).ToString("yyyy-MM-dd")
$commit = (git -C $root rev-parse --short=7 HEAD).Trim()

$json = @"
{
  "version": "$Version",
  "date": "$date",
  "commit": "$commit"
}
"@
Set-Content -Path $versionJsonPath -Value $json -Encoding UTF8

$versionJs = Get-Content $versionJsPath -Raw
$versionJs = $versionJs -replace "version: '[^']*'", "version: '$Version'"
$versionJs = $versionJs -replace "date: '[^']*'", "date: '$date'"
$versionJs = $versionJs -replace "commit: '[^']*'", "commit: '$commit'"
Set-Content -Path $versionJsPath -Value $versionJs -NoNewline -Encoding UTF8

$sw = Get-Content $swPath -Raw
$sw = $sw -replace "const CACHE_VERSION = '[^']*'", "const CACHE_VERSION = 'v$Version-$commit'"
Set-Content -Path $swPath -Value $sw -NoNewline -Encoding UTF8

Write-Output "Stamped v$Version ($date, $commit) in version.json, js/version.js, and sw.js"
