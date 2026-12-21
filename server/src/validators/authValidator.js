const { z } = require('zod');
const { GSTIN_REGEX } = require('../models/Company');
const { email, name, password, objectId } = require('./common');

const signupSchema = z.object({
  companyName: z.string().trim().min(2, 'Company name is required').max(150),
  gstin: z.string().trim().toUpperCase().regex(GSTIN_REGEX, 'Invalid GSTIN format'),

  lookupId: objectId.optional(),
  lookupToken: z.string().min(20).max(200).optional(),
  name,
  email,
  password,
});

const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(72),
});

const forgotPasswordSchema = z.object({ email });

const resetPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  password,
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: password,
});

module.exports = {
  signupSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
};
