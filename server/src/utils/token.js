const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { jwtSecret, jwtExpiresIn } = require('../config/env');

const signAuthToken = (user) =>
  jwt.sign({ id: String(user._id), tv: user.tokenVersion || 0 }, jwtSecret, {
    expiresIn: jwtExpiresIn,
    algorithm: 'HS256',
  });

const generateRandomToken = () => crypto.randomBytes(32).toString('hex');
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

module.exports = { signAuthToken, generateRandomToken, hashToken };
