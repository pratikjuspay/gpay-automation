/**
 * test_safari_gpay.ts
 *
 * Fully automated Google Pay payment on the Hyperswitch demo store.
 *
 * Why WebKit (Safari engine)?
 *   Chrome opens GPay as a native Payment Handler dialog that no automation
 *   tool can interact with. Safari/WebKit does not support that API, so it
 *   falls back to opening pay.google.com as a regular browser tab — which
 *   Playwright can intercept and interact with normally.
 *
 * Prerequisites:
 *   1. Run setup_google_login_webkit.ts once to persist a Google session.
 *   2. npx ts-node test_safari_gpay.ts
 */

import { webkit, BrowserContext, Page } from 'playwright';
import * as path from 'path';
import * as os from 'os';

const PROFILE_DIR = path.join(os.homedir(), '.gpay-webkit-data');
const DEMO_STORE   = 'https://hyperswitch-demo-store.netlify.app/';

function log(msg: string) {
  console.log(`[${new Date().toLocaleTimeString()}] ${msg}`);
}

async function run() {
  log(`Profile: ${PROFILE_DIR}`);

  const context: BrowserContext = await webkit.launchPersistentContext(PROFILE_DIR, {
    headless: false,
    viewport: { width: 1280, height: 800 },
  });

  const page: Page = context.pages()[0] || await context.newPage();

  // Arm the new-tab listener BEFORE clicking anything
  const newTabPromise = context.waitForEvent('page', { timeout: 30000 });

  // ── 1. Load the demo store ─────────────────────────────────────────────────
  log('Navigating to demo store...');
  await page.goto(DEMO_STORE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);

  // ── 2. Find the Hyperswitch payment iframe ─────────────────────────────────
  log('Waiting for Hyperswitch iframe...');
  let hsFrame: any = null;
  for (let i = 0; i < 60; i++) {
    hsFrame = page.frames().find((f: any) =>
      f.url().includes('beta.hyperswitch.io') && f.url().includes('componentName=payment')
    ) ?? null;
    if (hsFrame) break;
    await page.waitForTimeout(500);
  }
  if (!hsFrame) throw new Error('Hyperswitch iframe not found after 30s');
  log(`Hyperswitch iframe: ${hsFrame.url().slice(0, 80)}`);

  // ── 3. Wait for the GPay button ────────────────────────────────────────────
  await hsFrame.waitForSelector('#gpay-button-online-api-id', {
    state: 'visible',
    timeout: 30000,
  });
  log('GPay button visible.');

  // Scroll it into view so the click registers cleanly
  await page.evaluate(() => {
    (document.querySelector('iframe[src*="beta.hyperswitch.io"]') as HTMLElement)
      ?.scrollIntoView({ block: 'center' });
  });
  await page.waitForTimeout(500);

  // ── 4. Click the GPay button ───────────────────────────────────────────────
  const liveFrame = page.frames().find((f: any) =>
    f.url().includes('beta.hyperswitch.io') && f.url().includes('componentName=payment')
  ) ?? hsFrame;

  log('Clicking GPay button...');
  await liveFrame.locator('#gpay-button-online-api-id').click({ timeout: 10000 });

  // ── 5. Catch the new tab that opens ───────────────────────────────────────
  log('Waiting for Google Pay tab...');
  const gpayTab: Page = await newTabPromise;
  log(`Google Pay tab opened: ${gpayTab.url().slice(0, 80)}`);

  // Wait for the tab to navigate to pay.google.com
  await gpayTab.waitForEvent('framenavigated', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(4000); // let the JS app render

  // ── 6. Find the buyflow2 iframe inside the GPay tab ───────────────────────
  log('Looking for buyflow2 iframe...');
  let buyflowFrame: any = null;
  for (let i = 0; i < 20; i++) {
    buyflowFrame = gpayTab.frames().find((f: any) => f.url().includes('buyflow2')) ?? null;
    if (buyflowFrame) break;
    await page.waitForTimeout(500);
  }
  if (!buyflowFrame) throw new Error('buyflow2 iframe not found in GPay tab');
  log(`buyflow2 frame: ${buyflowFrame.url().slice(0, 80)}`);

  // ── 7. Click the Pay button ────────────────────────────────────────────────
  await buyflowFrame.waitForSelector('button', { state: 'visible', timeout: 15000 });

  const buttons: string[] = await buyflowFrame.evaluate(() =>
    Array.from(document.querySelectorAll('button'))
      .map((b: any) => b.innerText.trim())
      .filter(Boolean)
  );
  log(`Buttons in GPay sheet: ${JSON.stringify(buttons)}`);

  log('Clicking Pay...');
  await buyflowFrame.getByRole('button', { name: 'Pay', exact: true }).click({ timeout: 10000 });
  log('Pay clicked — waiting for redirect back to demo store...');

  // ── 8. Wait for success redirect on the main page ─────────────────────────
  await page.waitForURL(/status=/, { timeout: 30000 });
  const finalUrl = page.url();
  log(`Final URL: ${finalUrl}`);

  const succeeded = finalUrl.includes('status=succeeded');
  log(succeeded ? '✓ PAYMENT SUCCEEDED' : '✗ Payment status: ' + (finalUrl.match(/status=([^&]+)/)?.[1] ?? 'unknown'));

  await page.screenshot({ path: '/tmp/gpay_result.png' });
  log('Screenshot: /tmp/gpay_result.png');

  log('Waiting 3s so you can see the result...');
  await page.waitForTimeout(3000);

  await context.close();
}

run().catch(err => {
  console.error('FATAL:', err.message);
  process.exit(1);
});
