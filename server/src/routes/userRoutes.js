const router = require('express').Router();
const { protect } = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const { validate, validateIds } = require('../middleware/validate');
const c = require('../controllers/userController');
const v = require('../validators/userValidator');

router.use(protect);

router.get('/', validate(v.listUsersQuerySchema, 'query'), c.listUsers);
router.get('/assignable', requireRole('admin', 'manager', 'team_lead'), c.listAssignable);
router.patch('/me', validate(v.updateMeSchema), c.updateMe);

router.get('/:id', validateIds('id'), c.getUser);
router.patch('/:id', requireRole('admin'), validateIds('id'), validate(v.updateUserSchema), c.updateUser);
router.patch('/:id/deactivate', requireRole('admin'), validateIds('id'), c.deactivateUser);
router.patch('/:id/reactivate', requireRole('admin'), validateIds('id'), c.reactivateUser);

module.exports = router;
