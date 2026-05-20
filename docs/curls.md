# Команды curl для демонстрации

## Учебный режим

Запуск:

```bash
npm run start:training
```

Проверка health:

```bash
curl -i http://127.0.0.1:3000/health -H "Origin: http://localhost:5173"
```

Получение списка:

```bash
curl -i http://127.0.0.1:3000/items -H "Origin: http://localhost:5173"
```

Создание элемента:

```bash
curl -i -X POST http://127.0.0.1:3000/items \
  -H "Origin: http://localhost:5173" \
  -H "Content-Type: application/json" \
  -d '{"name":"Новый элемент"}'
```

Блокировка недоверенного источника:

```bash
curl -i http://127.0.0.1:3000/items -H "Origin: http://evil.local"
```

Проверка публичной части настроек:

```bash
curl -i http://127.0.0.1:3000/settings/public -H "Origin: http://localhost:5173"
```

## Боевой режим

Запуск:

```bash
npm run start:production
```

Проверка health:

```bash
curl -i http://127.0.0.1:8080/health -H "Origin: https://example.com"
```

Получение списка:

```bash
curl -i http://127.0.0.1:8080/items -H "Origin: https://example.com"
```

Создание элемента:

```bash
curl -i -X POST http://127.0.0.1:8080/items \
  -H "Origin: https://example.com" \
  -H "Content-Type: application/json" \
  -d '{"name":"Боевой элемент"}'
```

Блокировка недоверенного источника:

```bash
curl -i http://127.0.0.1:8080/items -H "Origin: https://evil.local"
```

## Проверка приоритета

Windows PowerShell:

```powershell
$env:APP_PORT="4000"
node src/server.js --config=config/appsettings.training.json --port=5000
```

Linux/macOS:

```bash
APP_PORT=4000 node src/server.js --config=config/appsettings.training.json --port=5000
```

Ожидаемый порт: `5000`.

## Проверка неправильной конфигурации

```bash
node src/server.js --config=config/broken.example.json
```

Ожидаемый результат: приложение не запускается и выводит ошибки конфигурации.
