const express = require('express');
const router = express.Router();
const csurf = require('csurf');
const { authorize, approve, token, userinfo } = require('../controllers/oauthController');
const cookieParser = require('cookie-parser');

// CSRF for authorize/approve (Browser-based)
const csrfProtection = csurf({ cookie: { httpOnly: true, secure: true, sameSite: 'strict' } });

// Routes
// 1. GET /authorize - Browser flow, needs CSRF because it renders a form with CSRF token
router.get('/authorize', csrfProtection, authorize);

// 2. POST /approve - Browser submits consent form
router.post('/approve', csrfProtection, approve);

// 3. POST /token - Machine-to-machine, no CSRF needed (uses client_secret)
router.post('/token', token);

// 4. GET /userinfo - API call with Bearer token, no CSRF needed
router.get('/userinfo', userinfo);

module.exports = router;
