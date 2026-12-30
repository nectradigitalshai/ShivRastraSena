Write-Host "Starting Shiv Rashtra Sena Digital Organization Management System..." -ForegroundColor Yellow

Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\backend'; node src/server.js"
Start-Sleep -Seconds 2
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\web'; npm.cmd run dev"

Write-Host ""
Write-Host "  Node.js API : http://localhost:4500/api/health" -ForegroundColor Green
Write-Host "  Next.js Web : http://localhost:3000" -ForegroundColor Green
Write-Host "  Admin Panel : http://localhost:3000/admin" -ForegroundColor Cyan
Write-Host ""
