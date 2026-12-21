const crypto = require('crypto');
const GstLookup = require('../models/GstLookup');
const { gstSessionTimeoutMs, gstMaxSessions, gstHeadless, gstMaxCaptchaAttempts } = require('../config/env');

const GST_PORTAL_URL = 'https://services.gst.gov.in/services/searchtp';
const SELECTORS = {
  gstinInput: '#for_gstin',
  captchaImg: '#imgCaptcha',
  captchaInput: '#fo-captcha',
  searchButton: '#lotsearch',
};

const FIELD_LABELS = {
  legalName: [/^legal name of (the )?business$/i, /^legal name$/i],
  tradeName: [/^trade name$/i],
  registrationDate: [/^effective date of registration$/i],
  constitutionOfBusiness: [/^constitution of business$/i],
  gstStatus: [/^gstin\s*\/\s*uin status$/i, /^gstin status$/i],
  principalPlaceOfBusiness: [/^(address of )?principal place of business$/i],
};

const OTHER_LABELS = [
  /^gstin\s*\/\s*uin$/i, /^taxpayer type$/i, /^state jurisdiction/i, /^centre jurisdiction/i,
  /^date of cancellation/i, /^administrative office$/i, /^other office$/i,
  /^nature of business activities$/i, /^dealing in goods and services/i, /^constitution$/i,
];
const NOT_FOUND_PATTERN = /no record(s)? found|no taxpayer(s)? found|no data found|invalid gstin/i;
const CAPTCHA_INVALID_PATTERN =
  /enter\s+(a\s+)?valid\s+(letters|captcha|characters)|(invalid|incorrect|wrong)\s+(captcha|letters|characters)|captcha\s*(is\s*)?(invalid|incorrect|wrong|mismatch)/i;

const ERROR_MESSAGES = {
  PORTAL_UNAVAILABLE: 'The GST portal could not be reached. Please try again in a few minutes.',
  PORTAL_CHANGED: 'The GST portal page did not look as expected (its layout may have changed).',
  CAPTCHA_NOT_SHOWN: 'The portal did not show a CAPTCHA. Please try again.',
  TIMEOUT: 'The portal did not respond in time. Please try again.',
  SESSION_EXPIRED: 'This CAPTCHA session has expired. Please start the verification again.',
  CAPTCHA_INVALID: 'The CAPTCHA was entered incorrectly. Please start the verification again.',
  NOT_FOUND: 'The GST portal reported no taxpayer for this GSTIN.',
  GSTIN_MISMATCH: 'The result shown on the portal is for a different GSTIN. Please retry.',
  PARSE_FAILED: 'The portal result was shown but its fields could not be read. Please retry.',
  BROWSER_CLOSED: 'The browser session was closed before the lookup finished.',
  BROWSER_LAUNCH_FAILED:
    'Could not start Chromium on the server. Run "npx playwright install chromium" (and install its system dependencies).',
  BUSY: 'A CAPTCHA is already being submitted. Please wait.',
  INTERNAL: 'Unexpected error during the GST lookup. Please retry.',
};

class LookupError extends Error {
  constructor(code, detail) {
    super(ERROR_MESSAGES[code] || ERROR_MESSAGES.INTERNAL);
    this.code = code;
    this.detail = detail;
  }
}

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const normaliseLabel = (line) => clean(line).replace(/\s*[:\-]\s*$/, '');

const fieldForLabel = (label) =>
  Object.keys(FIELD_LABELS).find((key) => FIELD_LABELS[key].some((re) => re.test(label)));
const isKnownLabel = (label) =>
  Boolean(fieldForLabel(label)) || OTHER_LABELS.some((re) => re.test(label));

