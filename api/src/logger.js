// Structured JSON logs. Every request gets a child logger that carries its correlation ID.
const pino = require('pino');
const { randomUUID } = require('crypto');

const logger = pino({ level: process.env.LOG_LEVEL || 'info', base: { service: 'booking-api' } });

function requestLogger(req, res, next) {
  const incoming = req.get('x-correlation-id') || '';
  const correlationId = /^[\w.-]{1,64}$/.test(incoming) ? incoming : randomUUID();
  const started = Date.now();
  res.set('x-correlation-id', correlationId);
  req.log = logger.child({ correlationId });
  res.on('finish', () =>
    req.log.info(
      { method: req.method, path: req.originalUrl.split('?')[0], status: res.statusCode, durationMs: Date.now() - started },
      'api request completed'
    )
  );
  next();
}

module.exports = { logger, requestLogger };
