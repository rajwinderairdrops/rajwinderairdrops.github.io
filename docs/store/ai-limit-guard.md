# Store listing — AI Limit Guard

Package: `public/extensions/e/ai-limit-guard/ai-limit-guard-1.0.0.zip`
Same archive for Edge Add-ons, Opera and Firefox AMO. The extension is free with no paid tier, so there is
no licence key, no trial countdown and no purchase link anywhere in the package.

- Display name (45 char limit): `AI Limit Guard — daily AI meter`
- Category: Productivity
- Language: English (India)
- Price: free

## Short description (132 char limit)

`See how much of your daily ChatGPT, Claude and Gemini allowance is used, get warned before the limit, and compact a long chat. No account.`

## Full description

- A pill in the corner shows messages sent today against your daily allowance, per site
- Turns amber at 80 percent and red at 100 percent, so the warning comes before the wall
- Click the pill for a breakdown of every AI site used today, plus a token estimate
- One button copies a compaction prompt, so the next chat starts from a short brief
- Works on chatgpt.com, chat.openai.com, claude.ai and gemini.google.com
- Keeps 90 days of history, allows a custom daily limit and exports the history as CSV

EVERYTHING IS INCLUDED
There is no paid tier, no trial and no licence key. Every feature listed above works from the first minute,
and nothing in the extension asks for money.

PRIVACY
Everything stays in your browser's own storage. There is no login, no cloud backup, no analytics, no
third-party script and no network request at all: the extension works offline from the moment it is
installed.

## Permission justification

| Permission | Why |
| --- | --- |
| `storage` | Saves today's counts, your plan choice and 90 days of history on your device |
| `alarms` | Resets the daily counter at midnight |
| `host_permissions: chatgpt.com, chat.openai.com, claude.ai, gemini.google.com` | Counts the messages you send on those four sites and draws the pill. Text is never stored or sent |

No remote code, no `eval`, no inline handlers, no CDN script.

## Reviewer test steps

1. Load the zip as unpacked, open chatgpt.com and send two messages.
2. Confirm the pill in the corner shows 2 and a limit from the preset list.
3. Click the pill: the popup lists the site, the count and a token estimate.
4. Open the options page, set a custom limit of 3, send one more message and confirm the pill turns amber.
5. Press 'Export usage CSV' and confirm a CSV downloads with today's rows.

## Screenshots to capture

1. The pill on chatgpt.com after a few messages
2. Popup with the per-site breakdown
3. Options page with plan presets and a custom limit
4. CSV export result
5. The compaction prompt copied into a new chat

Capture at 1280x800, one per step above, with the real extension UI and no marketing text baked in.
