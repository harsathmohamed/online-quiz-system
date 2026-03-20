'use strict';
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const express   = require('express');
const helmet    = require('helmet');
const cors      = require('cors');
const morgan    = require('morgan');
const rateLimit = require('express-rate-limit');
const path      = require('path');

const { testConnection }            = require('./config/database');
const { errorHandler, notFound }    = require('./middleware/error');
const routes                        = require('./routes/index');

const app  = express();
const PORT = process.env.PORT || 5000;

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: '*', methods: ['GET','POST','PUT','DELETE','OPTIONS'], allowedHeaders: ['Content-Type','Authorization'] }));
app.use(rateLimit({ windowMs: 15*60*1000, max: 300, standardHeaders: true, legacyHeaders: false }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// Serve frontend
const FRONTEND = path.join(__dirname, '../frontend');
app.use(express.static(FRONTEND));

// API
app.use('/api', routes);

// SPA fallback — send login page for any non-api route
app.get(/^(?!\/api).*$/, (req, res) => {
  res.sendFile(path.join(FRONTEND, 'index.html'));
});

app.use(notFound);
app.use(errorHandler);

(async () => {
  await testConnection();
  app.listen(PORT, () => {
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`🚀  QuizMaster Pro running`);
    console.log(`🌐  Open → http://localhost:${PORT}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  });
})();

module.exports = app;
