const User = require('../models/User');
const Task = require('../models/Task');
const ApiError = require('../utils/ApiError');
const { canAssignTo, isAdmin } = require('./scopeService');
const { logActivity } = require('./activityService');
const { notify } = require('./notificationService');

const day = (d) => new Date(d).toISOString().slice(0, 10);

const getApprover = async (parentTask) => {
  const creator = await User.findOne({
    _id: parentTask.creatorId,
    companyId: parentTask.companyId,
    isActive: true,
  });
  if (creator) return creator;

  const admin = await User.findOne({ companyId: parentTask.companyId, role: 'admin', isActive: true });
  if (!admin) throw ApiError.badRequest('No active approver found for this task');
  return admin;
};

const validatePlan = async ({ requester, parentTask, items }) => {
  if (!requester.isActive) throw ApiError.badRequest('The requesting user is no longer active');
  if (String(parentTask.assigneeId) !== String(requester._id)) {
    throw ApiError.badRequest('This task is no longer assigned to the person who made the request');
  }
  if (parentTask.status === 'completed') throw ApiError.badRequest('The parent task is already completed');
  if (parentTask.parentTaskId) throw ApiError.badRequest('Subtasks cannot be split further');

  const ids = [...new Set(items.map((i) => String(i.assigneeId)))];
  const users = await User.find({ _id: { $in: ids }, companyId: requester.companyId });
  const byId = new Map(users.map((u) => [String(u._id), u]));

  items.forEach((item, idx) => {
    const label = `Subtask ${idx + 1} ("${item.title}")`;
    const assignee = byId.get(String(item.assigneeId));
    if (!assignee) throw ApiError.badRequest(`${label}: assignee not found`);
    if (!canAssignTo(requester, assignee)) {
      throw ApiError.forbidden(`${label}: ${assignee.name} is not someone work can be assigned to`);
    }
    if (new Date(item.dueDate) > new Date(parentTask.dueDate)) {
      throw ApiError.badRequest(`${label}: due date cannot be after the parent task's due date (${day(parentTask.dueDate)})`);
    }
  });

  return byId;
};

const createSubtasks = async ({ requester, parentTask, items }) => {
  const byId = await validatePlan({ requester, parentTask, items });

  const created = await Task.insertMany(
    items.map((item) => ({
      companyId: requester.companyId,
      title: item.title,
      description: item.description || '',
      priority: item.priority || 'medium',
      dueDate: item.dueDate,
      department: byId.get(String(item.assigneeId)).department,
      creatorId: requester._id,
      assigneeId: item.assigneeId,
      parentTaskId: parentTask._id,
    }))
  );

  for (const task of created) {
    await logActivity({ companyId: requester.companyId, taskId: task._id, actorId: requester._id, action: 'created' });
    await notify({
      companyId: requester.companyId,
      recipientId: task.assigneeId,
      actorId: requester._id,
      type: 'task_assigned',
      message: `${requester.name} assigned you a task: ${task.title}`,
      taskId: task._id,
    });
  }
  return created;
};

const waitingFilter = (actor) =>
  isAdmin(actor)
    ? { companyId: actor.companyId, status: 'pending' }
    : { companyId: actor.companyId, status: 'pending', approverId: actor._id };

module.exports = { getApprover, validatePlan, createSubtasks, waitingFilter };
