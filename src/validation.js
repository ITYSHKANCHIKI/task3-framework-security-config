const VALID_MODES = new Set(['training', 'production']);
const VALID_LOG_LEVELS = new Set(['debug', 'info', 'warn', 'error']);
const REQUIRED_ROUTES = ['GET /health', 'GET /items', 'POST /items'];

function validateConfig(config) {
  const errors = [];

  if (!VALID_MODES.has(config.mode)) {
    errors.push('mode должен быть training или production');
  }

  if (!VALID_LOG_LEVELS.has(config.logLevel)) {
    errors.push('logLevel должен быть debug, info, warn или error');
  }

  if (config.mode === 'production' && config.logLevel === 'debug') {
    errors.push('в production-режиме нельзя включать logLevel=debug, чтобы не раскрывать лишние детали');
  }

  if (!isValidHost(config.host)) {
    errors.push('host должен быть localhost, IPv4-адресом или 0.0.0.0');
  }

  if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
    errors.push('port должен быть целым числом от 1 до 65535');
  }

  validateTrustedOrigins(config, errors);
  validateRateLimits(config, errors);

  return {
    ok: errors.length === 0,
    errors
  };
}

function isValidHost(value) {
  if (typeof value !== 'string' || value.length === 0) return false;
  if (value === 'localhost') return true;
  if (value === '0.0.0.0') return true;

  const parts = value.split('.');
  if (parts.length !== 4) return false;

  return parts.every((part) => {
    if (!/^\d+$/.test(part)) return false;
    const number = Number(part);
    return number >= 0 && number <= 255;
  });
}

function validateTrustedOrigins(config, errors) {
  if (!Array.isArray(config.trustedOrigins) || config.trustedOrigins.length === 0) {
    errors.push('trustedOrigins должен быть непустым массивом доверенных источников');
    return;
  }

  const seen = new Set();

  for (const origin of config.trustedOrigins) {
    if (typeof origin !== 'string' || origin.trim() === '') {
      errors.push('trustedOrigins не должен содержать пустые значения');
      continue;
    }

    if (origin.includes('*')) {
      errors.push(`trustedOrigins содержит запрещённую маску: ${origin}`);
      continue;
    }

    let parsed;
    try {
      parsed = new URL(origin);
    } catch {
      errors.push(`trustedOrigins содержит некорректный адрес: ${origin}`);
      continue;
    }

    if (!['http:', 'https:'].includes(parsed.protocol)) {
      errors.push(`trustedOrigins поддерживает только http и https: ${origin}`);
    }

    if (parsed.pathname !== '/' || parsed.search || parsed.hash) {
      errors.push(`trustedOrigins должен содержать только origin без пути, query и hash: ${origin}`);
    }

    if (config.mode === 'production' && parsed.protocol !== 'https:') {
      errors.push(`в production-режиме доверенный источник должен использовать https: ${origin}`);
    }

    if (seen.has(parsed.origin)) {
      errors.push(`trustedOrigins содержит повторяющийся адрес: ${parsed.origin}`);
    }
    seen.add(parsed.origin);
  }
}

function validateRateLimits(config, errors) {
  if (!config.rateLimits || typeof config.rateLimits !== 'object') {
    errors.push('rateLimits должен быть объектом');
    return;
  }

  validateLimit('rateLimits.global', config.rateLimits.global, errors);

  if (!config.rateLimits.routes || typeof config.rateLimits.routes !== 'object') {
    errors.push('rateLimits.routes должен быть объектом с лимитами маршрутов');
    return;
  }

  for (const routeName of REQUIRED_ROUTES) {
    validateLimit(`rateLimits.routes[${routeName}]`, config.rateLimits.routes[routeName], errors);
  }

  const readLimit = config.rateLimits.routes['GET /items']?.max;
  const createLimit = config.rateLimits.routes['POST /items']?.max;

  if (Number.isInteger(readLimit) && Number.isInteger(createLimit) && createLimit > readLimit) {
    errors.push('лимит создания элементов должен быть ниже или равен лимиту чтения списка');
  }
}

function validateLimit(name, limit, errors) {
  if (!limit || typeof limit !== 'object') {
    errors.push(`${name} должен быть объектом`);
    return;
  }

  if (!Number.isInteger(limit.windowMs) || limit.windowMs < 1000) {
    errors.push(`${name}.windowMs должен быть целым числом не меньше 1000`);
  }

  if (!Number.isInteger(limit.max) || limit.max < 1) {
    errors.push(`${name}.max должен быть целым числом не меньше 1`);
  }
}

module.exports = {
  validateConfig,
  isValidHost
};
