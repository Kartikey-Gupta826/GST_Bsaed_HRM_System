const Task = require('../models/Task');
const DelegationRequest = require('../models/DelegationRequest');
const asyncHandler = require('../utils/asyncHandler');
const { TASK_STATUS, TASK_PRIORITY } = require('../models/constants');
const { getVisibleTaskFilter } = require('../services/scopeService');
const { withOverdue } = require('../services/taskService');
const { waitingFilter } = require('../services/delegationService');

const countBy = async (filter, field, keys) => {
  const rows = await Task.aggregate([
    { $match: filter },
    { $group: { _id: `$${field}`, count: { $sum: 1 } } },
  ]);
  const result = Object.fromEntries(keys.map((k) => [k, 0]));
  rows.forEach((r) => { if (r._id in result) result[r._id] = r.count; });
  return result;
};

const getDashboard = asyncHandler(async (req, res) => {
  const actor = req.user;
  const now = new Date();
  const soon = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
  const open = { status: { $ne: 'completed' } };

  const mine = { companyId: actor.companyId, assigneeId: actor._id };
  const [myStatus, createdByMe, myOverdue, dueSoon] = await Promise.all([
    countBy(mine, 'status', TASK_STATUS),
    Task.countDocuments({ companyId: actor.companyId, creatorId: actor._id }),
    Task.countDocuments({ ...mine, ...open, dueDate: { $lt: now } }),
    Task.find({ ...mine, ...open, dueDate: { $gte: now, $lte: soon } })
      .sort({ dueDate: 1 })
      .limit(5)
      .populate('creatorId', 'name role')
      .lean(),
  ]);

  const response = {
    success: true,
    mine: {
      assigned: Object.values(myStatus).reduce((a, b) => a + b, 0),
      createdByMe,
      overdue: myOverdue,
      todo: myStatus.todo,
      inProgress: myStatus.in_progress,
      inReview: myStatus.in_review,
      completed: myStatus.completed,
    },
    dueSoon: dueSoon.map(withOverdue),
  };

  if (actor.role !== 'employee') {
    const visible = await getVisibleTaskFilter(actor);

    const [byStatus, byPriority, overdueCount, overdueList, byDepartment, workload] = await Promise.all([
      countBy(visible, 'status', TASK_STATUS),
      countBy(visible, 'priority', TASK_PRIORITY),
      Task.countDocuments({ ...visible, ...open, dueDate: { $lt: now } }),
      Task.find({ ...visible, ...open, dueDate: { $lt: now } })
        .sort({ dueDate: 1 })
        .limit(5)
        .populate('assigneeId', 'name role')
        .lean(),
      Task.aggregate([
        { $match: visible },
        { $group: { _id: { $ifNull: ['$department', 'Unassigned'] }, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
        { $project: { _id: 0, department: '$_id', count: 1 } },
      ]),
      Task.aggregate([
        { $match: visible },
        {
          $group: {
            _id: '$assigneeId',
            total: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
            overdue: {
              $sum: {
                $cond: [{ $and: [{ $ne: ['$status', 'completed'] }, { $lt: ['$dueDate', now] }] }, 1, 0],
              },
            },
          },
        },
        { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
        { $unwind: '$user' },
        {
          $project: {
            _id: 0,
            userId: '$_id',
            name: '$user.name',
            role: '$user.role',
            total: 1,
            completed: 1,
            overdue: 1,
          },
        },
        { $sort: { overdue: -1, total: -1 } },
        { $limit: 20 },
      ]),
    ]);

    response.pendingApprovals = await DelegationRequest.countDocuments(waitingFilter(actor));

    response.team = {
      total: Object.values(byStatus).reduce((a, b) => a + b, 0),
      byStatus,
      byPriority,
      overdue: overdueCount,
      overdueTasks: overdueList.map(withOverdue),
      byDepartment,
      workload,
    };
  }

  res.json(response);
});

module.exports = { getDashboard };
