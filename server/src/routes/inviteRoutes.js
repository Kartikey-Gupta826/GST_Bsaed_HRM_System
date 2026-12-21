const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { protect } = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const { validate, validateIds } = require('../middleware/validate');
const c = require('../controllers/inviteController');
const v = require('../validators/userValidator');

const publicLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again later.' },
});

router.get('/verify/:token', publicLimiter, c.verifyInvite);
router.post('/accept', publicLimiter, validate(v.acceptInviteSchema), c.acceptInvite);

router.use(protect, requireRole('admin', 'manager'));
router.post('/', validate(v.createInviteSchema), c.createInvite);
router.get('/', c.listInvites);
router.delete('/:id', validateIds('id'), c.revokeInvite);

module.exports = router;
