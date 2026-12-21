const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { validate, validateIds } = require('../middleware/validate');
const c = require('../controllers/gstController');
const { startLookupSchema, submitCaptchaSchema } = require('../validators/gstValidator');

const startLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many GST lookups. Please try again later.' },
});

const submitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again later.' },
});

router.post('/lookups', startLimiter, validate(startLookupSchema), c.startLookup);
router.post('/lookups/:id/captcha', validateIds('id'), validate(submitCaptchaSchema), submitLimiter, c.submitCaptcha);
router.get('/lookups/:id', validateIds('id'), c.getLookup);
router.delete('/lookups/:id', validateIds('id'), c.cancelLookup);

module.exports = router;
