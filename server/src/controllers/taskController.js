const Task = require('../models/Task');
const User = require('../models/User');
const Comment = require('../models/Comment');
const TaskActivity = require('../models/TaskActivity');
const Notification = require('../models/Notification');
const DelegationRequest = require('../models/DelegationRequest');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const escapeRegex = require('../utils/escapeRegex');
const { canAssignTo, getDownstreamIds, getVisibleTaskFilter, isAdmin } = require('../services/scopeService');
const { getTaskForUser, getTaskPermissions, withOverdue, populateTask } = require('../services/taskService');
const { notify } = require('../services/notificationService');
const { logActivity } = require('../services/activityService');

const same = (a, b) => String(a) === String(b);

const createTask = asyncHandler(async (req, res) => {
  const actor = req.user;
  const { title, description, assigneeId, priority, dueDate, department } = req.body;

  const assignee = await User.findOne({ _id: assigneeId, companyId: actor.companyId });
  if (!assignee) throw ApiError.notFound('Assignee not found');
  if (!canAssignTo(actor, assignee)) {
    throw ApiError.forbidden('You cannot assign tasks to this user');
  }

  const task = await Task.create({
    companyId: actor.companyId,
    title,
    description,
    priority,
    dueDate,
    department: department || assignee.department,
    creatorId: actor._id,
    assigneeId: assignee._id,
  });

  await logActivity({ companyId: actor.companyId, taskId: task._id, actorId: actor._id, action: 'created' });
  await notify({
    companyId: actor.companyId,
    recipientId: assignee._id,
    actorId: actor._id,
    type: 'task_assigned',
    message: `${actor.name} assigned you a task: ${task.title}`,
    taskId: task._id,
  });

  await populateTask(task);
  res.status(201).json({ success: true, task: withOverdue(task) });
});

const listTasks = asyncHandler(async (req, res) => {
  const actor = req.user;
  const q = req.query;

  const visible = await getVisibleTaskFilter(actor);
  const extra = {};

  if (q.view === 'assigned') extra.assigneeId = actor._id;
  else if (q.view === 'created') extra.creatorId = actor._id;
  else if (q.view === 'team') {
    extra.assigneeId = isAdmin(actor)
      ? { $ne: actor._id }
      : { $in: await getDownstreamIds(actor) };
  }

  extra.$and = [];
  if (q.assigneeId) extra.$and.push({ assigneeId: q.assigneeId });
  if (q.status) extra.status = q.status;
  if (q.priority) extra.priority = q.priority;
  if (q.department) extra.department = q.department;
  if (q.search) extra.title = { $regex: escapeRegex(q.search), $options: 'i' };
  if (q.overdue === 'true') {
    extra.$and.push({ dueDate: { $lt: new Date() } }, { status: { $ne: 'completed' } });
  }

  const filter = { $and: [visible, extra] };
  const sort = { [q.sortBy]: q.order === 'desc' ? -1 : 1, _id: 1 };

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .sort(sort)
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .populate('assigneeId', 'name email role department')
      .populate('creatorId', 'name role')
      .lean(),
    Task.countDocuments(filter),
  ]);

  res.json({
    success: true,
    tasks: tasks.map(withOverdue),
    page: q.page,
    limit: q.limit,
    total,
    totalPages: Math.ceil(total / q.limit),
  });
});

