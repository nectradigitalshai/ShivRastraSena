@echo off
title Shiv Rashtra Sena - Auto Push to GitHub
echo Starting automatic GitHub sync (nectradigitalshai/ShivRastraSena -> main)...
echo Keep this window open while editing. Press Ctrl+C to stop.
cd /d "%~dp0\.."
node scripts\auto-push-github.js --watch
pause
