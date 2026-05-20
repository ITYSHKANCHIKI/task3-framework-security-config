function createRateLimiter(config, logger) {
  const buckets = new Map();

  return (req, res, next) => {
    const routeName = `${req.method} ${req.path}`;
    const routeLimit = config.rateLimits.routes[routeName];
    const checks = [
      {
        name: 'global',
        limit: config.rateLimits.global
      }
    ];

    if (routeLimit) {
      checks.push({
        name: routeName,
        limit: routeLimit
      });
    }

    const clientKey = getClientKey(req);
    const now = Date.now();

    for (const check of checks) {
      const state = hitBucket(buckets, `${clientKey}:${check.name}`, check.limit, now);

      res.setHeader(`X-RateLimit-${headerSafeName(check.name)}-Limit`, String(check.limit.max));
      res.setHeader(`X-RateLimit-${headerSafeName(check.name)}-Remaining`, String(Math.max(0, check.limit.max - state.count)));
      res.setHeader(`X-RateLimit-${headerSafeName(check.name)}-Reset`, String(Math.ceil(state.resetAt / 1000)));

      if (state.count > check.limit.max) {
        logger.warn('Превышен лимит запросов', {
          key: clientKey,
          route: routeName,
          limitName: check.name,
          max: check.limit.max,
          windowMs: check.limit.windowMs
        });

        return res.status(429).json(
          config.mode === 'training'
            ? {
                error: 'Превышен лимит запросов',
                limit: check.limit.max,
                windowMs: check.limit.windowMs,
                route: check.name
              }
            : { error: 'Too Many Requests' }
        );
      }
    }

    return next();
  };
}

function hitBucket(buckets, key, limit, now) {
  const current = buckets.get(key);

  if (!current || current.resetAt <= now) {
    const next = {
      count: 1,
      resetAt: now + limit.windowMs
    };
    buckets.set(key, next);
    return next;
  }

  current.count += 1;
  return current;
}

function getClientKey(req) {
  const forwarded = req.headers['x-forwarded-for'];
  const ip = Array.isArray(forwarded) ? forwarded[0] : String(forwarded || req.ip || req.socket.remoteAddress || 'unknown');
  const origin = req.headers.origin || 'no-origin';
  return `${ip.split(',')[0].trim()}|${origin}`;
}

function headerSafeName(value) {
  return value.replace(/[^A-Za-z0-9]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'global';
}

module.exports = {
  createRateLimiter,
  getClientKey
};
