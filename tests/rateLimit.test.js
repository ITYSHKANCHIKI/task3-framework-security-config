const assert = require('node:assert/strict');
const test = require('node:test');
const request = require('supertest');
const { createApp } = require('../src/app');

test('для POST /items действует отдельный более строгий лимит', async () => {
  const { app } = createApp({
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
        'POST /items': { windowMs: 60000, max: 2 }
      }
    }
  });

  await request(app).post('/items').set('Origin', 'http://trusted.local').send({ name: 'Первый' }).expect(201);
  await request(app).post('/items').set('Origin', 'http://trusted.local').send({ name: 'Второй' }).expect(201);
  const response = await request(app).post('/items').set('Origin', 'http://trusted.local').send({ name: 'Третий' }).expect(429);

  assert.match(response.body.error, /Превышен лимит/);
});

test('production-режим скрывает подробности ошибки', async () => {
  const { app } = createApp({
    mode: 'production',
    host: '127.0.0.1',
    port: 8080,
    trustedOrigins: ['https://trusted.local'],
    logLevel: 'warn',
    rateLimits: {
      global: { windowMs: 60000, max: 100 },
      routes: {
        'GET /health': { windowMs: 60000, max: 100 },
        'GET /items': { windowMs: 60000, max: 100 },
        'POST /items': { windowMs: 60000, max: 100 }
      }
    }
  });

  const response = await request(app)
    .get('/items')
    .set('Origin', 'https://evil.local')
    .expect(403);

  assert.deepEqual(response.body, { error: 'Forbidden' });
});
