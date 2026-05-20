const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { loadConfig } = require('../src/config');
const { validateConfig } = require('../src/validation');

test('приоритет источников: CLI > ENV > файл > default', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'task3-config-'));
  const configPath = path.join(tempDir, 'settings.json');

  fs.writeFileSync(
    configPath,
    JSON.stringify({
      mode: 'training',
      host: '127.0.0.1',
      port: 1111,
      trustedOrigins: ['http://localhost:1111'],
      logLevel: 'info',
      rateLimits: {
        global: { windowMs: 60000, max: 10 },
        routes: {
          'GET /health': { windowMs: 60000, max: 20 },
          'GET /items': { windowMs: 60000, max: 7 },
          'POST /items': { windowMs: 60000, max: 3 }
        }
      }
    })
  );

  const { config } = loadConfig({
    argv: [`--config=${configPath}`, '--port=3333', '--read-limit=40'],
    env: {
      APP_PORT: '2222',
      APP_CREATE_LIMIT: '6',
      APP_TRUSTED_ORIGINS: 'http://localhost:2222'
    }
  });

  assert.equal(config.port, 3333, 'порт из CLI должен победить ENV и файл');
  assert.deepEqual(config.trustedOrigins, ['http://localhost:2222'], 'ENV должен победить файл');
  assert.equal(config.rateLimits.routes['GET /items'].max, 40, 'лимит чтения из CLI должен победить файл');
  assert.equal(config.rateLimits.routes['POST /items'].max, 6, 'лимит создания из ENV должен победить файл');
});

test('некорректные настройки не проходят раннюю проверку', () => {
  const validation = validateConfig({
    mode: 'battle',
    host: 'bad host',
    port: 99999,
    trustedOrigins: ['*'],
    logLevel: 'debug',
    rateLimits: {
      global: { windowMs: 0, max: 0 },
      routes: {
        'GET /health': { windowMs: 60000, max: 1 },
        'GET /items': { windowMs: 60000, max: 1 },
        'POST /items': { windowMs: 60000, max: 2 }
      }
    }
  });

  assert.equal(validation.ok, false);
  assert.ok(validation.errors.length >= 4);
});
