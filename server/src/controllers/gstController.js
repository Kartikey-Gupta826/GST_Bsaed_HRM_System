const crypto = require('crypto');
const GstLookup = require('../models/GstLookup');
const Company = require('../models/Company');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { generateRandomToken, hashToken } = require('../utils/token');
const { gstCaptureEnabled } = require('../config/env');
const gstPortal = require('../services/gstPortalService');

const publicLookup = (l) => ({
  id: l._id,
  gstin: l.gstin,
  status: l.status,
  details: l.status === 'pending' || l.status === 'confirmed' ? l.details : undefined,
  fieldsReturned: l.fieldsReturned,
  source: l.source,
  fetchedAt: l.fetchedAt,
  error: l.status === 'failed' ? l.error : undefined,
});

const loadOwnedLookup = async (req) => {
  const token = req.get('x-lookup-token') || '';
  const lookup = await GstLookup.findById(req.params.id).select('+tokenHash');
  const ok =
    lookup &&
    token.length > 0 &&
    (() => {
      const a = Buffer.from(hashToken(token));
      const b = Buffer.from(lookup.tokenHash);
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    })();
  if (!ok) throw ApiError.notFound('Lookup not found');
  return lookup;
};

const HTTP_FOR = {
  CAPTCHA_INVALID: 400, NOT_FOUND: 404, SESSION_EXPIRED: 410, BUSY: 409,
  TIMEOUT: 504, PORTAL_UNAVAILABLE: 502, PORTAL_CHANGED: 502, CAPTCHA_NOT_SHOWN: 502,
};
const toApiError = (err) => {
  if (!(err instanceof gstPortal.LookupError)) return err;
  if (err.detail) console.error(`[gst] ${err.code}:`, err.detail);
  const e = new ApiError(HTTP_FOR[err.code] || 502, err.message);
  e.code = err.code;
  return e;
};
const failLookup = (id, err) =>
  GstLookup.updateOne(
    { _id: id, status: 'awaiting_captcha' },
    { status: 'failed', error: { code: err.code, message: err.message } }
  ).catch(() => {});

const startLookup = asyncHandler(async (req, res) => {
  if (!gstCaptureEnabled) {
    throw new ApiError(503, 'GST portal lookup is switched off (GST_CAPTURE_ENABLED=false).');
  }
  const { gstin } = req.body;

  if (await Company.exists({ gstin })) {
    throw ApiError.conflict('A company is already registered with this GSTIN');
  }
  if (gstPortal.activeSessionCount() >= gstPortal.gstMaxSessions) {
    throw new ApiError(429, 'Another GST lookup is in progress. Please try again in a moment.');
  }

  const token = generateRandomToken();
  const lookup = await GstLookup.create({ gstin, tokenHash: hashToken(token) });
  try {
    const captchaImage = await gstPortal.openSession(lookup._id, gstin);
    res.status(201).json({
      success: true,
      lookupToken: token,
      lookup: publicLookup(lookup),
      captchaImage,
      attemptsLeft: gstPortal.gstMaxCaptchaAttempts,
    });
  } catch (err) {
    await failLookup(lookup._id, err);
    throw toApiError(err);
  }
});

const submitCaptcha = asyncHandler(async (req, res) => {
  const lookup = await loadOwnedLookup(req);
  if (lookup.status !== 'awaiting_captcha') throw ApiError.conflict(`This lookup is already ${lookup.status}`);

  let outcome;
  try {
    outcome = await gstPortal.submitCaptcha(lookup._id, req.body.captcha);
  } catch (err) {
    if (err.code !== 'BUSY') await failLookup(lookup._id, err);
    throw toApiError(err);
  }

  if (outcome.outcome === 'retry') {
    return res.json({
      success: true,
      retry: true,
      message: 'That CAPTCHA was not correct. Please try the new image.',
      captchaImage: outcome.captchaImage,
      attemptsLeft: outcome.attemptsLeft,
      lookup: publicLookup(lookup),
    });
  }

  const saved = await GstLookup.findOneAndUpdate(
    { _id: lookup._id, status: 'awaiting_captcha' },
    {
      status: 'pending',
      details: outcome.details,
      fieldsReturned: Object.keys(outcome.details),
      evidence: outcome.evidence,
      fetchedAt: new Date(),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    },
    { new: true }
  );
  if (!saved) throw ApiError.conflict('This lookup was cancelled');
  res.json({ success: true, lookup: publicLookup(saved) });
});

const getLookup = asyncHandler(async (req, res) => {
  const lookup = await loadOwnedLookup(req);
  res.json({ success: true, lookup: publicLookup(lookup) });
});

const cancelLookup = asyncHandler(async (req, res) => {
  const lookup = await loadOwnedLookup(req);
  if (lookup.status === 'confirmed') throw ApiError.conflict('This lookup has already been used');

  await gstPortal.cancelLookup(lookup._id);
  lookup.status = 'cancelled';
  lookup.expiresAt = new Date(Date.now() + 5 * 60 * 1000);
  await lookup.save();
  res.json({ success: true, lookup: publicLookup(lookup) });
});

module.exports = { startLookup, submitCaptcha, getLookup, cancelLookup };
