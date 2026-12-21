const Task = require('../models/Task');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { isInScope, isAdmin } = require('./scopeService');

const same = (a, b) => String(a) === String(b);

const getTaskForUser = async (actor, taskId) => {
  const task = await Task.findOne({ _id: taskId, companyId: actor.companyId });
  if (!task) throw ApiError.notFound('Task not found');

  const assignee = await User.findOne({ _id: task.assigneeId, companyId: actor.companyId });
  const involved = same(task.creatorId, actor._id) || same(task.assigneeId, actor._id);
  if (!involved && !(assignee && isInScope(actor, assignee))) {
    throw ApiError.notFound('Task not found');
  }
  return { task, assignee };
};

const getTaskPermissions = (actor, task, assignee) => {
  const isCreator = same(task.creatorId, actor._id);
  const isAssignee = same(task.assigneeId, actor._id);
  const supervisor = Boolean(assignee && isInScope(actor, assignee));
  const canManage = isAdmin(actor) || isCreator || supervisor;

  return {
    canEdit: canManage,
    canReassign: canManage && actor.role !== 'employee',
    canChangeStatus: canManage || isAssignee,
    canComplete: canManage,
    canDelete: isAdmin(actor) || isCreator,

    canRequestDelegation:
      isAssignee && actor.role !== 'employee' && !task.parentTaskId && task.status !== 'completed',
  };
};

const withOverdue = (task) => {
  const obj = typeof task.toObject === 'function' ? task.toObject() : task;
  return {
    ...obj,
    isOverdue: obj.status !== 'completed' && new Date(obj.dueDate) < new Date(),
  };
};

const populateTask = (task) =>
  task.populate([
    { path: 'assigneeId', select: 'name email role department' },
    { path: 'creatorId', select: 'name role' },
  ]);

module.exports = { getTaskForUser, getTaskPermissions, withOverdue, populateTask };
