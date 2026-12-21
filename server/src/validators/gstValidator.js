const { z } = require('zod');
const { GSTIN_REGEX } = require('../models/Company');

const startLookupSchema = z.object({
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .length(15, 'GSTIN must be exactly 15 characters')
    .regex(GSTIN_REGEX, 'Invalid GSTIN format'),
});

const submitCaptchaSchema = z.object({
  captcha: z
    .string()
    .trim()
    .min(3, 'Enter the characters shown in the image')
    .max(10, 'The CAPTCHA is shorter than that')
    .regex(/^[A-Za-z0-9]+$/, 'The CAPTCHA only has letters and numbers'),
});

module.exports = { startLookupSchema, submitCaptchaSchema };
