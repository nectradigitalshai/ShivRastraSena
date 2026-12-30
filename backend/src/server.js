require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('node:path');
const { initDatabases, UPLOAD_DIR } = require('./db');
const { seedIfEmpty } = require('./seed');

initDatabases();
seedIfEmpty();

const app = express();
const PORT = Number(process.env.PORT || 4500);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true, credentials: true }));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// Static uploaded media files
app.use('/uploads', express.static(UPLOAD_DIR));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'Shiv Rashtra Sena Digital Organization API',
    version: '2.0.0',
    isolatedDatabases: ['srs_core.db', 'srs_civic.db', 'srs_election.db'],
    onlinePaymentEnabled: false,
    timestamp: new Date().toISOString(),
  });
});

// Versioned REST API routes
app.use('/api/v1/auth', require('./routes/auth'));
app.use('/api/v1/org', require('./routes/org'));
app.use('/api/v1/members', require('./routes/members'));
app.use('/api/v1/cards', require('./routes/cards'));
app.use('/api/v1/appointments', require('./routes/appointments'));
app.use('/api/v1/events', require('./routes/events'));
app.use('/api/v1/comms', require('./routes/communications'));
app.use('/api/v1/media', require('./routes/media'));
app.use('/api/v1/cms', require('./routes/cms'));
app.use('/api/v1/geo', require('./routes/geo'));
app.use('/api/v1/translate', require('./routes/translate'));
app.use('/api/v1', require('./routes/community'));
app.use('/api/v1', require('./routes/admin_and_isolated'));

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('[API_ERROR]', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

app.listen(PORT, () => {
  console.log(`\n=============================================================`);
  console.log(`  SHIV RASHTRA SENA — Central Node.js REST API v2.0`);
  console.log(`  Running on: http://localhost:${PORT}`);
  console.log(`  Isolated DBs: srs_core.db | srs_civic.db | srs_election.db`);
  console.log(`=============================================================\n`);
});
