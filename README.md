# GPay Automation

Fully automated Google Pay payment flow on the [Hyperswitch demo store](https://hyperswitch-demo-store.netlify.app/) using Playwright + TypeScript.

## How it works

Chrome opens Google Pay using a native browser payment dialog (via the Payment Request API), which browser automation tools like Playwright or Cypress cannot directly interact with because it is not part of the page DOM. Safari (WebKit) does not support that API, so it falls back to opening `pay.google.com` as a regular browser tab — which Playwright can intercept and control normally.

**Flow:**
1. Opens the Hyperswitch demo store in a WebKit browser
2. Finds the Hyperswitch payment iframe and clicks the GPay button
3. Catches the new Google Pay tab that opens
4. Finds the payment sheet inside the tab and clicks **Pay**
5. Waits for the redirect back to the demo store with `status=succeeded`
6. Saves a screenshot to `/tmp/gpay_result.png`

## Prerequisites

- Node.js 18+
- A Google account with at least one card added to Google Pay

## Setup

**1. Install dependencies**

```bash
npm install
npx playwright install webkit
```

**2. Log into Google (one-time)**

```bash
npx ts-node setup_google_login_webkit.ts
```

A browser window opens — log into your Google account, then close the window. The session is saved to `~/.gpay-webkit-data/` and reused on every subsequent run.

## Run

```bash
npx ts-node test_safari_gpay.ts
```

Expected output:
```
[8:40:13 pm] Navigating to demo store...
[8:40:17 pm] GPay button visible.
[8:40:18 pm] Clicking GPay button...
[8:40:18 pm] Waiting for Google Pay tab...
[8:40:22 pm] Clicking Pay...
[8:40:26 pm] ✓ PAYMENT SUCCEEDED
[8:40:26 pm] Screenshot: /tmp/gpay_result.png
```

Total runtime: ~8 seconds.

## Files

| File | Purpose |
|------|---------|
| `test_safari_gpay.ts` | Main script — runs the full payment flow |
| `setup_google_login_webkit.ts` | One-time Google login to persist session |
| `~/.gpay-webkit-data/` | Persisted browser profile (Google session) |

## Notes

- The demo store uses Google Pay `TEST` environment — no real charges are made.
- If the script fails with a Google sign-in redirect, re-run `setup_google_login_webkit.ts` to refresh the session.
- The screenshot is saved to `/tmp/gpay_result.png` (cleared on reboot). Change the path in `test_safari_gpay.ts` if you need persistence.
