const assert = require('node:assert/strict');
const test = require('node:test');
const request = require('supertest');
const { createApp } = require('../src/app');

const baseConfig = {
  mode: 'training',
  host: '127.0.0.1',
  port: 3000,
  trustedOrigins: ['http://trusted.local'],
  logLevel: 'error',
  rateLimits: {
    global: { windowMs: 60000, max: 100 },
    routes: {
      'GET /health': { windowMs: 60000, max: 100 },
      'GET /items': { windowMs: 60000, max: 100 },
      'POST /items': { windowMs: 60000, max: 100 }
    }
  }
};

test('запрос с доверенного Origin проходит и получает CORS-заголовок', async () => {
  const { app } = createApp(baseConfig);

  const response = await request(app)
    .get('/items')
    .set('Origin', 'http://trusted.local')
    .expect(200);

  assert.equal(response.headers['access-control-allow-origin'], 'http://trusted.local');
});

test('запрос с недоверенного Origin блокируется', async () => {
  const { app } = createApp(baseConfig);

  const response = await request(app)
    .get('/items')
    .set('Origin', 'http://evil.local')
    .expect(403);

  assert.match(response.body.error, /Источник запроса/);
});

test('ответ содержит защитные заголовки', async () => {
  const { app } = createApp(baseConfig);

  const response = await request(app).get('/health').expect(200);

  assert.equal(response.headers['x-frame-options'], 'DENY');
  assert.equal(response.headers['x-content-type-options'], 'nosniff');
  assert.equal(response.headers['cache-control'], 'no-store');
});
