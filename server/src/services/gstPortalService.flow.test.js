process.env.MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_test_secret';
const assert = require('assert');
const pw = require('playwright');
const svc = require('./gstPortalService');

const GSTIN = '27AAAAA0000A1Z5';
const RESULT = `Search Taxpayer\nGSTIN/UIN\n${GSTIN}\nLegal Name of the Business\nEXAMPLE TRADERS PRIVATE LIMITED\nTrade Name\nEXAMPLE TRADERS\nEffective Date of registration\n01/07/2017\nConstitution of Business\nPrivate Limited Company\nGSTIN / UIN Status\nActive\nPrincipal Place of Business\n12 Sample Road, Pune 411001`;

function makeFakeBrowser() {
  const st = { text: 'Search Taxpayer', src: 'captcha-1', value: '', closed: false, n: 1 };
  global.document = {
    get body() { return { innerText: st.text }; },
    querySelector: () => ({ complete: true, naturalWidth: 100, getAttribute: () => st.src }),
  };
  const locator = (sel) => ({
    waitFor: async () => {},
    fill: async (v) => { if (sel === '#fo-captcha') st.value = v; },
    pressSequentially: async () => {},
    press: async () => {},
    getAttribute: async () => st.src,
    screenshot: async () => Buffer.from(`png:${st.src}`),
    click: async () => {
      if (sel !== '#lotsearch') return;
      if (st.value === 'GOOD12') st.text = RESULT;
      else { st.n += 1; st.src = `captcha-${st.n}`; st.text = 'Enter valid letters shown in the image'; }
    },
  });
  const poll = async (fn, arg) => { const v = fn(arg); return { jsonValue: async () => v }; };
  const page = {
    goto: async () => {}, waitForLoadState: async () => {}, waitForTimeout: async () => {}, locator, isClosed: () => st.closed, url: () => 'https://services.gst.gov.in/services/searchtp?x=1',
    waitForFunction: async (fn, arg) => { for (let i = 0; i < 5; i += 1) { const v = fn(arg); if (v) return { jsonValue: async () => v }; } const e = new Error('t'); e.name = 'TimeoutError'; throw e; },
    evaluate: async (fn, arg) => fn(arg),
  };
  void poll;
  const browser = { newContext: async () => ({ newPage: async () => page }), close: async () => { st.closed = true; } };
  return { browser, st };
}

(async () => {
  let fake;
  pw.chromium.launch = async () => { fake = makeFakeBrowser(); return fake.browser; };

  const img = await svc.openSession('L1', GSTIN);
  assert.ok(img.startsWith('data:image/png;base64,'));
  assert.strictEqual(svc.activeSessionCount(), 1);
  const retry = await svc.submitCaptcha('L1', 'BAD');
  assert.strictEqual(retry.outcome, 'retry');
  assert.strictEqual(retry.attemptsLeft, 2);
  assert.notStrictEqual(retry.captchaImage, img, 'a new CAPTCHA image is returned');
  const ok = await svc.submitCaptcha('L1', 'GOOD12');
  assert.strictEqual(ok.outcome, 'result');
  assert.strictEqual(ok.details.legalName, 'EXAMPLE TRADERS PRIVATE LIMITED');
  assert.strictEqual(ok.details.gstStatus, 'Active');
  assert.strictEqual(ok.evidence.pageUrl, 'https://services.gst.gov.in/services/searchtp');
  assert.strictEqual(svc.activeSessionCount(), 0, 'browser closed after the result');
  assert.ok(fake.st.closed);

  await svc.openSession('L2', GSTIN);
  await svc.submitCaptcha('L2', 'BAD');
  await svc.submitCaptcha('L2', 'BAD');
  await assert.rejects(() => svc.submitCaptcha('L2', 'BAD'), (e) => e.code === 'CAPTCHA_INVALID');
  assert.strictEqual(svc.activeSessionCount(), 0);

  await assert.rejects(() => svc.submitCaptcha('nope', 'GOOD12'), (e) => e.code === 'SESSION_EXPIRED');

  console.log('gst flow tests passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
