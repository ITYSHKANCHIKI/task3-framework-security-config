const LEVEL_WEIGHT = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40
};

function createLogger(config) {
  const minWeight = LEVEL_WEIGHT[config.logLevel] ?? LEVEL_WEIGHT.info;

  function write(level, message, meta) {
    if ((LEVEL_WEIGHT[level] ?? LEVEL_WEIGHT.info) < minWeight) return;

    const payload = {
      time: new Date().toISOString(),
      level,
      message
    };

    if (config.mode === 'training' && meta !== undefined) {
      payload.meta = meta;
    }

    const line = JSON.stringify(payload);
    if (level === 'error') console.error(line);
    else if (level === 'warn') console.warn(line);
    else console.log(line);
  }

  return {
    debug: (message, meta) => write('debug', message, meta),
    info: (message, meta) => write('info', message, meta),
    warn: (message, meta) => write('warn', message, meta),
    error: (message, meta) => write('error', message, meta)
  };
}

module.exports = {
  createLogger
};
