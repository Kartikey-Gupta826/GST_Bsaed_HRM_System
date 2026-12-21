const router = require('express').Router();
const { protect } = require('../middleware/auth');
const { validateIds } = require('../middleware/validate');
const c = require('../controllers/notificationController');

router.use(protect);
router.get('/', c.listNotifications);
router.patch('/read-all', c.markAllRead);
router.patch('/:id/read', validateIds('id'), c.markRead);

module.exports = router;
