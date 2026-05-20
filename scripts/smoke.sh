#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:3000}"
TRUSTED_ORIGIN="${TRUSTED_ORIGIN:-http://localhost:5173}"
EVIL_ORIGIN="${EVIL_ORIGIN:-http://evil.local}"

echo "1. Проверка health с доверенным Origin"
curl -i "$BASE_URL/health" -H "Origin: $TRUSTED_ORIGIN"

echo
echo "2. Блокировка недоверенного Origin"
curl -i "$BASE_URL/items" -H "Origin: $EVIL_ORIGIN"

echo
echo "3. Демонстрация лимита POST /items"
for i in $(seq 1 12); do
  curl -s -o /dev/null -w "request $i => HTTP %{http_code}\n" \
    -X POST "$BASE_URL/items" \
    -H "Origin: $TRUSTED_ORIGIN" \
    -H "Content-Type: application/json" \
    -d "{\"name\":\"Item $i\"}"
done
