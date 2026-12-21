const Notification = require('../models/Notification');

const notify = async ({ companyId, recipientId, actorId, type, message, taskId = null }) => {
  try {
    if (!recipientId || String(recipientId) === String(actorId)) return;
    await Notification.create({ companyId, recipientId, type, message, taskId });
  } catch (err) {
    console.error('Notification failed:', err.message);
  }
};

module.exports = { notify };
