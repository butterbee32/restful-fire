require('dotenv').config();
const app = require('./app');
const { pool } = require('./db');

const port = Number(process.env.PORT || 4000);

const server = app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
  console.log(`Swagger UI on http://localhost:${port}/api-docs`);
});

process.on('SIGINT', async () => {
  console.log('Shutting down...');
  server.close(() => {
    pool.end().finally(() => process.exit(0));
  });
});

process.on('SIGTERM', async () => {
  server.close(() => {
    pool.end().finally(() => process.exit(0));
  });
});

