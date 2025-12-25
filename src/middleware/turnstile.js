const axios = require('axios');
const logger = require('../utils/logger');

const verifyTurnstile = async (req, res, next) => {
  const token = req.body['cf-turnstile-response'];
  const secretKey = process.env.TURNSTILE_SECRET_KEY;

  if (!token) {
    return res.status(400).json({ success: false, message: 'Turnstile 验证 Token 缺失' });
  }

  try {
    const response = await axios.post('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      secret: secretKey,
      response: token,
      remoteip: req.ip,
    });

    const data = response.data;

    if (data.success) {
      next();
    } else {
      logger.warn(`Turnstile verification failed for IP ${req.ip}:`, data['error-codes']);
      return res.status(403).json({ success: false, message: 'Turnstile 验证失败', errors: data['error-codes'] });
    }
  } catch (error) {
    logger.error('Error verifying Turnstile token:', error);
    return res.status(500).json({ success: false, message: '验证过程中发生内部服务器错误' });
  }
};

module.exports = verifyTurnstile;
