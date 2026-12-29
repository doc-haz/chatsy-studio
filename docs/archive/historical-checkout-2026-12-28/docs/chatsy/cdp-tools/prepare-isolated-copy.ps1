<#
.SYNOPSIS
  Prepare a fresh isolated CHATSY STUDIO portable copy for CDP diagnostics.

.DESCRIPTION
  Extracts the official portable ZIP into a NEW destination folder, creates
  chatsy-data/config/boot-config.json (UTF-8 without BOM) enabling local CDP
  on loopback with the chosen port, and leaves all owner data untouched.
  Never point -Destination at an existing installation or chatsy-data.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\prepare-isolated-copy.ps1 `
    -ZipPath '<ruta-al-ZIP-portable-0.4.0>' `
    -Destination (Join-Path $env:TEMP 'chatsy-cdp\portable') `
    -Port 9360
#>
param(
  [Parameter(Mandatory = $true)][string]$ZipPath,
  [Parameter(Mandatory = $true)][string]$Destination,
  [int]$Port = 9360
)

$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $ZipPath)) { throw "ZIP not found: $ZipPath" }
if ($Port -lt 1 -or $Port -gt 65534) { throw "Port must be between 1 and 65534" }
if (Test-Path -LiteralPath $Destination) {
  $existing = Get-ChildItem -LiteralPath $Destination -Force -ErrorAction SilentlyContinue
  if ($existing) { throw "Destination already exists and is not empty: $Destination" }
}

$destFull = [System.IO.Path]::GetFullPath($Destination)
if (-not (Test-Path -LiteralPath $destFull)) { New-Item -ItemType Directory -Force -Path $destFull | Out-Null }

Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::ExtractToDirectory($ZipPath, $destFull)

$marker = Join-Path $destFull 'chatsy-portable.json'
if (-not (Test-Path -LiteralPath $marker)) { throw "Extracted archive does not contain chatsy-portable.json" }

$configDir = Join-Path $destFull 'chatsy-data\config'
New-Item -ItemType Directory -Force -Path $configDir | Out-Null
$bootConfig = [ordered]@{
  'app.disable_hardware_acceleration' = $false
  'app.remote_debugging.enabled' = $true
  'app.remote_debugging.port' = $Port
  'app.user_data_path' = @{}
  'temp.user_data_relocation' = $null
} | ConvertTo-Json -Depth 5

# Important: Windows PowerShell 5.1 `Set-Content -Encoding UTF8` writes a BOM,
# which CHATSY's JSON parser rejects. Always write UTF-8 without BOM.
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText((Join-Path $configDir 'boot-config.json'), $bootConfig, $utf8NoBom)

Write-Output "Isolated copy ready: $destFull"
Write-Output "CDP endpoint after launch: http://127.0.0.1:$Port"
Write-Output "Launch: `"$destFull\CHATSY STUDIO.exe`" --remote-debugging-port=$Port"
Write-Output 'This copy contains no owner data. Use synthetic data only. Stop it by PID after tests; do not call Playwright browser.close() on real owner instances.'
