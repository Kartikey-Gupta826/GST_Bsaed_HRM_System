const Comment = require('../models/Comment');
const TaskActivity = require('../models/TaskActivity');
const asyncHandler = require('../utils/asyncHandler');
const { getTaskForUser } = require('../services/taskService');
const { notify } = require('../services/notificationService');
const { logActivity } = require('../services/activityService');

const listComments = asyncHandler(async (req, res) => {
  const { task } = await getTaskForUser(req.user, req.params.id);
  const comments = await Comment.find({ companyId: req.user.companyId, taskId: task._id })
    .sort({ createdAt: 1 })
    .populate('authorId', 'name role');
  res.json({ success: true, comments });
});

const addComment = asyncHandler(async (req, res) => {
  const actor = req.user;
  const { task } = await getTaskForUser(actor, req.params.id);

  const comment = await Comment.create({
    companyId: actor.companyId,
    taskId: task._id,
    authorId: actor._id,
    text: req.body.text,
    linkUrl: req.body.linkUrl || null,
  });

  await logActivity({ companyId: actor.companyId, taskId: task._id, actorId: actor._id, action: 'commented' });

  for (const recipientId of [task.creatorId, task.assigneeId]) {
    await notify({
      companyId: actor.companyId,
      recipientId,
      actorId: actor._id,
      type: 'comment_added',
      message: `${actor.name} commented on "${task.title}"`,
      taskId: task._id,
    });
  }

  await comment.populate('authorId', 'name role');
  res.status(201).json({ success: true, comment });
});

const listActivity = asyncHandler(async (req, res) => {
  const { task } = await getTaskForUser(req.user, req.params.id);
  const activity = await TaskActivity.find({ companyId: req.user.companyId, taskId: task._id })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate('actorId', 'name role');
  res.json({ success: true, activity });
});

module.exports = { listComments, addComment, listActivity };
