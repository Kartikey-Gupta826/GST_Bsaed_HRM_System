const TaskActivity = require('../models/TaskActivity');

const logActivity = async ({ companyId, taskId, actorId, action, field = null, from = null, to = null }) => {
  try {
    await TaskActivity.create({ companyId, taskId, actorId, action, field, from, to });
  } catch (err) {
    console.error('Activity log failed:', err.message);
  }
};

module.exports = { logActivity };
