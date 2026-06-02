const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const morgan = require('morgan');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./swagger');
const authRoutes = require('./routes/auth');
const parkingRoutes = require('./routes/parkings');
const entryRoutes = require('./routes/entries');
const reportRoutes = require('./routes/reports');
const { HttpError } = require('./utils');

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/parkings', parkingRoutes);
app.use('/api/entries', entryRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

app.use((error, req, res, _next) => {
  const statusCode = error instanceof HttpError ? error.statusCode : 500;
  const message = error.message || 'Internal server error';
  if (statusCode >= 500) {
    console.error(error);
  }
  res.status(statusCode).json({
    message,
    ...(process.env.NODE_ENV !== 'production' ? { stack: error.stack } : {}),
  });
});

module.exports = app;

