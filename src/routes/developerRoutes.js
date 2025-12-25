const express = require('express');
const router = express.Router();
const csurf = require('csurf');
const { createClient, getClients, regenerateSecret, deleteClient } = require('../controllers/developerController');
const verifyToken = require('../middleware/auth');

// CSRF Protection
const csrfProtection = csurf({ cookie: { httpOnly: true, secure: true, sameSite: 'strict' } });

// All routes require login
router.use(verifyToken);

router.get('/clients', getClients);
router.post('/clients', csrfProtection, createClient);
router.post('/clients/secret', csrfProtection, regenerateSecret);
router.delete('/clients', csrfProtection, deleteClient);

module.exports = router;
