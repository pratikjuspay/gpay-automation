/**
 * setup_google_login_webkit.ts
 *
 * One-time script: opens a WebKit browser with the persistent profile
 * so you can log into Google. The session is saved and reused by test_safari_gpay.ts.
 *
 * Run: npx ts-node setup_google_login_webkit.ts
 * Then: log into Google in the browser, then close it.
 */
import { webkit } from 'playwright';
import * as path from 'path';
import * as os from 'os';

async function run() {
  const profileDir = path.join(os.homedir(), '.gpay-webkit-data');
  console.log(`Profile dir: ${profileDir}`);
  console.log('Opening browser — log into Google, then close the browser window.');

  const context = await webkit.launchPersistentContext(profileDir, {
    headless: false,
    viewport: { width: 1280, height: 800 },
  });

  const page = context.pages()[0] || await context.newPage();
  await page.goto('https://accounts.google.com/', { waitUntil: 'domcontentloaded' });

  console.log('Waiting for you to log in... (browser will stay open until you close it)');
  // Wait until the browser is closed by the user
  await context.waitForEvent('close', { timeout: 300000 }).catch(() => {});
  console.log('Done. Session saved.');
}

run().catch(e => { console.error(e.message); process.exit(1); });