function parseTaxpayerText(text) {
  const lines = String(text || '').split(/\r?\n/).map(clean).filter(Boolean);
  const details = {};

  for (let i = 0; i < lines.length; i += 1) {
    let label = normaliseLabel(lines[i]);
    let value = null;

    const inline = lines[i].match(/^([^:]{3,60}?)\s*:\s*(.+)$/);
    if (inline && fieldForLabel(clean(inline[1]))) {
      label = clean(inline[1]);
      value = clean(inline[2]);
    }

    const field = fieldForLabel(label);
    if (!field || details[field]) continue;

    if (value === null) {
      const next = lines[i + 1];
      const nextLabel = normaliseLabel(next ? next.split(':')[0] : '');
      if (next && !isKnownLabel(normaliseLabel(next)) && !isKnownLabel(nextLabel)) value = next;
    }
    if (value) details[field] = value;
  }
  return details;
}

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

const sessions = new Map();

const activeSessionCount = () => sessions.size;

async function closeSession(lookupId) {
  const s = sessions.get(lookupId);
  if (!s) return;
  sessions.delete(lookupId);
  s.closing = true;
  clearTimeout(s.timer);
  try { await s.browser.close(); } catch (_) { }
}

async function cancelLookup(lookupId) {
  await closeSession(String(lookupId));
}

async function closeAll() {
  await Promise.all([...sessions.keys()].map(closeSession));
}

async function readCaptchaImage(page) {
  await page.waitForFunction(
    (sel) => { const i = document.querySelector(sel); return i && i.complete && i.naturalWidth > 0; },
    SELECTORS.captchaImg,
    { timeout: 20000 }
  );
  const png = await page.locator(SELECTORS.captchaImg).screenshot({ type: 'png' });
  return `data:image/png;base64,${png.toString('base64')}`;
}

