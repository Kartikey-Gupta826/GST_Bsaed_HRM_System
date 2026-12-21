const DelegationRequest = require('../models/DelegationRequest');
const Task = require('../models/Task');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { isAdmin } = require('../services/scopeService');
const { getTaskForUser } = require('../services/taskService');
const { getApprover, validatePlan, createSubtasks, waitingFilter } = require('../services/delegationService');
const { notify } = require('../services/notificationService');
const { logActivity } = require('../services/activityService');

const same = (a, b) => String(a) === String(b);

const populateRequest = (query) =>
  query
    .populate('parentTaskId', 'title dueDate status')
    .populate('requestedBy', 'name role')
    .populate('approverId', 'name role')
    .populate('decidedBy', 'name role')
    .populate('items.assigneeId', 'name role');

const loadInvolvedRequest = async (actor, id) => {
  const request = await DelegationRequest.findOne({ _id: id, companyId: actor.companyId });
  if (!request) throw ApiError.notFound('Request not found');

  const involved =
    isAdmin(actor) || same(request.requestedBy, actor._id) || same(request.approverId, actor._id);
  if (!involved) throw ApiError.notFound('Request not found');
  return request;
};

const loadParent = async (actor, request) => {
  const parent = await Task.findOne({ _id: request.parentTaskId, companyId: actor.companyId });
  if (!parent) throw ApiError.notFound('The parent task no longer exists');
  return parent;
};

const createRequest = asyncHandler(async (req, res) => {
  const actor = req.user;
  const { items, note } = req.body;

  const { task } = await getTaskForUser(actor, req.params.id);
  if (!same(task.assigneeId, actor._id)) {
    throw ApiError.forbidden('Only the person this task is assigned to can request delegation');
  }

  await validatePlan({ requester: actor, parentTask: task, items });

  if (await DelegationRequest.exists({ companyId: actor.companyId, parentTaskId: task._id, status: 'pending' })) {
    throw ApiError.conflict('A delegation request is already waiting for approval on this task');
  }

  const approver = await getApprover(task);

  const selfApproved = same(approver._id, actor._id);

  let request;
  try {
    request = await DelegationRequest.create({
      companyId: actor.companyId,
      parentTaskId: task._id,
      requestedBy: actor._id,
      approverId: approver._id,
      items,
      note: note || '',
      ...(selfApproved && {
        status: 'approved',
        decidedBy: actor._id,
        decidedAt: new Date(),
        decisionNote: 'Approved automatically: you created this task',
      }),
    });
  } catch (err) {
    if (err.code === 11000) {
      throw ApiError.conflict('A delegation request is already waiting for approval on this task');
    }
    throw err;
  }

  let subtasks = [];
  if (selfApproved) {
    try {
      subtasks = await createSubtasks({ requester: actor, parentTask: task, items: request.items });
    } catch (err) {
      await DelegationRequest.deleteOne({ _id: request._id });
      throw err;
    }
  } else {
    await logActivity({
      companyId: actor.companyId,
      taskId: task._id,
      actorId: actor._id,
      action: 'delegation_requested',
      to: `${items.length} subtask(s)`,
    });
    await notify({
      companyId: actor.companyId,
      recipientId: approver._id,
      actorId: actor._id,
      type: 'delegation_requested',
      message: `${actor.name} wants to split "${task.title}" into ${items.length} subtask(s)`,
      taskId: task._id,
    });
  }

  res.status(201).json({ success: true, request, subtasks });
});

const listRequests = asyncHandler(async (req, res) => {
  const actor = req.user;
  const { view, status } = req.query;

  let filter;
  if (view === 'waiting') {
    filter = waitingFilter(actor);
  } else {
    filter = { companyId: actor.companyId, requestedBy: actor._id };
    if (status) filter.status = status;
  }

  const requests = await populateRequest(
    DelegationRequest.find(filter).sort({ createdAt: -1 }).limit(100)
  );
  res.json({ success: true, requests });
});

