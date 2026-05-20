const { loadConfig } = require('./config');

function start() {
  let loaded;

  try {
    loaded = loadConfig();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    return null;
  }

  const { createApp } = require('./app');
  const { config, sources } = loaded;
  const { app, logger } = createApp(config);

  const server = app.listen(config.port, config.host, () => {
    logger.info('Веб-служба запущена', {
      url: `http://${config.host}:${config.port}`,
      mode: config.mode,
      configPriority: sources.priority,
      configPath: sources.configPath
    });
  });

  return server;
}

if (require.main === module) {
  start();
}

module.exports = {
  start
};
