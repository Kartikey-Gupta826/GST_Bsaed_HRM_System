const bcrypt = require('bcryptjs');
const Invite = require('../models/Invite');
const User = require('../models/User');
const Company = require('../models/Company');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { generateRandomToken, hashToken, signAuthToken } = require('../utils/token');
const { publicUser } = require('../utils/serializers');
const { clientUrl } = require('../config/env');
const { ROLE_RANK } = require('../models/constants');
const { isInScope, isSelf } = require('../services/scopeService');
const { buildAncestors, assertValidReporting } = require('../services/hierarchyService');

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const createInvite = asyncHandler(async (req, res) => {
  const actor = req.user;
  const { email, role, department } = req.body;

  if (ROLE_RANK[role] >= ROLE_RANK[actor.role]) {
    throw ApiError.forbidden(`You cannot invite a ${role}`);
  }

  const managerId = req.body.managerId || actor._id;
  const manager = await User.findOne({ _id: managerId, companyId: actor.companyId, isActive: true });
  if (!manager) throw ApiError.notFound('Reporting manager not found');
  if (actor.role !== 'admin' && !isSelf(actor, manager) && !isInScope(actor, manager)) {
    throw ApiError.forbidden('The reporting manager must be you or someone in your team');
  }
  assertValidReporting(manager, role);

  if (await User.exists({ email })) {
    throw ApiError.conflict('A user with this email already exists');
  }
  const pending = await Invite.exists({
    companyId: actor.companyId,
    email,
    status: 'pending',
    expiresAt: { $gt: new Date() },
  });
  if (pending) throw ApiError.conflict('A pending invite already exists for this email. Revoke it first.');

  const rawToken = generateRandomToken();
  const invite = await Invite.create({
    companyId: actor.companyId,
    email,
    role,
    managerId: manager._id,
    department: department || null,
    tokenHash: hashToken(rawToken),
    invitedBy: actor._id,
    expiresAt: new Date(Date.now() + INVITE_TTL_MS),
  });

  res.status(201).json({
    success: true,
    invite: {
      id: invite._id,
      email: invite.email,
      role: invite.role,
      managerId: invite.managerId,
      department: invite.department,
      expiresAt: invite.expiresAt,
    },
    inviteLink: `${clientUrl}/accept-invite?token=${rawToken}`,
  });
});

const listInvites = asyncHandler(async (req, res) => {
  const filter = { companyId: req.user.companyId };
  if (req.user.role !== 'admin') filter.invitedBy = req.user._id;

  const invites = await Invite.find(filter)
    .sort({ createdAt: -1 })
    .limit(100)
    .populate('managerId', 'name role')
    .lean();

  const now = new Date();
  res.json({
    success: true,
    invites: invites.map((i) => ({
      ...i,
      tokenHash: undefined,
      status: i.status === 'pending' && i.expiresAt < now ? 'expired' : i.status,
    })),
  });
});

const revokeInvite = asyncHandler(async (req, res) => {
  const filter = { _id: req.params.id, companyId: req.user.companyId, status: 'pending' };
  if (req.user.role !== 'admin') filter.invitedBy = req.user._id;

  const invite = await Invite.findOneAndUpdate(filter, { status: 'revoked' }, { new: true });
  if (!invite) throw ApiError.notFound('Pending invite not found');
  res.json({ success: true, message: 'Invite revoked' });
});

const verifyInvite = asyncHandler(async (req, res) => {
  const invite = await Invite.findOne({
    tokenHash: hashToken(req.params.token),
    status: 'pending',
    expiresAt: { $gt: new Date() },
  });
  if (!invite) throw ApiError.badRequest('This invite is invalid or has expired');

  const company = await Company.findById(invite.companyId).select('name');
  res.json({
    success: true,
    invite: {
      email: invite.email,
      role: invite.role,
      department: invite.department,
      companyName: company ? company.name : null,
    },
  });
});

const acceptInvite = asyncHandler(async (req, res) => {
  const { token, name, password } = req.body;

  const invite = await Invite.findOneAndUpdate(
    { tokenHash: hashToken(token), status: 'pending', expiresAt: { $gt: new Date() } },
    { status: 'accepted' },
    { new: true }
  );
  if (!invite) throw ApiError.badRequest('This invite is invalid or has expired');

  try {
    if (await User.exists({ email: invite.email })) {
      throw ApiError.conflict('An account with this email already exists');
    }
    const manager = await User.findOne({
      _id: invite.managerId,
      companyId: invite.companyId,
      isActive: true,
    });
    if (!manager) {
      throw ApiError.badRequest('The reporting manager is no longer active. Ask for a new invite.');
    }

    const user = await User.create({
      companyId: invite.companyId,
      email: invite.email,
      role: invite.role,
      managerId: manager._id,
      ancestors: buildAncestors(manager),
      department: invite.department,
      name,
      passwordHash: await bcrypt.hash(password, 12),
    });

    res.status(201).json({ success: true, token: signAuthToken(user), user: publicUser(user) });
  } catch (err) {
    await Invite.updateOne({ _id: invite._id }, { status: 'pending' });
    throw err;
  }
});

module.exports = { createInvite, listInvites, revokeInvite, verifyInvite, acceptInvite };
