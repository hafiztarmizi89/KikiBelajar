@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel%==0 (
  node server-node\server.js
) else (
  where python >nul 2>nul
  if %errorlevel%==0 (
    python server-python\server.py
  ) else (
    echo Node.js atau Python belum dipasang. Pasang salah satu: https://nodejs.org atau https://www.python.org/downloads/
  )
)
pause
