const { Sequelize } = require('sequelize');
const path = require('path');
const logger = require('../utils/logger');

let sequelize;

if (process.env.DATABASE_URL) {
  // Use PostgreSQL if DATABASE_URL is present
  sequelize = new Sequelize(process.env.DATABASE_URL, {
    dialect: 'postgres',
    logging: (msg) => logger.debug(msg),
    dialectOptions: {
      ssl: {
        require: true,
        rejectUnauthorized: false
      }
    }
  });
} else {
  // Fallback to SQLite
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: process.env.NODE_ENV === 'test' ? ':memory:' : path.join(__dirname, '../../database.sqlite'),
    logging: process.env.NODE_ENV === 'test' ? false : (msg) => logger.debug(msg),
  });
}

const connectDB = async () => {
  try {
    await sequelize.authenticate();
    logger.info(`Database connection has been established successfully using ${sequelize.getDialect()}.`);
    // Sync models
    await sequelize.sync({ alter: true });
    logger.info('Database models synced.');
  } catch (error) {
    logger.error('Unable to connect to the database:', error);
    process.exit(1);
  }
};

module.exports = { sequelize, connectDB };
