# Запускать после команды:
# npm run start:training

Write-Host "1. Проверка health с доверенным Origin"
curl.exe -i http://127.0.0.1:3000/health -H "Origin: http://localhost:5173"

Write-Host "`n2. Блокировка недоверенного Origin"
curl.exe -i http://127.0.0.1:3000/items -H "Origin: http://evil.local"

Write-Host "`n3. Добавление элемента"
curl.exe -i -X POST http://127.0.0.1:3000/items -H "Origin: http://localhost:5173" -H "Content-Type: application/json" -d "{`"name`":`"Новый элемент`"}"

Write-Host "`n4. Демонстрация лимита POST /items. В учебном режиме лимит 10 запросов в минуту"
for ($i = 1; $i -le 12; $i++) {
  curl.exe -s -o NUL -w "request $i => HTTP %{http_code}`n" -X POST http://127.0.0.1:3000/items -H "Origin: http://localhost:5173" -H "Content-Type: application/json" -d "{`"name`":`"Item $i`"}"
}
