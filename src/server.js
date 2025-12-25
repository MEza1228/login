const https = require('https');
const http = require('http'); // Import http
const app = require('./app');
const { connectDB } = require('./config/database');
const { getCertificate } = require('./utils/cert');
const logger = require('./utils/logger');

const PORT = process.env.PORT || 3000;
const HTTP_PORT = 3001; // Fallback HTTP port

const startServer = async () => {
  // Connect to Database
  await connectDB();

  // Get SSL Certificates
  const { key, cert } = await getCertificate();

  // Create HTTPS Server
  const server = https.createServer({ key, cert }, app);

  server.listen(PORT, () => {
    logger.info(`Secure server running on https://localhost:${PORT}`);
  });

  // Start HTTP Server for Development Convenience
  if (process.env.NODE_ENV !== 'production') {
    const httpServer = http.createServer(app);
    httpServer.listen(HTTP_PORT, () => {
      logger.info(`Development HTTP server running on http://localhost:${HTTP_PORT}`);
    });
  }
};

startServer();
