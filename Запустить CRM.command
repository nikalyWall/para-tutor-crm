#!/bin/zsh
set -eu
cd "${0:A:h}"
source scripts/local-env.sh
if ! docker info >/dev/null 2>&1; then
 colima start --activate=false
fi
if ! supabase status >/dev/null 2>&1; then
 npm run services
fi
if [[ ! -f .env.local ]]; then npm run setup; fi
npm run seed
if ! curl -fsS http://127.0.0.1:8765/api -H 'content-type: application/json' -d '{"action":"state"}' >/dev/null 2>&1; then
 if [[ ! -f .next/BUILD_ID ]]; then npm run build; fi
 node scripts/start-local.mjs 8765
fi
for i in {1..30}; do
 if curl -fsS http://127.0.0.1:8765/api -H 'content-type: application/json' -d '{"action":"state"}' >/dev/null 2>&1; then
   if [[ "${1:-}" != "--check" ]]; then open http://127.0.0.1:8765; fi
   node scripts/start-worker.mjs
   node scripts/ops.mjs --start
   echo 'Пара доступна на http://127.0.0.1:8765'
   exit 0
 fi
 sleep 1
done
echo 'Сервер не ответил. Проверьте .tools/8765.log'
exit 1
