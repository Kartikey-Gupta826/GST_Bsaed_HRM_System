const publicUser = (user) => ({
  id: user._id,
  companyId: user.companyId,
  name: user.name,
  email: user.email,
  role: user.role,
  department: user.department,
  managerId: user.managerId,
  isActive: user.isActive,
  createdAt: user.createdAt,
});

const publicCompany = (company) => ({
  id: company._id,
  name: company.name,
  gstin: company.gstin,
  departments: company.departments,
  gstDetails: company.gstDetails,
  verification: company.verification,
  createdAt: company.createdAt,
});

module.exports = { publicUser, publicCompany };
