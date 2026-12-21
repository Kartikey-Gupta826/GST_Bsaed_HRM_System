const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const c = require('../controllers/authController');
const v = require('../validators/authValidator');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again later.' },
});

router.post('/signup', authLimiter, validate(v.signupSchema), c.signup);
router.post('/login', authLimiter, validate(v.loginSchema), c.login);
router.post('/forgot-password', authLimiter, validate(v.forgotPasswordSchema), c.forgotPassword);
router.post('/reset-password', authLimiter, validate(v.resetPasswordSchema), c.resetPassword);

router.get('/me', protect, c.me);
router.post('/change-password', protect, validate(v.changePasswordSchema), c.changePassword);

module.exports = router;
