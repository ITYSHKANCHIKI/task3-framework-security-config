const express = require('express');
const { createLogger } = require('./logger');
const { createRateLimiter } = require('./rateLimiter');
const { createRouter } = require('./routes');
const {
  securityHeadersMiddleware,
  trustedOriginsMiddleware,
  errorHandler
} = require('./security');

function createApp(config) {
  const app = express();
  const logger = createLogger(config);

  app.disable('x-powered-by');
  app.set('trust proxy', true);

  app.use(express.json({ limit: '32kb' }));
  app.use(securityHeadersMiddleware(config));
  app.use(trustedOriginsMiddleware(config, logger));
  app.use(createRateLimiter(config, logger));
  app.use(createRouter(config));

  app.use((req, res) => {
    return res.status(404).json(
      config.mode === 'training'
        ? { error: 'Маршрут не найден', method: req.method, path: req.path }
        : { error: 'Not Found' }
    );
  });

  app.use(errorHandler(config, logger));

  return { app, logger };
}

module.exports = {
  createApp
};
