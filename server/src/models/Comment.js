const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, trim: true, maxlength: 2000 },

    linkUrl: { type: String, trim: true, default: null },
  },
  { timestamps: true }
);

commentSchema.index({ companyId: 1, taskId: 1, createdAt: 1 });

module.exports = mongoose.model('Comment', commentSchema);
