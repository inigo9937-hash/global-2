@echo off
chcp 65001 >nul
echo ============================================================================
echo   INICIANDO ECOSISTEMA COMPLETO EN TU ORDENADOR (LOCALHOST)
echo ============================================================================
start "CivisKalma Suite v4 (8090)" cmd /k "cd /d %~dp0civiskalma-platform && python server.py"
start "Banco Central CivisData (8095)" cmd /k "cd /d %~dp0civisdata-warehouse && set PORT=8095 && python server.py"
start "PRISMA-ERGO v2.1 (8085)" cmd /k "cd /d %~dp0prisma-ergo && set PORT=8085 && python server.py"
timeout /t 2 >nul
start http://localhost:8090
start http://localhost:8095
echo Listo. Las aplicaciones se han abierto en tu navegador.
pause
