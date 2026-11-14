@echo off
rem Starts Flareonix: API (port 8000) and web app (port 5173), each in its own window.
rem Close those windows to stop the servers.

start "Flareonix API (port 8000)" /D "%~dp0backend" cmd /k uv run uvicorn app.main:app --reload --port 8000
start "Flareonix Web (port 5173)" /D "%~dp0frontend" cmd /k npm run dev -- --port 5173 --strictPort

rem Give both servers a moment, then open the app.
timeout /t 6 /nobreak >nul
start "" http://localhost:5173
