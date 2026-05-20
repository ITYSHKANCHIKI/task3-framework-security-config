const fs = require('fs');
const path = require('path');
const { validateConfig } = require('./validation');

const DEFAULT_CONFIG = {
  mode: 'training',
  host: '127.0.0.1',
  port: 3000,
  trustedOrigins: ['http://localhost:5173'],
  logLevel: 'info',
  rateLimits: {
    global: { windowMs: 60_000, max: 60 },
    routes: {
      'GET /health': { windowMs: 60_000, max: 120 },
      'GET /items': { windowMs: 60_000, max: 40 },
      'POST /items': { windowMs: 60_000, max: 8 }
    }
  }
};

function deepMerge(base, override) {
  if (!override || typeof override !== 'object' || Array.isArray(override)) {
    return override === undefined ? base : override;
  }

  const result = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (
      value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      base &&
      typeof base[key] === 'object' &&
      !Array.isArray(base[key])
    ) {
      result[key] = deepMerge(base[key], value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

function parseCliArgs(argv = process.argv.slice(2)) {
  const result = {};

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!arg.startsWith('--')) continue;

    const raw = arg.slice(2);
    const [name, inlineValue] = raw.split('=');
    const nextValue = inlineValue !== undefined ? inlineValue : argv[index + 1];

    if (inlineValue === undefined && nextValue && !nextValue.startsWith('--')) {
      index += 1;
    }

    const value = nextValue === undefined || nextValue.startsWith('--') ? 'true' : nextValue;

    switch (name) {
      case 'config':
        result.configPath = value;
        break;
      case 'mode':
        result.mode = value;
        break;
      case 'host':
        result.host = value;
        break;
      case 'port':
        result.port = toNumber(value);
        break;
      case 'trusted-origins':
        result.trustedOrigins = splitList(value);
        break;
      case 'log-level':
        result.logLevel = value;
        break;
      case 'window-ms':
        setEveryRouteWindow(result, toNumber(value));
        break;
      case 'global-limit':
        setGlobalLimit(result, toNumber(value));
        break;
      case 'read-limit':
        setRouteLimit(result, 'GET /items', toNumber(value));
        break;
      case 'create-limit':
        setRouteLimit(result, 'POST /items', toNumber(value));
        break;
      case 'health-limit':
        setRouteLimit(result, 'GET /health', toNumber(value));
        break;
      default:
        throw new Error(`Неизвестный аргумент командной строки: --${name}`);
    }
  }

  return result;
}

function readConfigFile(configPath) {
  const resolvedPath = path.resolve(process.cwd(), configPath);

  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`Файл настроек не найден: ${resolvedPath}`);
  }

  try {
    return JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
  } catch (error) {
    throw new Error(`Не удалось прочитать файл настроек ${resolvedPath}: ${error.message}`);
  }
}

function parseEnv(env = process.env) {
  const result = {};

  if (env.APP_MODE) result.mode = env.APP_MODE;
  if (env.APP_HOST) result.host = env.APP_HOST;
  if (env.APP_PORT) result.port = toNumber(env.APP_PORT);
  if (env.APP_TRUSTED_ORIGINS) result.trustedOrigins = splitList(env.APP_TRUSTED_ORIGINS);
  if (env.APP_LOG_LEVEL) result.logLevel = env.APP_LOG_LEVEL;
  if (env.APP_GLOBAL_LIMIT) setGlobalLimit(result, toNumber(env.APP_GLOBAL_LIMIT));
  if (env.APP_READ_LIMIT) setRouteLimit(result, 'GET /items', toNumber(env.APP_READ_LIMIT));
  if (env.APP_CREATE_LIMIT) setRouteLimit(result, 'POST /items', toNumber(env.APP_CREATE_LIMIT));
  if (env.APP_HEALTH_LIMIT) setRouteLimit(result, 'GET /health', toNumber(env.APP_HEALTH_LIMIT));

  if (env.APP_WINDOW_MS) {
    setEveryRouteWindow(result, toNumber(env.APP_WINDOW_MS));
  }

  return result;
}

function loadConfig(options = {}) {
  const argv = options.argv ?? process.argv.slice(2);
  const env = options.env ?? process.env;
  const cli = parseCliArgs(argv);
  const configPath = cli.configPath || env.APP_CONFIG_FILE || 'config/appsettings.json';
  const fileConfig = options.skipFile ? {} : readConfigFile(configPath);

  delete cli.configPath;

  const envConfig = parseEnv(env);
  const config = deepMerge(deepMerge(deepMerge(DEFAULT_CONFIG, fileConfig), envConfig), cli);
  const validation = validateConfig(config);

  if (!validation.ok) {
    const message = validation.errors.map((error) => `- ${error}`).join('\n');
    throw new Error(`Ошибка конфигурации:\n${message}`);
  }

  return {
    config,
    sources: {
      priority: 'аргументы командной строки > переменные окружения > файл настроек > значения по умолчанию',
      configPath: path.resolve(process.cwd(), configPath),
      usedEnv: Object.keys(env).filter((name) => name.startsWith('APP_')).sort(),
      usedCli: argv.filter((arg) => arg.startsWith('--'))
    }
  };
}

function splitList(value) {
  return String(value)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function toNumber(value) {
  const number = Number(value);
  return Number.isNaN(number) ? value : number;
}

function ensureRateLimits(result) {
  if (!result.rateLimits) result.rateLimits = {};
  if (!result.rateLimits.routes) result.rateLimits.routes = {};
}

function setGlobalLimit(result, max) {
  ensureRateLimits(result);
  result.rateLimits.global = {
    ...(result.rateLimits.global || {}),
    max
  };
}

function setRouteLimit(result, routeName, max) {
  ensureRateLimits(result);
  result.rateLimits.routes[routeName] = {
    ...(result.rateLimits.routes[routeName] || {}),
    max
  };
}

function setEveryRouteWindow(result, windowMs) {
  ensureRateLimits(result);
  result.rateLimits.global = {
    ...(result.rateLimits.global || {}),
    windowMs
  };

  for (const routeName of ['GET /health', 'GET /items', 'POST /items']) {
    result.rateLimits.routes[routeName] = {
      ...(result.rateLimits.routes[routeName] || {}),
      windowMs
    };
  }
}

module.exports = {
  DEFAULT_CONFIG,
  deepMerge,
  loadConfig,
  parseCliArgs,
  parseEnv,
  readConfigFile
};
