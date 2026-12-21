# GST lookup

The GST search page is protected by a CAPTCHA. The server opens the official page with Playwright, shows the CAPTCHA in our signup form, and submits what the user types. The app never reads or solves the CAPTCHA.

## Steps

1. `POST /api/gst/lookups` with a GSTIN. The server returns the CAPTCHA image and a lookup token.
2. `POST /api/gst/lookups/:id/captcha` with the typed text and the token in `x-lookup-token`.
3. The server searches on the portal, reads the result and returns it for review.
4. Signup sends `lookupId` and `lookupToken`. The server copies the details from its own stored lookup.

`GET` and `DELETE /api/gst/lookups/:id` check or cancel a lookup.

## Settings

```text
GST_CAPTURE_ENABLED=true
GST_HEADLESS=true
GST_SESSION_TIMEOUT_MS=300000
GST_MAX_CAPTCHA_ATTEMPTS=3
GST_MAX_SESSIONS=2
GST_VERIFICATION_REQUIRED=true
```

Install the browser once with `npm run gst:install-browser`. Set `GST_HEADLESS=false` locally to watch it work.

## What is stored

The GSTIN, taxpayer details, source, time of lookup, the fields returned, the result page address and a hash of the result text. CAPTCHA images, answers, portal passwords and OTPs are not stored.

## When something fails

The user gets a message and can start again if the CAPTCHA is wrong or expired, no taxpayer is found, the portal is slow, unavailable or changed, or too many lookups are running.

## Deployment

Use the included `Dockerfile`, which already has Chromium. Run one instance, because open sessions are held in memory. A browser needs a fair amount of memory, so a 512 MB server may be too small (use `GST_MAX_SESSIONS=1` there).

The portal may block cloud servers, so test the lookup on the deployed backend.

## If the portal changes

Update the page selectors and field labels in `src/services/gstPortalService.js`, then run `npm run test:gst-parser`, `npm run test:gst-flow` and one real lookup. The two tests use sample data and do not contact the portal.