const getRequest = asyncHandler(async (req, res) => {
  const found = await loadInvolvedRequest(req.user, req.params.id);
  const request = await populateRequest(DelegationRequest.findById(found._id));
  res.json({ success: true, request });
});

const approveRequest = asyncHandler(async (req, res) => {
  const actor = req.user;
  const request = await loadInvolvedRequest(actor, req.params.id);

  if (!(isAdmin(actor) || same(request.approverId, actor._id))) {
    throw ApiError.forbidden('Only the approver can decide this request');
  }
  if (request.status !== 'pending') throw ApiError.conflict(`This request is already ${request.status}`);

  const parent = await loadParent(actor, request);
  const requester = await User.findOne({ _id: request.requestedBy, companyId: actor.companyId });
  if (!requester) throw ApiError.badRequest('The person who made this request no longer exists');

  const claimed = await DelegationRequest.findOneAndUpdate(
    { _id: request._id, companyId: actor.companyId, status: 'pending' },
    { status: 'approved', decidedBy: actor._id, decidedAt: new Date(), decisionNote: req.body.note || '' },
    { new: true }
  );
  if (!claimed) throw ApiError.conflict('This request has already been decided');

  let subtasks;
  try {

    subtasks = await createSubtasks({ requester, parentTask: parent, items: claimed.items });
  } catch (err) {
    await DelegationRequest.updateOne(
      { _id: request._id },
      { status: 'pending', decidedBy: null, decidedAt: null, decisionNote: '' }
    );
    throw err;
  }

  await logActivity({
    companyId: actor.companyId,
    taskId: parent._id,
    actorId: actor._id,
    action: 'delegation_approved',
    to: `${subtasks.length} subtask(s)`,
  });
  await notify({
    companyId: actor.companyId,
    recipientId: requester._id,
    actorId: actor._id,
    type: 'delegation_approved',
    message: `${actor.name} approved your plan for "${parent.title}"`,
    taskId: parent._id,
  });

  res.json({ success: true, request: claimed, subtasks });
});

const rejectRequest = asyncHandler(async (req, res) => {
  const actor = req.user;
  const request = await loadInvolvedRequest(actor, req.params.id);

  if (!(isAdmin(actor) || same(request.approverId, actor._id))) {
    throw ApiError.forbidden('Only the approver can decide this request');
  }

  const rejected = await DelegationRequest.findOneAndUpdate(
    { _id: request._id, companyId: actor.companyId, status: 'pending' },
    { status: 'rejected', decidedBy: actor._id, decidedAt: new Date(), decisionNote: req.body.note },
    { new: true }
  );
  if (!rejected) throw ApiError.conflict(`This request is already ${request.status}`);

  const parent = await Task.findOne({ _id: request.parentTaskId, companyId: actor.companyId });
  await logActivity({
    companyId: actor.companyId,
    taskId: request.parentTaskId,
    actorId: actor._id,
    action: 'delegation_rejected',
    to: req.body.note,
  });
  await notify({
    companyId: actor.companyId,
    recipientId: request.requestedBy,
    actorId: actor._id,
    type: 'delegation_rejected',
    message: `${actor.name} rejected your plan${parent ? ` for "${parent.title}"` : ''}: ${req.body.note}`.slice(0, 300),
    taskId: request.parentTaskId,
  });

  res.json({ success: true, request: rejected });
});

const cancelRequest = asyncHandler(async (req, res) => {
  const cancelled = await DelegationRequest.findOneAndUpdate(
    { _id: req.params.id, companyId: req.user.companyId, requestedBy: req.user._id, status: 'pending' },
    { status: 'cancelled', decidedAt: new Date() },
    { new: true }
  );
  if (!cancelled) throw ApiError.notFound('Pending request not found');
  res.json({ success: true, request: cancelled });
});

module.exports = { createRequest, listRequests, getRequest, approveRequest, rejectRequest, cancelRequest };
