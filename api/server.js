const http = require('http');
const path = require('path');
const express = require('express');

const { seed } = require('./src/db');
const realtime = require('./src/realtime');
const cache = require('./src/cache');
const { logger, requestLogger } = require('./src/logger');
const { authenticate, authorize } = require('./src/auth');

seed();

const app = express();
app.use(requestLogger);
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (req, res) => res.json({ status: 'ok', variant: 3, resource: 'Clinic slot', booking: 'Appointment' }));
app.use('/api/v1', require('./src/routes/v1')); // lab final contract
app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/users', require('./src/routes/users'));
app.use('/api/slots', require('./src/routes/slots'));
app.use('/api/appointments', require('./src/routes/appointments'));
app.get('/api/cache/stats', authenticate, authorize('admin'), (req, res) => res.json(cache.stats()));

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found', message: 'Not found' }));

// Malformed JSON body -> 400, everything else -> 500
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON body', message: 'Malformed JSON body' });
  (req.log || logger).error({ err }, 'unhandled error');
  res.status(500).json({ error: 'Internal server error', message: 'Internal server error' });
});

const server = http.createServer(app);
realtime.init(server);

if (require.main === module) {
  const PORT = process.env.PORT || 4000;
  server.listen(PORT, () => logger.info(`Clinic Appointments API (Variant 3) running at http://localhost:${PORT}`));
}

module.exports = { app, server };
