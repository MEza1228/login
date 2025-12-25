const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const path = require('path');
const { globalLimiter } = require('./middleware/rateLimiter');
const logger = require('./utils/logger');

require('dotenv').config();

const app = express();

// Security Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "https://challenges.cloudflare.com"],
      frameSrc: ["'self'", "https://challenges.cloudflare.com"],
      imgSrc: ["'self'", "data:", "https://challenges.cloudflare.com"],
      connectSrc: ["'self'", "https://challenges.cloudflare.com"],
    },
  },
  // Disable HSTS in development to allow HTTP fallback if needed
  hsts: process.env.NODE_ENV === 'production',
}));

app.use(cors());
app.use(globalLimiter);

// Parsing Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Static Files
app.use(express.static(path.join(__dirname, '../public')));

// Request Logging
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.url} - IP: ${req.ip}`);
  next();
});

// Routes
const authRoutes = require('./routes/authRoutes');
const developerRoutes = require('./routes/developerRoutes');
const oauthRoutes = require('./routes/oauthRoutes');

app.use('/api/auth', authRoutes);
app.use('/api/developer', developerRoutes);
app.use('/api/oauth', oauthRoutes);

// Health Check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Error Handling
app.use((err, req, res, next) => {
  logger.error(err.stack);
  res.status(500).json({ success: false, message: '出错了！' });
});

module.exports = app;
