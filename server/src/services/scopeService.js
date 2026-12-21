const User = require('../models/User');

const isAdmin = (user) => user.role === 'admin';
const sameCompany = (a, b) => String(a.companyId) === String(b.companyId);
const isSelf = (a, b) => String(a._id) === String(b._id);

const isInScope = (actor, target) => {
  if (!sameCompany(actor, target) || isSelf(actor, target)) return false;
  if (isAdmin(actor)) return true;
  return target.ancestors.some((id) => String(id) === String(actor._id));
};

const canAssignTo = (actor, assignee) => {
  if (!assignee.isActive || !sameCompany(actor, assignee)) return false;
  switch (actor.role) {
    case 'admin':
      return true;
    case 'manager':
      return isSelf(actor, assignee) || isInScope(actor, assignee);
    case 'team_lead':
      return isSelf(actor, assignee) || String(assignee.managerId) === String(actor._id);
    default:
      return false;
  }
};

const getDownstreamIds = (actor) =>
  User.distinct('_id', { companyId: actor.companyId, ancestors: actor._id });

const getVisibleTaskFilter = async (actor) => {
  if (isAdmin(actor)) return { companyId: actor.companyId };
  const downstream = await getDownstreamIds(actor);
  return {
    companyId: actor.companyId,
    $or: [
      { creatorId: actor._id },
      { assigneeId: actor._id },
      { assigneeId: { $in: downstream } },
    ],
  };
};

module.exports = {
  isAdmin,
  sameCompany,
  isSelf,
  isInScope,
  canAssignTo,
  getDownstreamIds,
  getVisibleTaskFilter,
};
