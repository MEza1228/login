const express = require('express');
const router = express.Router();
const csurf = require('csurf');
const { register, login, apiLogin, logout, getCsrfToken, me, updateEmail, updatePassword, deleteAccount } = require('../controllers/authController');
const { loginLimiter } = require('../middleware/rateLimiter');
const verifyTurnstile = require('../middleware/turnstile');
const verifyToken = require('../middleware/auth');

// CSRF Protection Middleware
const isProduction = process.env.NODE_ENV === 'production';
const csrfProtection = csurf({ 
    cookie: { 
        httpOnly: true, 
        secure: isProduction, // Only require secure in production
        sameSite: 'strict' 
    } 
});

// Routes
router.get('/csrf-token', csrfProtection, getCsrfToken);
router.post('/register', csrfProtection, register);
router.post('/login', csrfProtection, loginLimiter, verifyTurnstile, login);
router.post('/api-login', csrfProtection, loginLimiter, verifyTurnstile, apiLogin); // New Dedicated Route
router.post('/logout', logout);
router.get('/me', verifyToken, me);
router.put('/email', verifyToken, csrfProtection, updateEmail);
router.put('/password', verifyToken, csrfProtection, updatePassword);
router.delete('/account', verifyToken, csrfProtection, deleteAccount);

module.exports = router;
