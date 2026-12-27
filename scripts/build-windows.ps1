# Build from an isolated Python environment, never from a user's running copy.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$python = Join-Path $root "output\pack-env\Scripts\python.exe"
if (!(Test-Path -LiteralPath $python)) { throw "Set up output\pack-env as described in README first." }
$stage = Join-Path $root ("output\windows\" + (Get-Date -Format "yyyyMMdd-HHmmss-fff"))
$web = Join-Path $stage "web"
$dist = Join-Path $stage "dist"
$app = Join-Path $dist "Task Garden"
$zip = Join-Path $stage "Task-Garden-Windows-x64.zip"
New-Item -ItemType Directory -Path $stage | Out-Null

Push-Location "$root\apps\web"
try {
  & npm.cmd run typecheck
  if ($LASTEXITCODE) { throw "Web typecheck failed" }
  & node "$root\node_modules\vite\bin\vite.js" build --config vite.desktop.ts --outDir $web
  if ($LASTEXITCODE) { throw "Desktop build failed" }
  # No blanket public/ copy. Include only images used by the garden.
  $manifest = Get-Content -Raw src\features\garden\asset-manifest.json | ConvertFrom-Json
  foreach ($section in $manifest.PSObject.Properties) {
    foreach ($entry in $section.Value.PSObject.Properties) {
      $src = $entry.Value.src
      if (!$src) { $src = $entry.Value.asset.src }
      if (!$src) { continue }
      if ($src -notmatch '^/assets/[a-zA-Z0-9_/-]+\.(png|webp)$') { throw "Unexpected asset path: $src" }
      New-Item -ItemType Directory -Force -Path (Split-Path "$web$src") | Out-Null
      Copy-Item -LiteralPath "public$src" -Destination "$web$src"
    }
  }
} finally { Pop-Location }

Push-Location "$root\apps\api"
try {
  & $python -c "import platform,sys; sys.exit(0 if platform.machine()=='AMD64' and sys.maxsize>2**32 else 1)"
  if ($LASTEXITCODE) { throw "Use 64-bit Python on x64 Windows." }
  & $python -m PyInstaller --onedir --console --name "Task Garden" --icon NONE --noupx --log-level WARN `
    --distpath $dist --workpath "$stage\build" --specpath $stage --paths "$root\apps\api" `
    --exclude-module psycopg --exclude-module psycopg_binary --exclude-module watchfiles `
    --add-data "$web;web" --add-data "$root\apps\api\app\db\migrations\env.py;migrations" `
    --add-data "$root\apps\api\app\db\migrations\versions\*.py;migrations\versions" desktop.py
  if ($LASTEXITCODE) { throw "Packaging failed" }
} finally { Pop-Location }

Copy-Item -LiteralPath "$root\LICENSE","$root\assets\ATTRIBUTION.md","$PSScriptRoot\Try as new user.cmd","$PSScriptRoot\START HERE.txt" -Destination $app
& node "$PSScriptRoot\windows-notices.mjs" $app
if ($LASTEXITCODE) { throw "Third-party notices failed" }
$extras = Get-ChildItem -Force -Recurse -File -LiteralPath $app | Where-Object {
  $_.FullName -ne "$app\_internal\certifi\cacert.pem" -and $_.Name -match '^\.env|\.((db|sqlite3?)(-.+)?|log|wav|webm|mp3|gguf|bin|pem|key|map)$'
}
if ($extras) { throw "Unexpected packaged files: $($extras.Name)" }
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::CreateFromDirectory($app, $zip, [IO.Compression.CompressionLevel]::Optimal, $true)
Write-Output $zip
(Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash
