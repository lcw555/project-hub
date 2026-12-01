$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$root = Split-Path $repo -Parent
$fixture = Join-Path $repo 'fixtures\vite-demo'
$localDir = Join-Path $repo '.local'
New-Item -ItemType Directory -Path $localDir -Force | Out-Null
$configPath = Join-Path $localDir 'config.json'
if (Test-Path $configPath) { Write-Host "Existing config kept: $configPath"; exit 0 }
if (-not (Test-Path (Join-Path $fixture 'server.mjs'))) { throw 'Missing fixture' }
$config = @{
  roots = @($root)
  actions = @(@{ projectPath=$fixture; id='dev'; name='Start safe demo'; executable='node'; args=@('server.mjs'); workingDirectory='.' })
}
$config | ConvertTo-Json -Depth 8 | Set-Content -Path $configPath -Encoding UTF8
Write-Host "Created local-only config: $configPath"
Write-Host 'Only the demo fixture has an approved executable action; other projects are read-only.'
