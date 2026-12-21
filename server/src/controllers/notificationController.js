const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const mine = (user) => ({ companyId: user.companyId, recipientId: user._id });

const listNotifications = asyncHandler(async (req, res) => {
  const [notifications, unreadCount] = await Promise.all([
    Notification.find(mine(req.user)).sort({ createdAt: -1 }).limit(50),
    Notification.countDocuments({ ...mine(req.user), read: false }),
  ]);
  res.json({ success: true, unreadCount, notifications });
});

const markRead = asyncHandler(async (req, res) => {
  const n = await Notification.findOneAndUpdate(
    { _id: req.params.id, ...mine(req.user) },
    { read: true },
    { new: true }
  );
  if (!n) throw ApiError.notFound('Notification not found');
  res.json({ success: true, notification: n });
});

const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ ...mine(req.user), read: false }, { read: true });
  res.json({ success: true });
});

module.exports = { listNotifications, markRead, markAllRead };
