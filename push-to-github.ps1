param(
  [string]$Message = "chore: update Shiv Rashtra Sena website ($(Get-Date -Format 'yyyy-MM-dd HH:mm'))"
)

$ErrorActionPreference = 'Stop'
$RepoUrl = 'https://github.com/nectradigitalshai/ShivRastraSena.git'

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Write-Host "ERROR: Git is not installed on this computer." -ForegroundColor Red
  Write-Host "Install Git for Windows from: https://git-scm.com/download/win" -ForegroundColor Yellow
  exit 1
}

Set-Location $PSScriptRoot

if (-not (Test-Path '.git')) {
  git init -b main
  git remote add origin $RepoUrl
} else {
  $remotes = git remote
  if ($remotes -notcontains 'origin') {
    git remote add origin $RepoUrl
  } else {
    git remote set-url origin $RepoUrl
  }
}

git add -A
$status = git status --porcelain
if (-not $status) {
  Write-Host "No changes to push. Repository is already up to date." -ForegroundColor Green
  exit 0
}

git commit -m $Message
git push -u origin main
Write-Host "Successfully pushed to $RepoUrl (main)" -ForegroundColor Green
