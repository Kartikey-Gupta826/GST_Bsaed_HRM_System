const mongoose = require('mongoose');

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

const companySchema = new mongoose.Schema(
  {

    name: { type: String, required: true, trim: true, maxlength: 150 },

    gstin: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      match: [GSTIN_REGEX, 'Invalid GSTIN format'],
    },

    gstDetails: {
      legalName: String,
      tradeName: String,
      registrationDate: String,
      constitutionOfBusiness: String,
      gstStatus: String,
      principalPlaceOfBusiness: String,
      fieldsReturned: [String],
    },

    verification: {
      isVerified: { type: Boolean, default: false },
      source: { type: String, default: null },
      verifiedAt: { type: Date, default: null },
      lookupId: { type: mongoose.Schema.Types.ObjectId, ref: 'GstLookup', default: null },
    },

    departments: [{ type: String, trim: true }],

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

companySchema.index({ gstin: 1 }, { unique: true });

module.exports = mongoose.model('Company', companySchema);
module.exports.GSTIN_REGEX = GSTIN_REGEX;
