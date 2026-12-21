const mongoose = require('mongoose');
const { ROLES, INVITE_STATUS } = require('./constants');

const inviteSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, enum: ROLES.filter((r) => r !== 'admin'), required: true },
    managerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    department: { type: String, trim: true, default: null },

    tokenHash: { type: String, required: true },
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: INVITE_STATUS, default: 'pending' },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

inviteSchema.index({ tokenHash: 1 }, { unique: true });
inviteSchema.index({ companyId: 1, email: 1, status: 1 });

module.exports = mongoose.model('Invite', inviteSchema);
