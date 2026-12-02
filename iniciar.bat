@echo off
REM Doble clic para abrir Keystation Piano en el navegador.
cd /d "%~dp0"
if not exist node_modules (
  echo Instalando dependencias por primera vez...
  call npm install
)
call npm run start
