const mongoose = require('mongoose');
const { ROLES } = require('./constants');

const userSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },

    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },

    role: { type: String, enum: ROLES, required: true, default: 'employee' },
    department: { type: String, trim: true, default: null },

    managerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },

    ancestors: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

    isActive: { type: Boolean, default: true },

    resetTokenHash: { type: String, select: false, default: null },
    resetTokenExpires: { type: Date, select: false, default: null },

    tokenVersion: { type: Number, default: 0, select: false },

    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true }
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ companyId: 1, role: 1 });
userSchema.index({ companyId: 1, managerId: 1 });
userSchema.index({ ancestors: 1 });

module.exports = mongoose.model('User', userSchema);
