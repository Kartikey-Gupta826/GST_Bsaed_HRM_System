const router = require('express').Router();
const { protect } = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const { validate, validateIds } = require('../middleware/validate');
const tasks = require('../controllers/taskController');
const comments = require('../controllers/commentController');
const delegation = require('../controllers/delegationController');
const v = require('../validators/taskValidator');
const dv = require('../validators/delegationValidator');

router.use(protect);

router.get('/', validate(v.taskQuerySchema, 'query'), tasks.listTasks);
router.post('/', requireRole('admin', 'manager', 'team_lead'), validate(v.createTaskSchema), tasks.createTask);

router.get('/:id', validateIds('id'), tasks.getTask);
router.patch('/:id', validateIds('id'), validate(v.updateTaskSchema), tasks.updateTask);
router.patch('/:id/status', validateIds('id'), validate(v.statusSchema), tasks.changeStatus);
router.patch('/:id/assign', validateIds('id'), validate(v.assignSchema), tasks.reassignTask);
router.delete('/:id', validateIds('id'), tasks.deleteTask);

router.post(
  '/:id/delegation-requests',
  requireRole('admin', 'manager', 'team_lead'),
  validateIds('id'),
  validate(dv.createDelegationSchema),
  delegation.createRequest
);

router.get('/:id/comments', validateIds('id'), comments.listComments);
router.post('/:id/comments', validateIds('id'), validate(v.commentSchema), comments.addComment);
router.get('/:id/activity', validateIds('id'), comments.listActivity);

module.exports = router;
