# План проверок

## 1. Проверка запуска учебного режима

Команда:

```bash
npm run start:training
```

Ожидаемый результат:

- сервер запускается на `127.0.0.1:3000`;
- в журнале видно `mode=training`;
- ошибки и предупреждения подробные.

Проверка:

```bash
curl -i http://127.0.0.1:3000/health -H "Origin: http://localhost:5173"
```

Ожидаемый результат:

- HTTP `200`;
- в ответе есть `status: ok`;
- в ответе есть `mode: training`;
- есть защитные заголовки.

## 2. Проверка запуска боевого режима

Команда:

```bash
npm run start:production
```

Ожидаемый результат:

- сервер запускается на `127.0.0.1:8080`;
- в журнале меньше подробностей;
- ошибки короткие.

Проверка:

```bash
curl -i http://127.0.0.1:8080/health -H "Origin: https://example.com"
```

Ожидаемый результат:

- HTTP `200`;
- в ответе есть `mode: production`.

## 3. Проверка приоритета источников настроек

Команда для Windows PowerShell:

```powershell
$env:APP_PORT="4000"
node src/server.js --config=config/appsettings.training.json --port=5000
```

Ожидаемый результат:

- сервер запускается на порту `5000`, потому что CLI имеет максимальный приоритет.

Команда для Linux/macOS:

```bash
APP_PORT=4000 node src/server.js --config=config/appsettings.training.json --port=5000
```

Ожидаемый результат такой же.

## 4. Проверка остановки при неправильной конфигурации

Команда:

```bash
node src/server.js --config=config/broken.example.json
```

Ожидаемый результат:

- сервер не запускается;
- в консоли выводится список ошибок;
- среди ошибок есть неправильный порт, запрещённый `*` в trustedOrigins и debug-режим в production.

## 5. Проверка блокировки недоверенного Origin

Учебный режим:

```bash
curl -i http://127.0.0.1:3000/items -H "Origin: http://evil.local"
```

Ожидаемый результат:

- HTTP `403`;
- в теле ответа есть подробное объяснение.

Боевой режим:

```bash
curl -i http://127.0.0.1:8080/items -H "Origin: https://evil.local"
```

Ожидаемый результат:

- HTTP `403`;
- тело ответа короткое: `Forbidden`.

## 6. Проверка ограничения частоты запросов

Учебный режим:

```bash
for i in {1..12}; do
  curl -s -o /dev/null -w "request $i => HTTP %{http_code}\n" \
    -X POST http://127.0.0.1:3000/items \
    -H "Origin: http://localhost:5173" \
    -H "Content-Type: application/json" \
    -d "{\"name\":\"Item $i\"}"
done
```

Ожидаемый результат:

- первые запросы проходят;
- после превышения лимита появляется HTTP `429`.

## 7. Проверка отличий режимов

Сравнить ответы на ошибку:

```bash
curl -i http://127.0.0.1:3000/items -H "Origin: http://evil.local"
```

и

```bash
curl -i http://127.0.0.1:8080/items -H "Origin: https://evil.local"
```

Ожидаемый результат:

- в учебном режиме ответ подробный;
- в боевом режиме ответ короткий;
- лимит `POST /items` в production ниже, чем в training.

## 8. Автоматические тесты

Команда:

```bash
npm test
```

Ожидаемый результат:

- все тесты проходят;
- проверяется конфигурация, безопасность, заголовки и rate limit.
