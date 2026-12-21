require('dotenv').config();

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const Company = require('../src/models/Company');
const User = require('../src/models/User');
const { mongoUri } = require('../src/config/env');

async function createDemoAccounts() {
  await mongoose.connect(mongoUri);

  let company = await Company.findOne({ gstin: '27ABCDE1234F1Z5' });
  if (!company) {
    company = await Company.create({
      name: 'Demo Company',
      gstin: '27ABCDE1234F1Z5',
      departments: ['General', 'Finance'],
    });
  }

  const passwordHash = await bcrypt.hash('Password123', 12);

  const admin = await User.findOneAndUpdate(
    { companyId: company._id, email: 'admin@demo.test' },
    {
      $set: {
        companyId: company._id,
        name: 'Demo Admin',
        email: 'admin@demo.test',
        passwordHash,
        role: 'admin',
        department: 'General',
        managerId: null,
        ancestors: [],
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );

  const manager = await User.findOneAndUpdate(
    { companyId: company._id, email: 'manager@demo.test' },
    {
      $set: {
        companyId: company._id,
        name: 'Demo Manager',
        email: 'manager@demo.test',
        passwordHash,
        role: 'manager',
        department: 'General',
        managerId: admin._id,
        ancestors: [admin._id],
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );

  const lead = await User.findOneAndUpdate(
    { companyId: company._id, email: 'lead@demo.test' },
    {
      $set: {
        companyId: company._id,
        name: 'Demo Team Lead',
        email: 'lead@demo.test',
        passwordHash,
        role: 'team_lead',
        department: 'Finance',
        managerId: manager._id,
        ancestors: [manager._id, admin._id],
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );

  await User.findOneAndUpdate(
    { companyId: company._id, email: 'employee@demo.test' },
    {
      $set: {
        companyId: company._id,
        name: 'Demo Employee',
        email: 'employee@demo.test',
        passwordHash,
        role: 'employee',
        department: 'Finance',
        managerId: lead._id,
        ancestors: [lead._id, manager._id, admin._id],
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );

  company.createdBy = admin._id;
  await company.save();

  console.log('Demo accounts created.');
  console.log('Password for all accounts: Password123');
  console.log('admin@demo.test');
  console.log('manager@demo.test');
  console.log('lead@demo.test');
  console.log('employee@demo.test');

  await mongoose.disconnect();
}

createDemoAccounts().catch(async (error) => {
  console.error('Could not create demo accounts:', error.message);
  await mongoose.disconnect();
  process.exit(1);
});
