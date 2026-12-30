# Free publishing kit

Everything is free, on `main` and live. No paid tier, no licence key, no Gumroad product: the zips ship
unlocked (`FREE_BUILD = true` in `extensions/kit/license.js`), so a reviewer or a user never sees a price.

Chrome Web Store is deliberately skipped for now. Edge, Opera and Firefox are the three that matter, and the
earlier extensions already cleared Edge and Firefox, so those two accounts exist.

## Zips ready to upload

| Extension | Zip | Store name (45 char limit) |
| --- | --- | --- |
| AI Limit Guard | `public/extensions/e/ai-limit-guard/ai-limit-guard-1.0.0.zip` | `AI Limit Guard — daily AI meter` |
| GST Invoice & Quote Maker | `public/extensions/e/invoice-maker/invoice-maker-1.0.0.zip` | `GST Invoice & Quote Maker` |
| Text Expander | `public/extensions/e/text-expander/text-expander-1.0.0.zip` | `Text Expander — snippets anywhere` |
| Expiry & Renewal Tracker | `public/extensions/e/expiry-tracker/expiry-tracker-1.0.0.zip` | `Expiry & Renewal Tracker` |
| India Compliance Calendar | `public/extensions/e/compliance-calendar/compliance-calendar-1.0.0.zip` | `India Compliance Calendar` |

All five also ship together in `public/extensions/bundle/raju369-extensions-<date>.zip` for anyone who wants the
set in one download. Rebuild after any code change with `python3 scripts/build-extension-zips.py`; CI fails if a
zip is stale. Each zip is the same file for all three stores.

Per-extension copy — short description, full description, permission reasons, reviewer steps and the screenshot
shot list — is in `docs/store/<slug>.md`. Nothing in those files mentions money.

## Edge Add-ons

https://partner.microsoft.com/dashboard/microsoftedge — free.

1. New extension → upload the zip.
2. Name from the table, short description from `docs/store/<slug>.md`, full description below it.
3. Category Productivity, language English (India), price free.
4. Store listing: the five screenshots from the file, 1280x800.
5. Notes for certification: paste the reviewer steps. Say "works offline, no network requests, no user data
   collected" — it is true for these builds.
6. Submit. Review is usually under 48 hours, and an account that already has approvals moves faster.

## Opera

https://addons.opera.com/developer/ — free, same zip, same copy. Opera reviews in a few days and accepts MV3.

## Firefox AMO

https://addons.mozilla.org/developers/ — free.

1. Submit a new add-on, upload the zip, choose "On your own" for signing.
2. AMO shows every `host_permissions` entry to the user as optional; keep the justification text from
   `docs/store/<slug>.md` in the notes to reviewer.
3. If AMO asks for a `background.scripts` fallback, add it to that one manifest and rebuild the zip — the
   manifests are MV3 only today, so expect one round of feedback on the first submission.

## Free places to list, no payment and no account gate

- This site: `/extensions/` hub, one landing page per extension, all zipped and indexed in `sitemap.xml`
- GitHub: the repository itself, `public/extensions/bundle/README.txt` explains install steps
- Edge, Opera, Firefox listings above (all free to publish, no fee)
- Free extension directories that accept a URL submission: `alternativeto.net`, `producthunt.com` (free launch),
  `extension.ninja`, `chrome-stats.com` (mirrors Edge/Opera listings automatically)
- Reddit and forums where the tool answers a real question: r/IndiaTax, r/IndiaInvestments, r/productivity,
  r/firefox — link the landing page, not the zip

## Media Studio

Free right now, and it stays free until the traffic justifies a paid tier. The switch already exists for that
day: `public/media-studio/config.json` with `proEnabled: false`, the owner panel at `?admin=1`, and the
**Studio plan** workflow (`python3 scripts/studio-plan.py on|off --free resize,image-to-pdf`). Do nothing and
the studio stays open. See the bottom of `AGENTS.md` for the mechanics.
