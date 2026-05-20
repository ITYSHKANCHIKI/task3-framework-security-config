# Запускать после команды:
# npm run start:production

Write-Host "1. Проверка health с доверенным Origin"
curl.exe -i http://127.0.0.1:8080/health -H "Origin: https://example.com"

Write-Host "`n2. Блокировка недоверенного Origin. В production ответ специально короткий"
curl.exe -i http://127.0.0.1:8080/items -H "Origin: https://evil.local"

Write-Host "`n3. Демонстрация строгого лимита POST /items. В production лимит 5 запросов в минуту"
for ($i = 1; $i -le 7; $i++) {
  curl.exe -s -o NUL -w "request $i => HTTP %{http_code}`n" -X POST http://127.0.0.1:8080/items -H "Origin: https://example.com" -H "Content-Type: application/json" -d "{`"name`":`"Prod Item $i`"}"
}
