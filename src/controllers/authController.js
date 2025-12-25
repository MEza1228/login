const User = require('../models/User');
const jwt = require('jsonwebtoken');
const zxcvbn = require('zxcvbn');
const logger = require('../utils/logger');

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
};

exports.register = async (req, res) => {
  const { username, email, password } = req.body;

  try {
    // Check password strength
    const passwordStrength = zxcvbn(password);
    if (passwordStrength.score < 3) {
      return res.status(400).json({
        success: false,
        message: '密码太弱，请使用更强的密码。',
        feedback: passwordStrength.feedback,
      });
    }

    const userExists = await User.findOne({ where: { username } });
    if (userExists) {
      return res.status(400).json({ success: false, message: '用户名已存在' });
    }

    const emailExists = await User.findOne({ where: { email } });
    if (emailExists) {
      return res.status(400).json({ success: false, message: '邮箱已被注册' });
    }

    const user = await User.create({ username, email, password });
    
    // Create token
    const token = generateToken(user.id);

    // Send cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: req.secure || process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 3600000, // 1 hour
    });

    res.status(201).json({
      success: true,
      message: '用户注册成功',
      user: { id: user.id, username: user.username },
    });
  } catch (error) {
    logger.error('Registration Error:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
};

exports.login = async (req, res) => {
  const { username, password, redirectUrl } = req.body; // Add redirectUrl destructuring

  try {
    const user = await User.findOne({ where: { username } });

    // Lockout logic could be expanded here (checking lockUntil)
    
    if (!user) {
      return res.status(401).json({ success: false, message: '用户名或密码错误' });
    }

    const isMatch = await user.validPassword(password);

    if (!isMatch) {
      // Increment login attempts logic here if needed
      return res.status(401).json({ success: false, message: '用户名或密码错误' });
    }

    // Update last login time
    user.lastLogin = new Date();
    await user.save();

    const token = generateToken(user.id);

    res.cookie('token', token, {
      httpOnly: true,
      secure: req.secure || process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 3600000,
    });

    res.json({
      success: true,
      message: '登录成功',
      token, // Return token in body as requested
      user: { id: user.id, username: user.username },
      redirectUrl: redirectUrl || undefined // Echo redirectUrl if provided
    });
  } catch (error) {
    logger.error('Login Error:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
};

exports.apiLogin = async (req, res) => {
  const { username, password } = req.body;

  try {
    const user = await User.findOne({ where: { username } });

    if (!user) {
      return res.status(401).json({ success: false, message: '用户名或密码错误' });
    }

    const isMatch = await user.validPassword(password);

    if (!isMatch) {
      return res.status(401).json({ success: false, message: '用户名或密码错误' });
    }

    // Generate token
    const token = generateToken(user.id);

    // Set INDEPENDENT cookie for API/OAuth sessions
    res.cookie('api_token', token, {
      httpOnly: true,
      secure: req.secure || process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 3600000, // 1 hour
    });

    logger.info(`User ${username} logged in via API Login`);

    res.json({
      success: true,
      message: 'API 登录成功',
      token,
      user: { id: user.id, username: user.username }
    });
  } catch (error) {
    logger.error('API Login Error:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
};

exports.logout = (req, res) => {
  res.clearCookie('token');
  res.json({ success: true, message: '登出成功' });
};

exports.getCsrfToken = (req, res) => {
  res.json({ csrfToken: req.csrfToken() });
};

exports.updateEmail = async (req, res) => {
  const { newEmail, password } = req.body;
  const userId = req.user.id;

  try {
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ success: false, message: '用户不存在' });

    const isMatch = await user.validPassword(password);
    if (!isMatch) return res.status(401).json({ success: false, message: '密码错误' });

    const emailExists = await User.findOne({ where: { email: newEmail } });
    if (emailExists) return res.status(400).json({ success: false, message: '该邮箱已被使用' });

    user.email = newEmail;
    await user.save();

    res.json({ success: true, message: '邮箱修改成功' });
  } catch (error) {
    logger.error('Update Email Error:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
};

exports.updatePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user.id;

  try {
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ success: false, message: '用户不存在' });

    const isMatch = await user.validPassword(currentPassword);
    if (!isMatch) return res.status(401).json({ success: false, message: '当前密码错误' });

    const passwordStrength = zxcvbn(newPassword);
    if (passwordStrength.score < 3) {
      return res.status(400).json({
        success: false,
        message: '新密码太弱',
        feedback: passwordStrength.feedback,
      });
    }

    user.password = newPassword; // Hook will hash it
    await user.save();

    res.json({ success: true, message: '密码修改成功' });
  } catch (error) {
    logger.error('Update Password Error:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
};

exports.deleteAccount = async (req, res) => {
  const { password } = req.body;
  const userId = req.user.id;

  try {
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ success: false, message: '用户不存在' });

    const isMatch = await user.validPassword(password);
    if (!isMatch) return res.status(401).json({ success: false, message: '密码错误' });

    await user.destroy();
    res.clearCookie('token');
    res.json({ success: true, message: '账户已注销' });
  } catch (error) {
    logger.error('Delete Account Error:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
};

exports.me = async (req, res) => {
  try {
    // Assuming auth middleware sets req.user
    const user = await User.findByPk(req.user.id, { attributes: ['id', 'username', 'email', 'createdAt', 'lastLogin'] });
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: '服务器错误' });
  }
};
