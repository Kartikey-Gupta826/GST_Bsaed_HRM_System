const mongoose = require('mongoose');
const { TASK_STATUS, TASK_PRIORITY } = require('./constants');

const taskSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },

    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 5000, default: '' },

    creatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    assigneeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    status: { type: String, enum: TASK_STATUS, default: 'todo' },
    priority: { type: String, enum: TASK_PRIORITY, default: 'medium' },
    dueDate: { type: Date, required: true },
    department: { type: String, trim: true, default: null },

    parentTaskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null },

    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

taskSchema.index({ companyId: 1, assigneeId: 1, status: 1 });
taskSchema.index({ companyId: 1, creatorId: 1 });
taskSchema.index({ companyId: 1, dueDate: 1, status: 1 });
taskSchema.index({ companyId: 1, department: 1 });
taskSchema.index({ companyId: 1, parentTaskId: 1 });

taskSchema.pre('save', function (next) {
  if (this.isModified('status')) {
    this.completedAt = this.status === 'completed' ? new Date() : null;
  }
  next();
});

module.exports = mongoose.model('Task', taskSchema);
