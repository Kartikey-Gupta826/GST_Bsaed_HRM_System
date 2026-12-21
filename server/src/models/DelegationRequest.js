const mongoose = require('mongoose');
const { TASK_PRIORITY, DELEGATION_STATUS } = require('./constants');

const itemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 5000, default: '' },
    assigneeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    dueDate: { type: Date, required: true },
    priority: { type: String, enum: TASK_PRIORITY, default: 'medium' },
  },
  { _id: false }
);

const delegationRequestSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    parentTaskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true },

    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    approverId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    items: {
      type: [itemSchema],
      validate: [(v) => v.length >= 1 && v.length <= 20, 'A request needs 1 to 20 subtasks'],
    },
    note: { type: String, trim: true, maxlength: 1000, default: '' },

    status: { type: String, enum: DELEGATION_STATUS, default: 'pending' },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    decidedAt: { type: Date, default: null },
    decisionNote: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { timestamps: true }
);

delegationRequestSchema.index(
  { parentTaskId: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } }
);
delegationRequestSchema.index({ companyId: 1, approverId: 1, status: 1 });
delegationRequestSchema.index({ companyId: 1, requestedBy: 1, createdAt: -1 });

module.exports = mongoose.model('DelegationRequest', delegationRequestSchema);
