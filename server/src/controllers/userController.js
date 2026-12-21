const User = require('../models/User');
const Task = require('../models/Task');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const escapeRegex = require('../utils/escapeRegex');
const { publicUser } = require('../utils/serializers');
const { ROLES, ROLE_RANK } = require('../models/constants');
const { isInScope, isSelf, isAdmin } = require('../services/scopeService');
const { assertValidReporting, reparentUser } = require('../services/hierarchyService');

const listUsers = asyncHandler(async (req, res) => {
  const actor = req.user;
  const { role, isActive, department, search } = req.query;

  const filter = { companyId: actor.companyId };
  if (!isAdmin(actor)) filter.$or = [{ _id: actor._id }, { ancestors: actor._id }];
  if (role) filter.role = role;
  if (isActive !== undefined) filter.isActive = isActive;
  if (department) filter.department = department;
  if (search) filter.name = { $regex: escapeRegex(search), $options: 'i' };

  const users = await User.find(filter).sort({ name: 1 }).populate('managerId', 'name role');
  res.json({ success: true, users });
});

const listAssignable = asyncHandler(async (req, res) => {
  const actor = req.user;
  const base = { companyId: actor.companyId, isActive: true };
  let filter;

  if (actor.role === 'admin') filter = base;
  else if (actor.role === 'manager') filter = { ...base, $or: [{ _id: actor._id }, { ancestors: actor._id }] };
  else filter = { ...base, $or: [{ _id: actor._id }, { managerId: actor._id }] };

  const users = await User.find(filter).sort({ name: 1 }).select('name email role department');
  res.json({ success: true, users });
});

const getUser = asyncHandler(async (req, res) => {
  const target = await User.findOne({ _id: req.params.id, companyId: req.user.companyId })
    .populate('managerId', 'name role');
  if (!target || !(isSelf(req.user, target) || isInScope(req.user, target))) {
    throw ApiError.notFound('User not found');
  }
  res.json({ success: true, user: target });
});

const updateMe = asyncHandler(async (req, res) => {
  req.user.name = req.body.name;
  await req.user.save();
  res.json({ success: true, user: publicUser(req.user) });
});

const updateUser = asyncHandler(async (req, res) => {
  const actor = req.user;
  const target = await User.findOne({ _id: req.params.id, companyId: actor.companyId });
  if (!target) throw ApiError.notFound('User not found');

  const { name, role, managerId, department } = req.body;
  const changesStructure = role !== undefined || managerId !== undefined;

  if (target.role === 'admin' && changesStructure) {
    throw ApiError.badRequest("The company admin's role and manager cannot be changed");
  }

  if (changesStructure) {
    const newRole = role || target.role;
    const newManagerId = managerId || target.managerId;
    const manager = await User.findOne({ _id: newManagerId, companyId: actor.companyId, isActive: true });
    if (!manager) throw ApiError.notFound('Reporting manager not found');

    if (isSelf(target, manager) || manager.ancestors.some((a) => String(a) === String(target._id))) {
      throw ApiError.badRequest('A user cannot report to themselves or to their own team');
    }
    assertValidReporting(manager, newRole);

    if (role && role !== target.role) {
      const rolesNotBelow = ROLES.filter((r) => ROLE_RANK[r] >= ROLE_RANK[newRole]);
      const blocking = await User.exists({
        companyId: actor.companyId,
        managerId: target._id,
        role: { $in: rolesNotBelow },
      });
      if (blocking) {
        throw ApiError.badRequest('Move this user\'s direct reports to another manager before changing their role');
      }
      target.role = newRole;
    }
    if (!target.managerId || String(manager._id) !== String(target.managerId)) {
      await reparentUser(target, manager);
    }
  }

  if (name !== undefined) target.name = name;
  if (department !== undefined) target.department = department;
  await target.save();

  res.json({ success: true, user: publicUser(target) });
});

const deactivateUser = asyncHandler(async (req, res) => {
  const actor = req.user;
  const target = await User.findOne({ _id: req.params.id, companyId: actor.companyId }).select('+tokenVersion');
  if (!target) throw ApiError.notFound('User not found');
  if (isSelf(actor, target) || target.role === 'admin') {
    throw ApiError.badRequest('The company admin cannot be deactivated');
  }
  if (!target.isActive) throw ApiError.badRequest('User is already deactivated');

  if (await User.exists({ companyId: actor.companyId, managerId: target._id, isActive: true })) {
    throw ApiError.badRequest('Move this user\'s active direct reports to another manager first');
  }
  if (await Task.exists({ companyId: actor.companyId, assigneeId: target._id, status: { $ne: 'completed' } })) {
    throw ApiError.badRequest('Reassign this user\'s open tasks first');
  }

  target.isActive = false;
  target.tokenVersion += 1;
  await target.save();
  res.json({ success: true, message: 'User deactivated' });
});

const reactivateUser = asyncHandler(async (req, res) => {
  const actor = req.user;
  const target = await User.findOne({ _id: req.params.id, companyId: actor.companyId });
  if (!target) throw ApiError.notFound('User not found');
  if (target.isActive) throw ApiError.badRequest('User is already active');

  const manager = await User.findOne({ _id: target.managerId, companyId: actor.companyId, isActive: true });
  if (!manager) throw ApiError.badRequest('Assign an active manager to this user before reactivating');

  target.isActive = true;
  await target.save();
  res.json({ success: true, user: publicUser(target) });
});

module.exports = {
  listUsers,
  listAssignable,
  getUser,
  updateMe,
  updateUser,
  deactivateUser,
  reactivateUser,
};