const getTask = asyncHandler(async (req, res) => {
  const actor = req.user;
  const { task, assignee } = await getTaskForUser(actor, req.params.id);
  const permissions = getTaskPermissions(actor, task, assignee);

  const [statusRows, visible, parent, pending] = await Promise.all([
    Task.aggregate([
      { $match: { companyId: actor.companyId, parentTaskId: task._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    getVisibleTaskFilter(actor),
    task.parentTaskId
      ? Task.findOne({ _id: task.parentTaskId, companyId: actor.companyId }).select('title status')
      : null,
    DelegationRequest.findOne({
      companyId: actor.companyId,
      parentTaskId: task._id,
      status: 'pending',
    }).select('requestedBy approverId createdAt'),
  ]);

  const total = statusRows.reduce((sum, r) => sum + r.count, 0);
  const completed = (statusRows.find((r) => r._id === 'completed') || {}).count || 0;
  const subtasks = total
    ? await Task.find({ $and: [visible, { parentTaskId: task._id }] })
        .sort({ dueDate: 1 })
        .populate('assigneeId', 'name role')
        .lean()
    : [];

  await populateTask(task);
  res.json({
    success: true,
    task: withOverdue(task),
    permissions: { ...permissions, canRequestDelegation: permissions.canRequestDelegation && !pending },
    parent: parent ? { id: parent._id, title: parent.title, status: parent.status } : null,
    subtasks: subtasks.map(withOverdue),
    progress: { total, completed },
    pendingDelegation: pending,
  });
});

const updateTask = asyncHandler(async (req, res) => {
  const actor = req.user;
  const { task, assignee } = await getTaskForUser(actor, req.params.id);
  if (!getTaskPermissions(actor, task, assignee).canEdit) {
    throw ApiError.forbidden('You cannot edit this task');
  }

  const changes = [];
  for (const field of ['title', 'description', 'priority', 'dueDate', 'department']) {
    if (req.body[field] === undefined) continue;
    const before = task[field];
    const after = req.body[field];
    if (String(before ?? '') === String(after ?? '')) continue;

    task[field] = after;
    const action =
      field === 'priority' ? 'priority_changed' : field === 'dueDate' ? 'due_date_changed' : 'updated';
    changes.push({ action, field, from: before, to: after });
  }

  if (changes.length) {
    await task.save();
    for (const c of changes) {
      await logActivity({ companyId: actor.companyId, taskId: task._id, actorId: actor._id, ...c });
    }
  }

  await populateTask(task);
  res.json({ success: true, task: withOverdue(task) });
});

const changeStatus = asyncHandler(async (req, res) => {
  const actor = req.user;
  const { status } = req.body;
  const { task, assignee } = await getTaskForUser(actor, req.params.id);
  const perms = getTaskPermissions(actor, task, assignee);

  if (!perms.canChangeStatus) throw ApiError.forbidden('You cannot change the status of this task');
  if (task.status === status) throw ApiError.badRequest(`Task is already ${status}`);

  if (task.parentTaskId && status !== 'completed') {
    const parent = await Task.findOne({ _id: task.parentTaskId, companyId: actor.companyId });
    if (parent && parent.status === 'completed') {
      throw ApiError.badRequest('Reopen the parent task first');
    }
  }

  if ((status === 'completed' || task.status === 'completed') && !perms.canComplete) {
    throw ApiError.forbidden('Only the task creator or a supervisor can complete or reopen a task');
  }

  if (status === 'completed') {
    const openSubtasks = await Task.countDocuments({
      companyId: actor.companyId,
      parentTaskId: task._id,
      status: { $ne: 'completed' },
    });
    if (openSubtasks > 0) {
      throw ApiError.badRequest(`Complete the ${openSubtasks} remaining subtask(s) before completing this task`);
    }
  }

  const from = task.status;
  task.status = status;
  await task.save();

  await logActivity({
    companyId: actor.companyId,
    taskId: task._id,
    actorId: actor._id,
    action: status === 'completed' ? 'completed' : 'status_changed',
    field: 'status',
    from,
    to: status,
  });

  const recipientId = same(actor._id, task.assigneeId) ? task.creatorId : task.assigneeId;
  await notify({
    companyId: actor.companyId,
    recipientId,
    actorId: actor._id,
    type: 'status_changed',
    message: `${actor.name} changed "${task.title}" from ${from} to ${status}`,
    taskId: task._id,
  });

  await populateTask(task);
  res.json({ success: true, task: withOverdue(task) });
});

const reassignTask = asyncHandler(async (req, res) => {
  const actor = req.user;
  const { task, assignee: oldAssignee } = await getTaskForUser(actor, req.params.id);
  if (!getTaskPermissions(actor, task, oldAssignee).canReassign) {
    throw ApiError.forbidden('You cannot reassign this task');
  }

  const newAssignee = await User.findOne({ _id: req.body.assigneeId, companyId: actor.companyId });
  if (!newAssignee) throw ApiError.notFound('Assignee not found');
  if (!canAssignTo(actor, newAssignee)) throw ApiError.forbidden('You cannot assign tasks to this user');
  if (same(task.assigneeId, newAssignee._id)) throw ApiError.badRequest('Task is already assigned to this user');

  const from = task.assigneeId;
  task.assigneeId = newAssignee._id;
  await task.save();

  await DelegationRequest.updateMany(
    { companyId: actor.companyId, parentTaskId: task._id, status: 'pending' },
    { status: 'cancelled', decidedAt: new Date(), decisionNote: 'Task was reassigned' }
  );

  await logActivity({
    companyId: actor.companyId,
    taskId: task._id,
    actorId: actor._id,
    action: 'reassigned',
    field: 'assignee',
    from: oldAssignee ? oldAssignee.name : String(from),
    to: newAssignee.name,
  });
  await notify({
    companyId: actor.companyId,
    recipientId: newAssignee._id,
    actorId: actor._id,
    type: 'task_reassigned',
    message: `${actor.name} assigned you a task: ${task.title}`,
    taskId: task._id,
  });
  await notify({
    companyId: actor.companyId,
    recipientId: from,
    actorId: actor._id,
    type: 'task_reassigned',
    message: `"${task.title}" was reassigned to ${newAssignee.name}`,
    taskId: task._id,
  });

  await populateTask(task);
  res.json({ success: true, task: withOverdue(task) });
});

const deleteTask = asyncHandler(async (req, res) => {
  const { task, assignee } = await getTaskForUser(req.user, req.params.id);
  if (!getTaskPermissions(req.user, task, assignee).canDelete) {
    throw ApiError.forbidden('Only the task creator or the admin can delete this task');
  }

  const companyId = req.user.companyId;

  const subtaskIds = await Task.distinct('_id', { companyId, parentTaskId: task._id });
  const allIds = [task._id, ...subtaskIds];

  await Promise.all([
    Comment.deleteMany({ companyId, taskId: { $in: allIds } }),
    TaskActivity.deleteMany({ companyId, taskId: { $in: allIds } }),
    Notification.deleteMany({ companyId, taskId: { $in: allIds } }),
    DelegationRequest.deleteMany({ companyId, parentTaskId: task._id }),
  ]);
  await Task.deleteMany({ companyId, _id: { $in: allIds } });

  res.json({ success: true, message: 'Task deleted' });
});

module.exports = { createTask, listTasks, getTask, updateTask, changeStatus, reassignTask, deleteTask };
