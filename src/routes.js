const express = require('express');

function createRouter(config) {
  const router = express.Router();
  const items = [
    { id: 1, name: 'Учебный элемент' },
    { id: 2, name: 'Боевой элемент' }
  ];

  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      mode: config.mode,
      time: new Date().toISOString()
    });
  });

  router.get('/items', (_req, res) => {
    res.json({
      count: items.length,
      items
    });
  });

  router.post('/items', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json(
        config.mode === 'training'
          ? {
              error: 'Поле name обязательно, длина должна быть от 2 до 80 символов',
              received: req.body
            }
          : { error: 'Bad Request' }
      );
    }

    const item = {
      id: items.length + 1,
      name
    };

    items.push(item);
    return res.status(201).json(item);
  });

  router.get('/settings/public', (_req, res) => {
    if (config.mode === 'production') {
      return res.json({
        mode: config.mode
      });
    }

    return res.json({
      mode: config.mode,
      host: config.host,
      port: config.port,
      trustedOrigins: config.trustedOrigins,
      rateLimits: config.rateLimits,
      logLevel: config.logLevel
    });
  });

  return router;
}

module.exports = {
  createRouter
};
