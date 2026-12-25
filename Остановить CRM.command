#!/bin/zsh
set -eu
cd "${0:A:h}"
source scripts/local-env.sh
node scripts/ops.mjs --stop
if [[ -f .tools/worker.pid ]]; then
 worker=$(cat .tools/worker.pid)
 if ps -p "$worker" -o command= | grep -q 'scripts/worker.mjs';then kill -TERM "$worker";fi
fi
if [[ -f .tools/8765.pid ]]; then
 app=$(cat .tools/8765.pid)
 if lsof -nP -a -p "$app" -iTCP:8765 -sTCP:LISTEN | grep -q node;then kill -TERM "$app";fi
fi
if docker info >/dev/null 2>&1; then colima stop; fi
echo 'Локальная CRM остановлена. Данные сохранены.'
