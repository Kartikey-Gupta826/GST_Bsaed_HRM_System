const router = require('express').Router();
const { protect } = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const { validate, validateIds } = require('../middleware/validate');
const c = require('../controllers/delegationController');
const v = require('../validators/delegationValidator');

router.use(protect);

router.get('/', validate(v.listDelegationQuerySchema, 'query'), c.listRequests);
router.get('/:id', validateIds('id'), c.getRequest);

router.patch('/:id/approve', requireRole('admin', 'manager', 'team_lead'), validateIds('id'), validate(v.approveSchema), c.approveRequest);
router.patch('/:id/reject', requireRole('admin', 'manager', 'team_lead'), validateIds('id'), validate(v.rejectSchema), c.rejectRequest);
router.patch('/:id/cancel', validateIds('id'), c.cancelRequest);

module.exports = router;
