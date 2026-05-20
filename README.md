# Практическое занятие №3

## Настройки запуска и базовая защита веб-службы

Проект реализует небольшую веб-службу на Node.js + Express. В ней показаны три источника настроек, ранняя проверка конфигурации, ограничение запросов по доверенным источникам, rate limit, защитные заголовки и два режима работы.

## Что реализовано

1. Чтение настроек из файла, переменных окружения и аргументов командной строки.
2. Явный порядок приоритета: `CLI > ENV > файл настроек > значения по умолчанию`.
3. Ранняя проверка настроек до запуска HTTP-сервера.
4. Блокировка браузерных запросов с недоверенным `Origin`.
5. Ограничение частоты запросов по клиенту и маршруту.
6. Разные лимиты для чтения списка и создания элемента.
7. Защитные заголовки: `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Cache-Control`.
8. Два режима: `training` и `production`.

## Структура проекта

```text
.
├── config/
│   ├── appsettings.json
│   ├── appsettings.training.json
│   ├── appsettings.production.json
│   └── broken.example.json
├── docs/
│   ├── check_plan.md
│   ├── curls.md
│   └── explanation.md
├── scripts/
│   ├── smoke-training.ps1
│   ├── smoke-production.ps1
│   └── smoke.sh
├── src/
│   ├── app.js
│   ├── config.js
│   ├── logger.js
│   ├── rateLimiter.js
│   ├── routes.js
│   ├── security.js
│   ├── server.js
│   └── validation.js
├── tests/
│   ├── config.test.js
│   ├── rateLimit.test.js
│   └── security.test.js
├── .env.example
├── .gitignore
├── Dockerfile
├── docker-compose.yml
├── package.json
└── README.md
```

## Быстрый запуск

Нужен Node.js версии 18 или выше.

```bash
npm install
npm run start:training
```

После запуска учебного режима служба доступна по адресу:

```text
http://127.0.0.1:3000
```

Проверка:

```bash
curl -i http://127.0.0.1:3000/health -H "Origin: http://localhost:5173"
```

## Запуск учебного режима

```bash
npm run start:training
```

В учебном режиме:

- порт: `3000`;
- доверенные источники: `http://localhost:5173`, `http://localhost:3000`;
- журнал более подробный;
- сообщения об ошибках содержат объяснение;
- лимиты мягче.

Пример проверки недоверенного источника:

```bash
curl -i http://127.0.0.1:3000/items -H "Origin: http://evil.local"
```

Ожидается ответ `403` с подробным пояснением.

## Запуск боевого режима

```bash
npm run start:production
```

В боевом режиме:

- порт: `8080`;
- доверенный источник: `https://example.com`;
- журнал менее подробный;
- сообщения об ошибках короткие;
- лимиты строже.

Проверка:

```bash
curl -i http://127.0.0.1:8080/health -H "Origin: https://example.com"
```

Проверка блокировки:

```bash
curl -i http://127.0.0.1:8080/items -H "Origin: https://evil.local"
```

Ожидается ответ `403` с коротким телом:

```json
{"error":"Forbidden"}
```

## Источники настроек и приоритет

Настройки читаются из четырёх уровней:

1. Значения по умолчанию внутри `src/config.js`.
2. Файл настроек, например `config/appsettings.training.json`.
3. Переменные окружения.
4. Аргументы командной строки.

Итоговый приоритет:

```text
аргументы командной строки > переменные окружения > файл настроек > значения по умолчанию
```

Пример: файл задаёт порт `3000`, переменная окружения задаёт `4000`, а CLI задаёт `5000`. В итоге сервер запустится на `5000`.

Windows PowerShell:

```powershell
$env:APP_PORT="4000"
node src/server.js --config=config/appsettings.training.json --port=5000
```

Linux/macOS:

```bash
APP_PORT=4000 node src/server.js --config=config/appsettings.training.json --port=5000
```

## Поддерживаемые переменные окружения

| Переменная | Назначение |
|---|---|
| `APP_CONFIG_FILE` | путь к файлу настроек |
| `APP_MODE` | режим: `training` или `production` |
| `APP_HOST` | адрес запуска |
| `APP_PORT` | порт запуска |
| `APP_TRUSTED_ORIGINS` | доверенные источники через запятую |
| `APP_GLOBAL_LIMIT` | общий лимит запросов |
| `APP_READ_LIMIT` | лимит для `GET /items` |
| `APP_CREATE_LIMIT` | лимит для `POST /items` |
| `APP_HEALTH_LIMIT` | лимит для `GET /health` |
| `APP_WINDOW_MS` | окно лимита в миллисекундах |
| `APP_LOG_LEVEL` | уровень журнала: `debug`, `info`, `warn`, `error` |

## Поддерживаемые аргументы CLI

| Аргумент | Пример |
|---|---|
| `--config` | `--config=config/appsettings.training.json` |
| `--mode` | `--mode=training` |
| `--host` | `--host=127.0.0.1` |
| `--port` | `--port=3000` |
| `--trusted-origins` | `--trusted-origins=http://localhost:5173,https://example.com` |
| `--global-limit` | `--global-limit=80` |
| `--read-limit` | `--read-limit=60` |
| `--create-limit` | `--create-limit=10` |
| `--health-limit` | `--health-limit=120` |
| `--window-ms` | `--window-ms=60000` |
| `--log-level` | `--log-level=debug` |

## Ранняя проверка настроек

Приложение не запускает HTTP-сервер, если настройки некорректны. Проверяются:

- режим работы;
- порт;
- host;
- список доверенных источников;
- запрет `*` в доверенных источниках;
- запрет путей, query и hash в `trustedOrigins`;
- обязательный `https` для доверенных источников в production;
- лимиты запросов;
- запрет `debug`-журнала в production.

Проверка специально сломанного файла:

```bash
node src/server.js --config=config/broken.example.json
```

Сервер не должен запуститься, а в консоли появится список ошибок конфигурации.

## Маршруты

| Метод | Маршрут | Назначение |
|---|---|---|
| `GET` | `/health` | проверка работоспособности |
| `GET` | `/items` | получение списка элементов |
| `POST` | `/items` | создание элемента |
| `GET` | `/settings/public` | безопасный просмотр части настроек |

Пример создания элемента:

```bash
curl -i -X POST http://127.0.0.1:3000/items \
  -H "Origin: http://localhost:5173" \
  -H "Content-Type: application/json" \
  -d '{"name":"Новый элемент"}'
```

## Тесты

```bash
npm test
```

Тесты проверяют:

- приоритет источников настроек;
- остановку запуска при некорректной конфигурации;
- блокировку недоверенного `Origin`;
- наличие защитных заголовков;
- отдельный лимит для `POST /items`;
- отличие подробности ошибок в `training` и `production`.

## Проверки через готовые скрипты

Windows PowerShell, учебный режим:

```powershell
npm run start:training
```

Во втором окне:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/smoke-training.ps1
```

Windows PowerShell, боевой режим:

```powershell
npm run start:production
```

Во втором окне:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/smoke-production.ps1
```

Linux/macOS:

```bash
npm run start:training
./scripts/smoke.sh
```

## Docker

```bash
docker compose up --build task3-training
```

Или production:

```bash
docker compose up --build task3-production
```

## Что сдавать

Для сдачи можно отправить весь репозиторий. Основные файлы для преподавателя:

- исходный код в `src/`;
- настройки в `config/`;
- проверки в `tests/`;
- пояснение в `docs/explanation.md`;
- план ручной проверки в `docs/check_plan.md`;
- команды curl в `docs/curls.md`.
