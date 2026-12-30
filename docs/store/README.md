# Publishing checklist

Everything is on `main` and live. Tomorrow only the accounts are missing.

## Zips ready to upload

| Extension | Zip | Free limit | Store name (45 char) |
| --- | --- | --- | --- |
| AI Limit Guard | `public/extensions/e/ai-limit-guard/ai-limit-guard-1.0.0.zip` | daily meter, no limits | `AI Limit Guard — daily AI meter` |
| GST Invoice & Quote Maker | `public/extensions/e/invoice-maker/invoice-maker-1.0.0.zip` | 5 documents a month | `GST Invoice & Quote Maker` |
| Text Expander | `public/extensions/e/text-expander/text-expander-1.0.0.zip` | 20 snippets | `Text Expander — snippets anywhere` |
| Expiry & Renewal Tracker | `public/extensions/e/expiry-tracker/expiry-tracker-1.0.0.zip` | 10 items, 30-day warning | `Expiry & Renewal Tracker` |
| India Compliance Calendar | `public/extensions/e/compliance-calendar/compliance-calendar-1.0.0.zip` | 60-day view, 7-day warning | `India Compliance Calendar` |

All five also ship together in `public/extensions/bundle/raju369-extensions-<date>.zip` for a direct sale.
Rebuild after any code change with `python3 scripts/build-extension-zips.py`; CI fails if a zip is stale.

## Chrome Web Store

1. One-time: pay the 5 USD developer fee at https://chrome.google.com/webstore/devconsole, verify the account email.
2. Upload the zip. Set the name from the table above, paste the short description (132 characters) from
   `docs/store/<slug>.md`, then the full description.
3. Category: Productivity. Language: English (India). Add the screenshots listed in the same file (1280x800).
4. Privacy: declare `storage`, `alarms`, `notifications` and the Gumroad host permission with the one-line
   justification already written in `docs/store/<slug>.md`. Tick "does not collect user data" — it is true, the
   licence check sends only the key.
5. Paste the reviewer test steps — they are already in the file and they work offline.
6. Submit. Review takes 1 to 5 days for a new developer account; the first extension usually takes longest.

## Edge Add-ons

https://partner.microsoft.com/dashboard/microsoftedge — free, the same zip uploads unchanged, review is usually
under 48 hours.

## Opera and Firefox

- Opera: https://addons.opera.com/developer/ — free, same zip.
- Firefox: https://addons.mozilla.org/developers/ — upload the zip, choose "On your own" for signing, and accept
  that `host_permissions` become optional in Firefox. MV3 service workers need `background.scripts` fallback if
  AMO asks for it; the manifests are MV3 only today, so expect one round of feedback here.

## Gumroad, one product per extension

1. Create the product, type "Digital product", price the Pro plan (`$3 / month` or `₹149 / month`).
2. Turn on "Generate a unique license key per sale" in the product's advanced settings.
3. Copy the product id from the product URL (`https://gumroad.com/l/<id>` or the API) and put it in the extension's
   `src/lib/kit/license.js` `PRODUCT_ID` constant, then run
   `node extensions/kit/sync.mjs && python3 scripts/build-extension-zips.py`.
4. Add the buy URL to `public/media-studio/app.js` (`DEFAULT_PLAN.buyUrl` in `public/media-studio/lib/plan.js`) when
   the studio Pro plan starts.
5. Test the key end to end: buy with a 100% discount code, paste the key into the popup, confirm Pro unlocks, then
   refund the test purchase.

## Before switching the studio to Pro

- `public/media-studio/lib/plan.js` → `DEFAULT_PLAN.proEnabled = true`, `buyUrl` set, `productId` set.
- Then `?admin=1` on the studio shows a toggle if you want to flip it back for a day.
- Keep resize and image to PDF free; they are the two that bring the traffic.
