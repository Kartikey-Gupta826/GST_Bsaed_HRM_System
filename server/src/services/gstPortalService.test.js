process.env.MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_test_secret';
const assert = require('assert');
const { parseTaxpayerText } = require('./gstPortalService');

const a = parseTaxpayerText(`
Search Taxpayer
GSTIN/UIN
27AAAAA0000A1Z5
Legal Name of the Business
EXAMPLE TRADERS PRIVATE LIMITED
Trade Name
EXAMPLE TRADERS
Effective Date of registration
01/07/2017
Constitution of Business
Private Limited Company
GSTIN / UIN Status
Active
Taxpayer Type
Regular
Principal Place of Business
12, Sample Road, Pune, Maharashtra, 411001
`);
assert.strictEqual(a.legalName, 'EXAMPLE TRADERS PRIVATE LIMITED');
assert.strictEqual(a.tradeName, 'EXAMPLE TRADERS');
assert.strictEqual(a.registrationDate, '01/07/2017');
assert.strictEqual(a.constitutionOfBusiness, 'Private Limited Company');
assert.strictEqual(a.gstStatus, 'Active');
assert.strictEqual(a.principalPlaceOfBusiness, '12, Sample Road, Pune, Maharashtra, 411001');

const b = parseTaxpayerText(`Legal Name of the Business : ABC CO
Trade Name
Constitution of Business : Proprietorship`);
assert.strictEqual(b.legalName, 'ABC CO');
assert.strictEqual(b.tradeName, undefined);
assert.strictEqual(b.constitutionOfBusiness, 'Proprietorship');

assert.deepStrictEqual(parseTaxpayerText(''), {});
console.log('gst parser tests passed');
