param([switch]$NoBrowser)

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
$apiRoot = Join-Path $repoRoot "apps\api"
$webRoot = Join-Path $repoRoot "apps\web"
$python = Join-Path $apiRoot ".venv\Scripts\python.exe"
$vite = Join-Path $repoRoot "node_modules\vite\bin\vite.js"
$web = "http://127.0.0.1:5173/"
$api = "http://127.0.0.1:8000"
$logs = Join-Path $repoRoot "runtime-logs"

function Test-Ready([int]$Port) {
  try {
    if ($Port -eq 8000) {
      $schema = Invoke-RestMethod "$api/openapi.json" -TimeoutSec 3 -MaximumRedirection 0
      return ($schema.paths.'/garden/tiles'.get -and $schema.paths.'/entries/{entry_id}/extract'.post -and
        (Invoke-RestMethod "$api/health" -TimeoutSec 3 -MaximumRedirection 0).status -eq "ok")
    }
    $page = Invoke-WebRequest $web -UseBasicParsing -TimeoutSec 3 -MaximumRedirection 0
    return ($page.Content.Contains("<title>Task Garden</title>") -and $page.Content.Contains("/src/main.tsx"))
  } catch {
    return $false
  }
}

function Test-Existing([int]$Port) {
  $listeners = [System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()
  if (-not ($listeners | Where-Object { $_.Port -eq $Port -and $_.Address.ToString() -in @("127.0.0.1", "0.0.0.0", "::") })) {
    return $false
  }
  if (-not (Test-Ready $Port)) {
    throw "Port $Port is in use, but Task Garden did not respond. Check that port before retrying. No processes were stopped."
  }
  return $true
}

function Start-ServiceProcess($Name, $Executable, $Folder, $Arguments, $Port) {
  $errorLog = Join-Path $logs "$Name.err.log"
  $child = Start-Process -FilePath $Executable -WorkingDirectory $Folder -ArgumentList $Arguments -WindowStyle Hidden -PassThru -RedirectStandardError $errorLog -RedirectStandardOutput (Join-Path $logs "$Name.log")
  for ($i = 0; $i -lt 30; $i++) {
    if ($child.HasExited) { break }
    if (Test-Ready $Port) { return }
    Start-Sleep -Milliseconds 400
  }
  throw "$Name did not start on port $Port. Check $errorLog."
}

$apiReady = Test-Existing 8000
$webReady = Test-Existing 5173
if (-not (Test-Path -LiteralPath $python)) { throw "Backend virtualenv missing. See README.md for setup." }
if (-not (Test-Path -LiteralPath $vite)) { throw "Web dependencies missing. Run npm ci from the project root." }
New-Item -ItemType Directory -Force -Path $logs | Out-Null

if (-not $apiReady) {
  New-Item -ItemType Directory -Force -Path (Join-Path $repoRoot "data\sqlite") | Out-Null
  Write-Host "Checking database migrations..."
  Push-Location $apiRoot
  try {
    & $python -m alembic upgrade head
    if ($LASTEXITCODE -ne 0) { throw "Database migration failed. API not started." }
  } finally {
    Pop-Location
  }
  Start-ServiceProcess "api" $python $apiRoot "-m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --reload-dir app" 8000
}
if (-not $webReady) {
  Start-ServiceProcess "web" "node.exe" $webRoot """$vite"" --host 127.0.0.1 --port 5173 --strictPort" 5173
}
Write-Host "Task Garden is ready at $web" -ForegroundColor Green
if (-not $NoBrowser) { Start-Process -FilePath $web }
