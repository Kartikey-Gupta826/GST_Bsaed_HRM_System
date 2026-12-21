const { chromium } = require('playwright');
const readline = require('readline');
const fs = require('fs');
const path = require('path');

const PORTAL_URL = 'https://services.gst.gov.in/services/searchtp';
const OUT_DIR = path.join(__dirname, 'output');
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

const ask = (question) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });

(async () => {
  const gstin = (process.argv[2] || '').trim().toUpperCase();
  if (!GSTIN_REGEX.test(gstin)) {
    console.log('Invalid GSTIN format. Usage: node scripts/gst-poc.js <GSTIN>');
    process.exit(1);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: false });

  try {
    const page = await browser.newPage();
    await page.goto(PORTAL_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });

    const gstinInput = page.locator('#for_gstin');
    await gstinInput.waitFor({ state: 'visible', timeout: 30000 });
    await gstinInput.fill(gstin);
    await gstinInput.press('Tab');

    const captchaImg = page.locator('#imgCaptcha');
    await captchaImg.waitFor({ state: 'visible', timeout: 30000 });
    await page.waitForFunction(() => {
      const img = document.querySelector('#imgCaptcha');
      return img && img.complete && img.naturalWidth > 0;
    });
    const captchaPath = path.join(OUT_DIR, 'captcha.png');
    await captchaImg.screenshot({ path: captchaPath });
    console.log(`\nCAPTCHA image saved to: ${captchaPath}`);
    console.log('Open it, read it, and type it below.\n');

    const answer = await ask('CAPTCHA text: ');

    await page.locator('#fo-captcha').fill(answer);
    await page.locator('#lotsearch').click();

    await page.waitForTimeout(6000);

    const text = await page.locator('body').innerText();
    fs.writeFileSync(path.join(OUT_DIR, 'result.txt'), text);
    fs.writeFileSync(path.join(OUT_DIR, 'result.html'), await page.content());
    await page.screenshot({ path: path.join(OUT_DIR, 'result.png'), fullPage: true });

    console.log('\n--- Text visible on the page after Search (first 2500 chars) ---\n');
    console.log(text.slice(0, 2500));
    console.log(`\nSaved result.txt, result.html and result.png in ${OUT_DIR}`);
  } catch (err) {
    console.error('\nFailed:', err.message);
  } finally {
    await browser.close();
  }
})();