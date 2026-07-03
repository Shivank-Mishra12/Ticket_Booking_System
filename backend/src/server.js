require('dotenv').config();
const http = require('http');
const app = require('./app');
const socketService = require('./services/socketService');
const { startExpiryJobs } = require('./jobs/expiryJobs');
const { ensureConnected } = require('./config/db');

const PORT = process.env.PORT || 4000;
const server = http.createServer(app);

async function main() {
  try {
    console.log('Waiting for database connection...');
    await ensureConnected({ retries: 8, delayMs: 1000 });
    console.log('Database is available — starting services.');
  } catch (err) {
    console.error('Failed to connect to the database — aborting startup.', err);
    process.exit(1);
  }

  socketService.init(server, process.env.CLIENT_URL || '*');
  startExpiryJobs();

  server.listen(PORT, () => {
    console.log(`🚀 Ticket booking API listening on port ${PORT}`);
  });
}

main();