async function openSession(lookupId, gstin) {
  const id = String(lookupId);
  const { chromium } = require('playwright');
  let browser;
  try {
    browser = await chromium.launch({ headless: gstHeadless });
  } catch (err) {
    throw new LookupError('BROWSER_LAUNCH_FAILED', err.message);
  }

  const session = { browser, page: null, gstin, attempts: 0, busy: false, closing: false, timer: null };
  sessions.set(id, session);

  session.timer = setTimeout(async () => {
    await closeSession(id);
    GstLookup.updateOne(
      { _id: id, status: 'awaiting_captcha' },
      { status: 'failed', error: { code: 'TIMEOUT', message: ERROR_MESSAGES.SESSION_EXPIRED } }
    ).catch(() => { });
  }, gstSessionTimeoutMs);

  try {
    const context = await browser.newContext({ locale: 'en-IN' });
    const page = await context.newPage();
    session.page = page;

    try {
      await page.goto(GST_PORTAL_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
    } catch (err) {
      throw new LookupError('PORTAL_UNAVAILABLE', err.message);
    }

    const gstinInput = page.locator(SELECTORS.gstinInput);
    try {
      await gstinInput.waitFor({ state: 'visible', timeout: 30000 });
    } catch (err) {
      throw new LookupError('PORTAL_CHANGED', `GSTIN input ${SELECTORS.gstinInput} not found`);
    }

    await page.waitForLoadState('load', { timeout: 15000 }).catch(() => { });
    await page.waitForTimeout(1500);
    await gstinInput.click();
    await gstinInput.pressSequentially(gstin, { delay: 70 });
    await gstinInput.press('Tab');

    const captchaShown = await page.locator(SELECTORS.captchaImg).waitFor({ state: 'visible', timeout: 10000 }).then(() => true, () => false);
    if (!captchaShown) {
      await gstinInput.click();
      await gstinInput.press('End');
      await gstinInput.press('Tab');
    }

    try {
      await page.locator(SELECTORS.captchaImg).waitFor({ state: 'visible', timeout: 30000 });
      return await readCaptchaImage(page);
    } catch (err) {
      throw new LookupError('CAPTCHA_NOT_SHOWN', err.message);
    }
  } catch (err) {
    await closeSession(id);
    throw err instanceof LookupError ? err : new LookupError('INTERNAL', err.message);
  }
}

async function submitCaptcha(lookupId, captchaText) {
  const id = String(lookupId);
  const session = sessions.get(id);
  if (!session || !session.page) throw new LookupError('SESSION_EXPIRED');
  if (session.busy) throw new LookupError('BUSY');
  session.busy = true;

  const { page, gstin } = session;
  let keepOpen = false;
  try {
    const prevSrc = await page.locator(SELECTORS.captchaImg).getAttribute('src');
    await page.locator(SELECTORS.captchaInput).fill(captchaText);
    await page.locator(SELECTORS.searchButton).click();
    session.attempts += 1;

    const probe = {
      gstin,
      notFound: NOT_FOUND_PATTERN.source,
      invalid: CAPTCHA_INVALID_PATTERN.source,

      requireNewImage: session.attempts > 1,
      prevSrc,
      sel: SELECTORS.captchaImg,
    };

    let outcome;
    try {
      const handle = await page.waitForFunction(
        (p) => {
          const text = document.body ? document.body.innerText : '';
          if (/legal name of (the )?business/i.test(text) && text.toUpperCase().includes(p.gstin)) return 'result';
          if (new RegExp(p.notFound, 'i').test(text)) return 'not_found';
          if (new RegExp(p.invalid, 'i').test(text)) {
            const img = document.querySelector(p.sel);
            if (!p.requireNewImage || (img && img.getAttribute('src') !== p.prevSrc)) return 'captcha_invalid';
          }
          return false;
        },
        probe,
        { timeout: 25000, polling: 500 }
      );
      outcome = await handle.jsonValue();
    } catch (err) {
      if (session.closing || page.isClosed()) throw new LookupError('BROWSER_CLOSED');
      if (err.name !== 'TimeoutError') throw err;

      const stale = await page.evaluate((src) => new RegExp(src, 'i').test(document.body.innerText), CAPTCHA_INVALID_PATTERN.source);
      outcome = stale ? 'captcha_invalid' : 'timeout';
    }

    if (outcome === 'not_found') throw new LookupError('NOT_FOUND');
    if (outcome === 'timeout') throw new LookupError('TIMEOUT');

    if (outcome === 'captcha_invalid') {
      if (session.attempts >= gstMaxCaptchaAttempts) throw new LookupError('CAPTCHA_INVALID');
      await page.locator(SELECTORS.captchaInput).fill('');
      const captchaImage = await readCaptchaImage(page);
      keepOpen = true;
      return { outcome: 'retry', captchaImage, attemptsLeft: gstMaxCaptchaAttempts - session.attempts };
    }

    const text = await page.evaluate(() => document.body.innerText);
    if (!text.toUpperCase().includes(gstin)) throw new LookupError('GSTIN_MISMATCH');
    const details = parseTaxpayerText(text);
    if (!details.legalName) throw new LookupError('PARSE_FAILED', 'legal name not found in result');

    const u = new URL(page.url());
    return {
      outcome: 'result',
      details,
      evidence: { pageUrl: `${u.origin}${u.pathname}`, rawTextSha256: sha256(text), capturedAt: new Date() },
    };
  } catch (err) {
    if (err instanceof LookupError) throw err;
    if (session.closing || /Target (page, context or browser )?has been closed|browser has been closed/i.test(err.message)) {
      throw new LookupError('BROWSER_CLOSED');
    }
    throw new LookupError('INTERNAL', err.message);
  } finally {
    session.busy = false;
    if (!keepOpen) await closeSession(id);
  }
}

module.exports = {
  openSession,
  submitCaptcha,
  cancelLookup,
  closeAll,
  activeSessionCount,
  parseTaxpayerText,
  LookupError,
  ERROR_MESSAGES,
  gstMaxSessions,
  gstMaxCaptchaAttempts,
  GST_PORTAL_URL,
};
