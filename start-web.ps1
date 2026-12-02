$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$python = Join-Path $root '.venv\Scripts\python.exe'
$flaskDirectory = Join-Path $root 'flask_app'
$frontendDirectory = Join-Path $root 'frontend'
$npm = (Get-Command npm.cmd -ErrorAction Stop).Source
$logDirectory = Join-Path $env:TEMP 'commercial-management-system-logs'

if (-not (Test-Path -LiteralPath $python)) {
    throw "Python environment not found: $python"
}
if (-not (Test-Path -LiteralPath $flaskDirectory)) {
    throw "Flask app directory not found: $flaskDirectory"
}
if (-not (Test-Path -LiteralPath $frontendDirectory)) {
    throw "Frontend directory not found: $frontendDirectory"
}

& $python -c 'import flask, flask_wtf' 2>$null
if ($LASTEXITCODE -ne 0) {
    throw 'Flask dependencies are missing. Run: .\.venv\Scripts\python.exe -m pip install -r flask_app\requirements.txt'
}

New-Item -ItemType Directory -Force -Path $logDirectory | Out-Null

function Test-LocalPort([int]$Port) {
    $client = [System.Net.Sockets.TcpClient]::new()
    try {
        $pending = $client.BeginConnect('127.0.0.1', $Port, $null, $null)
        if (-not $pending.AsyncWaitHandle.WaitOne(500)) { return $false }
        $client.EndConnect($pending)
        return $true
    } catch {
        return $false
    } finally {
        $client.Dispose()
    }
}

if (-not (Test-LocalPort 5000)) {
    Start-Process -FilePath $python -ArgumentList 'app.py' -WorkingDirectory $flaskDirectory `
        -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logDirectory 'flask-out.log') `
        -RedirectStandardError (Join-Path $logDirectory 'flask-error.log') | Out-Null
}

if (-not (Test-LocalPort 5173)) {
    Start-Process -FilePath $npm -ArgumentList @('run', 'dev', '--', '--host', '127.0.0.1', '--strictPort') `
        -WorkingDirectory $frontendDirectory -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $logDirectory 'vite-out.log') `
        -RedirectStandardError (Join-Path $logDirectory 'vite-error.log') | Out-Null
}

$ready = $false
for ($attempt = 0; $attempt -lt 30; $attempt++) {
    if ((Test-LocalPort 5000) -and (Test-LocalPort 5173)) {
        $ready = $true
        break
    }
    Start-Sleep -Milliseconds 500
}

if (-not $ready) {
    Write-Host "Startup did not finish. Check logs in: $logDirectory"
    throw 'One or both local servers did not start.'
}

Write-Host 'Web app: http://127.0.0.1:5173'
Write-Host 'Flask API is proxied behind the web app.'
Write-Host "Logs: $logDirectory"
Start-Process 'http://127.0.0.1:5173'
