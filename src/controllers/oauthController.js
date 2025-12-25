const Client = require('../models/Client');
const AuthCode = require('../models/AuthCode');
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const path = require('path');

// 1. Authorization Endpoint (Show Consent Screen)
exports.authorize = async (req, res) => {
  const { client_id, redirect_uri, response_type, state } = req.query;

  if (!client_id || !redirect_uri || response_type !== 'code') {
    return res.status(400).send('Invalid request parameters');
  }

  try {
    const client = await Client.findOne({ where: { clientId: client_id } });
    if (!client) return res.status(400).send('Invalid Client ID');

    // Validate redirect_uri
    if (!client.redirectUris.includes(redirect_uri)) {
      return res.status(400).send('Invalid Redirect URI');
    }

    // Serve a simple HTML consent page
    // In a real app, this would be a proper template
    // We'll verify user login status via cookie token first
    // Since this is an API call, we might rely on the browser's cookie if it's a GET request
    
    // If user is not logged in (no token), redirect to API LOGIN page with `returnUrl`
    // We check BOTH 'token' (main site) and 'api_token' (independent session) to allow seamless SSO if desired,
    // OR strict separation if we only check api_token. 
    // Requirement says "Independent session management", so we should prefer api_token.
    // However, to avoid bad UX where main site users must login again, we can accept both.
    // BUT "Separated from background management login" implies we should strictly use api_token for this flow?
    // Let's support api_token primarily. If we want strict separation, we ignore 'token'.
    
    let token = req.cookies.api_token;
    
    // Fallback: If no api_token, check standard token? 
    // If we want STRICT separation, we DO NOT check req.cookies.token.
    // Let's stick to strict separation as requested.
    
    if (!token) {
        return res.redirect(`/api-login.html?returnUrl=${encodeURIComponent(req.originalUrl)}`);
    }

    // Verify token
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findByPk(decoded.id);
        
        // Show consent form
        // We'll just return a simple HTML string for now
        const html = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>授权许可</title>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
                body { font-family: sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; background: #f5f5f5; }
                .card { background: white; padding: 30px; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); max-width: 400px; width: 100%; text-align: center; }
                .btn { display: block; width: 100%; padding: 12px; margin-top: 10px; border: none; border-radius: 4px; cursor: pointer; font-size: 16px; }
                .btn-allow { background: #3498db; color: white; }
                .btn-deny { background: #e0e0e0; color: #333; }
                h2 { margin-top: 0; }
                .client-name { font-weight: bold; color: #2c3e50; }
            </style>
        </head>
        <body>
            <div class="card">
                <h2>授权请求</h2>
                <p>应用 <span class="client-name">${client.name}</span> 请求访问您的账户信息。</p>
                <form action="/api/oauth/approve" method="POST">
                    <input type="hidden" name="client_id" value="${client_id}">
                    <input type="hidden" name="redirect_uri" value="${redirect_uri}">
                    <input type="hidden" name="state" value="${state || ''}">
                    <input type="hidden" name="_csrf" value="${req.csrfToken()}">
                    <button type="submit" class="btn btn-allow">允许访问</button>
                </form>
                <a href="${redirect_uri}?error=access_denied"><button class="btn btn-deny">拒绝</button></a>
            </div>
        </body>
        </html>
        `;
        res.send(html);
    } catch (e) {
        return res.redirect(`/api-login.html?returnUrl=${encodeURIComponent(req.originalUrl)}`);
    }

  } catch (error) {
    console.error(error);
    res.status(500).send('Server Error');
  }
};

// 2. Approve Authorization (Handle POST from consent screen)
exports.approve = async (req, res) => {
    const { client_id, redirect_uri, state } = req.body;
    const token = req.cookies.api_token; // Use api_token
    
    if (!token) return res.status(401).send('Session expired');

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const userId = decoded.id;

        // Generate Auth Code
        const code = crypto.randomBytes(16).toString('hex');
        await AuthCode.create({
            code,
            clientId: client_id,
            userId,
            redirectUri: redirect_uri,
            expiresAt: new Date(Date.now() + 10 * 60 * 1000) // 10 mins
        });

        // Redirect back to app
        const redirectUrl = new URL(redirect_uri);
        redirectUrl.searchParams.append('code', code);
        if (state) redirectUrl.searchParams.append('state', state);

        res.redirect(redirectUrl.toString());

    } catch (error) {
        console.error(error);
        res.status(500).send('Server Error');
    }
};

// 3. Token Endpoint (Exchange code for token)
exports.token = async (req, res) => {
    const { grant_type, code, client_id, client_secret, redirect_uri } = req.body;

    if (grant_type !== 'authorization_code') {
        return res.status(400).json({ error: 'unsupported_grant_type' });
    }

    try {
        // Verify Client
        const client = await Client.findOne({ where: { clientId: client_id, clientSecret: client_secret } });
        if (!client) return res.status(401).json({ error: 'invalid_client' });

        // Verify Code
        const authCode = await AuthCode.findOne({ where: { code } });
        if (!authCode) return res.status(400).json({ error: 'invalid_grant' });

        if (authCode.expiresAt < new Date()) {
            await authCode.destroy();
            return res.status(400).json({ error: 'invalid_grant', error_description: 'Code expired' });
        }

        if (authCode.clientId !== client_id) { // Should match
             return res.status(400).json({ error: 'invalid_grant' });
        }

        // Generate Access Token (JWT)
        const accessToken = jwt.sign(
            { 
                id: authCode.userId, 
                clientId: client_id,
                scope: 'user_info'
            },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );

        // Burn the code
        await authCode.destroy();

        res.json({
            access_token: accessToken,
            token_type: 'Bearer',
            expires_in: 3600
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'server_error' });
    }
};

// 4. User Info Endpoint
exports.userinfo = async (req, res) => {
    // This endpoint expects a Bearer token in Header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'unauthorized' });
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        
        // Ensure it's an OAuth token (has clientId)
        if (!decoded.clientId) {
             return res.status(403).json({ error: 'forbidden' });
        }

        const user = await User.findByPk(decoded.id, {
            attributes: ['id', 'username', 'email', 'createdAt']
        });

        if (!user) return res.status(404).json({ error: 'user_not_found' });

        res.json({
            sub: user.id,
            name: user.username,
            email: user.email,
            email_verified: true
        });

    } catch (error) {
        res.status(401).json({ error: 'invalid_token' });
    }
};
