const selfsigned = require('selfsigned');
const fs = require('fs');
const path = require('path');
const logger = require('./logger');

const certDir = path.join(__dirname, '../../config');
const keyPath = path.join(certDir, 'key.pem');
const certPath = path.join(certDir, 'cert.pem');

const getCertificate = async () => {
  if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
    logger.info('Using existing SSL certificates.');
    return {
      key: fs.readFileSync(keyPath),
      cert: fs.readFileSync(certPath),
    };
  }

  logger.info('Generating new self-signed SSL certificates...');
  const attrs = [{ name: 'commonName', value: 'localhost' }];
  
  // selfsigned v5 generate is async
  const pems = await selfsigned.generate(attrs, { days: 365 });

  fs.writeFileSync(keyPath, pems.private);
  fs.writeFileSync(certPath, pems.cert);

  logger.info('SSL certificates generated successfully.');

  return {
    key: pems.private,
    cert: pems.cert,
  };
};

module.exports = { getCertificate };
