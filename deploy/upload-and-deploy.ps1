param(
  [string]$ServerHost = "200.97.181.227",
  [string]$ServerUser = "root",
  [int]$Port = 22,
  [string]$RemoteDir = "/var/www/sena.aryanexplus.io"
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$Archive = Join-Path $env:TEMP "srs-deploy.tar.gz"

if (Test-Path $Archive) { Remove-Item $Archive -Force }

Write-Host "[1/4] Packaging clean source bundle (excluding node_modules, .next, DB files, mobile_flutter)..." -ForegroundColor Cyan
Set-Location $Root
tar.exe -czf $Archive `
  --exclude="node_modules" `
  --exclude=".next" `
  --exclude="mobile_flutter" `
  --exclude=".git" `
  --exclude="backend/data/*.db" `
  --exclude="backend/data/*.db-shm" `
  --exclude="backend/data/*.db-wal" `
  --exclude="*.log" `
  backend web database deploy

if ($LASTEXITCODE -ne 0 -or -not (Test-Path $Archive)) {
  throw "tar packaging failed (exit $LASTEXITCODE)"
}

$SizeMB = [math]::Round((Get-Item $Archive).Length / 1MB, 2)
Write-Host "Bundle ready: $Archive ($SizeMB MB)" -ForegroundColor Green

Write-Host "[2/4] Creating remote directory $RemoteDir..." -ForegroundColor Cyan
ssh.exe -p $Port "$ServerUser@$ServerHost" "mkdir -p $RemoteDir"

Write-Host "[3/4] Uploading bundle to $ServerUser@${ServerHost}..." -ForegroundColor Cyan
scp.exe -P $Port $Archive "$ServerUser@${ServerHost}:/tmp/srs-deploy.tar.gz"

Write-Host "[4/4] Extracting & running deploy-server.sh on Ubuntu VPS..." -ForegroundColor Cyan
ssh.exe -p $Port "$ServerUser@$ServerHost" "tar -xzf /tmp/srs-deploy.tar.gz -C $RemoteDir && rm -f /tmp/srs-deploy.tar.gz && chmod +x $RemoteDir/deploy/deploy-server.sh && sed -i 's/\r$//' $RemoteDir/deploy/deploy-server.sh && bash $RemoteDir/deploy/deploy-server.sh"

Remove-Item $Archive -Force -ErrorAction SilentlyContinue
Write-Host "Done! Live site: http://sena.aryanexplus.io/" -ForegroundColor Green
