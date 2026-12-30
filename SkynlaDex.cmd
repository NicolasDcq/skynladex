@echo off
title SkynlaDex
cd /d "%~dp0"
set "PATH=%PATH%;%ProgramFiles%\nodejs"
curl -s -o nul http://localhost:5173/ && start "" http://localhost:5173/ && exit /b
start "" /b cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:5173/"
echo Laisse cette fenetre ouverte tant que tu utilises l'application.
node serveur\serveur.mjs
pause
