require('dotenv').config();

const required = ['MONGO_URI', 'JWT_SECRET'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
}
if (process.env.JWT_SECRET.length < 16) {
  throw new Error('JWT_SECRET must be at least 16 characters long');
}

module.exports = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  clientUrl: (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, ''),
  showDevLinks: process.env.SHOW_DEV_LINKS === 'true',

  gstVerificationRequired: process.env.GST_VERIFICATION_REQUIRED !== 'false',
  gstCaptureEnabled: process.env.GST_CAPTURE_ENABLED === 'true',
  gstSessionTimeoutMs: Number(process.env.GST_SESSION_TIMEOUT_MS) || 5 * 60 * 1000,
  gstHeadless: process.env.GST_HEADLESS !== 'false',
  gstMaxCaptchaAttempts: Number(process.env.GST_MAX_CAPTCHA_ATTEMPTS) || 3,
  gstMaxSessions: Number(process.env.GST_MAX_SESSIONS) || 2,
};
