const bcrypt = require('bcryptjs');
const Company = require('../models/Company');
const User = require('../models/User');
const GstLookup = require('../models/GstLookup');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signAuthToken, generateRandomToken, hashToken } = require('../utils/token');
const { publicUser, publicCompany } = require('../utils/serializers');
const { clientUrl, showDevLinks, gstVerificationRequired } = require('../config/env');

const SALT_ROUNDS = 12;

const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', SALT_ROUNDS);

const signup = asyncHandler(async (req, res) => {
  const { companyName, gstin, name, email, password, lookupId, lookupToken } = req.body;

  if (await Company.exists({ gstin })) {
    throw ApiError.conflict('A company is already registered with this GSTIN');
  }
  if (await User.exists({ email })) {
    throw ApiError.conflict('An account with this email already exists');
  }

  let lookup = null;
  if (lookupId && lookupToken) {
    lookup = await GstLookup.findOneAndUpdate(
      {
        _id: lookupId,
        gstin,
        status: 'pending',
        tokenHash: hashToken(lookupToken),
        expiresAt: { $gt: new Date() },
      },
      { status: 'confirmed', expiresAt: null },
      { new: true }
    );
  }
  if (!lookup && gstVerificationRequired) {
    throw ApiError.badRequest('GST verification is missing or has expired. Please verify the GSTIN again.');
  }
  const releaseLookup = () =>
    lookup
      ? GstLookup.updateOne(
          { _id: lookup._id },
          { status: 'pending', companyId: null, expiresAt: new Date(Date.now() + 10 * 60 * 1000) }
        ).catch(() => {})
      : Promise.resolve();

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  let company;
  let admin;
  try {

    company = await Company.create({
      name: companyName,
      gstin,
      ...(lookup && {

        gstDetails: { ...lookup.details.toObject(), fieldsReturned: lookup.fieldsReturned },
        verification: {
          isVerified: true,
          source: lookup.source,
          verifiedAt: lookup.fetchedAt,
          lookupId: lookup._id,
        },
      }),
    });
    admin = await User.create({
      companyId: company._id,
      name,
      email,
      passwordHash,
      role: 'admin',
    });
    company.createdBy = admin._id;
    await company.save();
    if (lookup) await GstLookup.updateOne({ _id: lookup._id }, { companyId: company._id });
  } catch (err) {
    if (company) await Company.deleteOne({ _id: company._id });
    if (admin) await User.deleteOne({ _id: admin._id });
    await releaseLookup();
    throw err;
  }

  res.status(201).json({
    success: true,
    token: signAuthToken(admin),
    user: publicUser(admin),
    company: publicCompany(company),
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash +tokenVersion');
  const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !ok) throw ApiError.unauthorized('Invalid email or password');
  if (!user.isActive) throw ApiError.forbidden('Your account has been deactivated. Contact your admin.');

  user.lastLoginAt = new Date();
  await user.save();

  res.json({ success: true, token: signAuthToken(user), user: publicUser(user) });
});

const me = asyncHandler(async (req, res) => {
  const company = await Company.findById(req.user.companyId);
  res.json({ success: true, user: publicUser(req.user), company: company && publicCompany(company) });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email, isActive: true });
  const response = { success: true, message: 'If this email is registered, a reset link has been created.' };

  if (user) {
    const rawToken = generateRandomToken();
    user.resetTokenHash = hashToken(rawToken);
    user.resetTokenExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    if (showDevLinks) response.resetLink = `${clientUrl}/reset-password?token=${rawToken}`;
  }
  res.json(response);
});

const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  const user = await User.findOne({
    resetTokenHash: hashToken(token),
    resetTokenExpires: { $gt: new Date() },
  }).select('+resetTokenHash +resetTokenExpires +tokenVersion');
  if (!user) throw ApiError.badRequest('Reset link is invalid or has expired');

  user.passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  user.resetTokenHash = null;
  user.resetTokenExpires = null;
  user.tokenVersion += 1;
  await user.save();

  res.json({ success: true, message: 'Password updated. Please log in.' });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash +tokenVersion');

  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw ApiError.badRequest('Current password is incorrect');
  }
  user.passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  user.tokenVersion += 1;
  await user.save();

  res.json({ success: true, message: 'Password changed', token: signAuthToken(user) });
});

module.exports = { signup, login, me, forgotPassword, resetPassword, changePassword };
