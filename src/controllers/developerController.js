const Client = require('../models/Client');
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');

exports.createClient = async (req, res) => {
  const { name, redirectUris, activationCode } = req.body;
  const userId = req.user.id;

  try {
    // Check existing clients count
    const clientCount = await Client.count({ where: { userId } });
    
    // If user already has 1 or more apps, require activation code
    if (clientCount >= 1) {
      const VALID_CODE = process.env.ACTIVATION_CODE || 'VIP888';
      if (!activationCode || activationCode !== VALID_CODE) {
        return res.status(403).json({ 
          success: false, 
          message: '创建第2个及以上应用需要正确的激活码 (默认为 VIP888)' 
        });
      }
    }

    const { clientId, clientSecret } = Client.generateCredentials();
    
    const client = await Client.create({
      name,
      redirectUris, // Array
      userId,
      clientId,
      clientSecret
    });

    res.status(201).json({
      success: true,
      client: {
        id: client.id,
        name: client.name,
        clientId: client.clientId,
        clientSecret: client.clientSecret, // Show only once
        redirectUris: client.redirectUris
      }
    });
  } catch (error) {
    console.error('Create Client Error:', error);
    res.status(500).json({ success: false, message: '创建应用失败' });
  }
};

exports.getClients = async (req, res) => {
  const userId = req.user.id;
  try {
    const clients = await Client.findAll({ where: { userId } });
    // Mask secrets in list view
    const safeClients = clients.map(c => ({
      id: c.id,
      name: c.name,
      clientId: c.clientId,
      redirectUris: c.redirectUris,
      createdAt: c.createdAt
    }));
    
    res.json({ success: true, clients: safeClients });
  } catch (error) {
    res.status(500).json({ success: false, message: '获取应用列表失败' });
  }
};

exports.regenerateSecret = async (req, res) => {
  const { clientId } = req.body;
  const userId = req.user.id;

  try {
    const client = await Client.findOne({ where: { clientId, userId } });
    if (!client) return res.status(404).json({ success: false, message: '应用不存在' });

    client.clientSecret = crypto.randomBytes(32).toString('hex');
    await client.save();

    res.json({ success: true, clientSecret: client.clientSecret });
  } catch (error) {
    res.status(500).json({ success: false, message: '重置密钥失败' });
  }
};

exports.deleteClient = async (req, res) => {
  const { clientId } = req.body;
  const userId = req.user.id;

  try {
    const client = await Client.findOne({ where: { clientId, userId } });
    if (!client) return res.status(404).json({ success: false, message: '应用不存在' });

    await client.destroy();
    res.json({ success: true, message: '应用已删除' });
  } catch (error) {
    res.status(500).json({ success: false, message: '删除失败' });
  }
};
