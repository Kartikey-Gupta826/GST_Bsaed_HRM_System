const Company = require('../models/Company');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { publicCompany } = require('../utils/serializers');

const getCompany = asyncHandler(async (req, res) => {
  const company = await Company.findById(req.user.companyId);
  if (!company) throw ApiError.notFound('Company not found');
  res.json({ success: true, company: publicCompany(company) });
});

const updateCompany = asyncHandler(async (req, res) => {
  const company = await Company.findById(req.user.companyId);
  if (!company) throw ApiError.notFound('Company not found');

  if (req.body.name !== undefined) company.name = req.body.name;
  if (req.body.departments !== undefined) {
    company.departments = [...new Set(req.body.departments)];
  }
  await company.save();
  res.json({ success: true, company: publicCompany(company) });
});

module.exports = { getCompany, updateCompany };
