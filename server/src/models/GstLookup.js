const mongoose = require('mongoose');
const { GST_LOOKUP_STATUS } = require('./constants');

const gstLookupSchema = new mongoose.Schema(
  {
    gstin: { type: String, required: true, uppercase: true, trim: true },
    tokenHash: { type: String, required: true, select: false },

    details: {
      legalName: String,
      tradeName: String,
      registrationDate: String,
      constitutionOfBusiness: String,
      gstStatus: String,
      principalPlaceOfBusiness: String,
    },
    fieldsReturned: [String],

    source: { type: String, default: 'GST Portal (live lookup)' },
    fetchedAt: { type: Date, default: null },

    evidence: {
      pageUrl: String,
      rawTextSha256: String,
      capturedAt: Date,
    },

    status: { type: String, enum: GST_LOOKUP_STATUS, default: 'awaiting_captcha' },
    error: { code: String, message: String },

    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null },

    expiresAt: { type: Date, default: () => new Date(Date.now() + 30 * 60 * 1000) },
  },
  { timestamps: true }
);

gstLookupSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
gstLookupSchema.index({ gstin: 1, status: 1 });

module.exports = mongoose.model('GstLookup', gstLookupSchema);
