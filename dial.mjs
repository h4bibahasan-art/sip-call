// amarip.net browser-dialer wake-up call via headless Chromium + fake mic.
// Usage: AMARIP_USER=... AMARIP_PASS=... node dial.mjs <number> [ringSeconds]
// Credentials come only from env vars; never hardcoded or logged.
import { launch } from './mic-test.mjs';

const number = process.argv[2];
const ringSec = Number(process.argv[3] || 30);
const user = process.env.AMARIP_USER, pass = process.env.AMARIP_PASS;
if (!number || !user || !pass) {
  console.error('Usage: AMARIP_USER=.. AMARIP_PASS=.. node dial.mjs <number> [ringSeconds]');
  process.exit(2);
}
const log = (...a) => console.log(new Date().toISOString(), ...a);
const browser = await launch();
try {
  const ctx = await browser.newContext({ permissions: ['microphone'] });
  const page = await ctx.newPage();
  page.on('console', m => { if (/error|fail|mic/i.test(m.text())) log('page:', m.text()); });

  await page.goto('https://amarip.net/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  const passInput = page.locator('input[type="password"]').first();
  if (await passInput.isVisible().catch(() => false)) {
    const userInput = page.locator('input[type="text"], input[type="email"], input:not([type])').first();
    await userInput.fill(user);
    await passInput.fill(pass);
    await page.getByRole('button', { name: /log ?in|sign ?in/i }).first().click()
      .catch(() => passInput.press('Enter'));
    await page.waitForTimeout(4000);
    if (await passInput.isVisible().catch(() => false)) throw new Error('login failed (form still shown)');
    log('login ok');
  } else log('already logged in / no login form');

  await page.goto('https://amarip.net/#dialer', { waitUntil: 'domcontentloaded' });
  await page.getByText(/Registered/i).first().waitFor({ timeout: 30000 });
  log('dialer Registered');

  const numInput = page.locator('input[placeholder*="number" i], input[type="tel"], input[inputmode="tel"]').first();
  await numInput.fill(number);
  await page.getByRole('button', { name: /^call$/i }).first().click();
  log('calling', number, 'ring', ringSec, 's');
  await page.waitForTimeout(ringSec * 1000);

  const hang = page.getByRole('button', { name: /hang ?up|end call/i }).first();
  if (await hang.isVisible().catch(() => false)) { await hang.click(); log('hung up'); }
  else log('no hang-up button visible (call may not have connected)');
  await page.waitForTimeout(3000);

  await page.goto('https://amarip.net/#cdr', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  const cdr = (await page.locator('body').innerText()).slice(0, 2000);
  log('CDR page contains number:', cdr.includes(number));
  console.log(cdr);
} finally { await browser.close(); }
