const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');

const Client = sequelize.define('Client', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  clientId: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  clientSecret: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  redirectUris: {
    type: DataTypes.TEXT, // Stored as comma-separated strings or JSON string
    allowNull: false,
    defaultValue: '',
    get() {
      const rawValue = this.getDataValue('redirectUris');
      return rawValue ? rawValue.split(',') : [];
    },
    set(value) {
      this.setDataValue('redirectUris', Array.isArray(value) ? value.join(',') : value);
    }
  },
  userId: {
    type: DataTypes.UUID, // Owner of the app
    allowNull: false,
  }
});

// Helper to generate credentials
Client.generateCredentials = () => {
  return {
    clientId: uuidv4(),
    clientSecret: crypto.randomBytes(32).toString('hex'),
  };
};

module.exports = Client;
