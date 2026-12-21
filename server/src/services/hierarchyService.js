const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { ROLE_RANK } = require('../models/constants');

const buildAncestors = (manager) => [manager._id, ...manager.ancestors];

const assertValidReporting = (manager, role) => {
  if (ROLE_RANK[manager.role] <= ROLE_RANK[role]) {
    throw ApiError.badRequest(`A ${role} cannot report to a ${manager.role}`);
  }
};

const reparentUser = async (user, newManager) => {
  const newAncestors = buildAncestors(newManager);
  const descendants = await User.find({
    companyId: user.companyId,
    ancestors: user._id,
  }).select('ancestors');

  const ops = descendants.map((d) => {
    const idx = d.ancestors.findIndex((a) => String(a) === String(user._id));
    return {
      updateOne: {
        filter: { _id: d._id },
        update: { $set: { ancestors: [...d.ancestors.slice(0, idx + 1), ...newAncestors] } },
      },
    };
  });
  if (ops.length) await User.bulkWrite(ops);

  user.managerId = newManager._id;
  user.ancestors = newAncestors;
};

module.exports = { buildAncestors, assertValidReporting, reparentUser };
