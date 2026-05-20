function securityHeadersMiddleware(_config) {
  return (req, res, next) => {
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store');
    next();
  };
}

function trustedOriginsMiddleware(config, logger) {
  const trustedOrigins = new Set(config.trustedOrigins);

  return (req, res, next) => {
    const origin = req.headers.origin;

    if (!origin) {
      return next();
    }

    if (!trustedOrigins.has(origin)) {
      logger.warn('Запрос заблокирован из-за недоверенного Origin', {
        origin,
        method: req.method,
        path: req.path
      });

      return res.status(403).json(
        config.mode === 'training'
          ? {
              error: 'Источник запроса не входит в список доверенных',
              origin,
              trustedOrigins: config.trustedOrigins
            }
          : { error: 'Forbidden' }
      );
    }

    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }

    return next();
  };
}

function errorHandler(config, logger) {
  return (error, req, res, _next) => {
    logger.error('Ошибка обработки запроса', {
      message: error.message,
      stack: error.stack,
      method: req.method,
      path: req.path
    });

    return res.status(error.statusCode || 500).json(
      config.mode === 'training'
        ? {
            error: error.message,
            path: req.path,
            method: req.method
          }
        : { error: 'Internal Server Error' }
    );
  };
}

module.exports = {
  securityHeadersMiddleware,
  trustedOriginsMiddleware,
  errorHandler
};
