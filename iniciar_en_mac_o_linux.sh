#!/usr/bin/env bash
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
echo "Iniciando CivisKalma Suite v4 en http://localhost:8090 ..."
(cd "$DIR/civiskalma-platform" && PORT=8090 python3 server.py) &
PID1=$!
echo "Iniciando Banco Central CivisData en http://localhost:8095 ..."
(cd "$DIR/civisdata-warehouse" && PORT=8095 python3 server.py) &
PID2=$!
echo "Iniciando PRISMA-ERGO v2.1 en http://localhost:8085 ..."
(cd "$DIR/prisma-ergo" && PORT=8085 python3 server.py) &
PID3=$!
echo "Servidores activos (PIDs: $PID1, $PID2, $PID3). Pulsa Ctrl+C para detener."
trap "kill $PID1 $PID2 $PID3 2>/dev/null || true" EXIT
wait
