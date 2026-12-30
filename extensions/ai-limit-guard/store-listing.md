# AI Limit Guard — store upload sheet

Everything the three stores ask for, in the order they ask for it.

## Package

| Store | File | Notes |
|---|---|---|
| Chrome Web Store | `ai-limit-guard-1.0.0.zip` | Upload as a new item, $5 one-time developer fee |
| Microsoft Edge Add-ons | same zip | Free, takes the same MV3 package |
| Firefox (AMO) | same folder | Zip the folder contents, not the folder itself |

Local install without any store: `chrome://extensions` → Developer mode → Load unpacked → pick the folder.

## Listing

**Name**
AI Limit Guard — daily AI usage meter

**Short description (132 chars)**
Count the messages you send on ChatGPT, Claude and Gemini, get warned before the daily limit, and compact long chats to save tokens.

**Category**
Productivity

**Language**
English (Hindi UI strings are in the roadmap for 1.1)

**Full description**
Every AI plan has a daily cap and none of the vendors shows you where you stand before you hit it. AI Limit Guard puts a small counter in the corner of ChatGPT, Claude and Gemini. It counts the messages you send today against the allowance of the plan you actually pay for, turns amber at 80 percent and red at 100, and keeps a per-site breakdown in the popup.

When a chat gets long, the same popup gives you one button that copies a compaction prompt. Paste it into a fresh chat and you get a 250-word brief with the goal, the decisions, the facts worth keeping and the next action, so the next session starts with a small context instead of a long transcript.

What it never does: it does not read your conversations, it does not send anything to a server, it does not block a message, and it does not ask for an account. Counts are estimates made from the text you typed in the browser, and the interface says so.

Free: unlimited counting on all three sites, 7 days of history, all warnings.
Pro: 90 days of history, CSV export, custom daily limits per site.

## Permissions, and why

| Permission | Reason shown to reviewers |
|---|---|
| `storage` | Saves the daily counters and settings on the device only |
| `alarms` | Refreshes the counter and trims old history once an hour |
| `clipboardWrite` | Copies the compaction prompt when the user clicks the button |
| `activeTab` | Opens the popup for the current tab |
| Host: chatgpt.com, chat.openai.com, claude.ai, gemini.google.com | The only pages where counting happens |
| Host: api.gumroad.com | Verifies a Pro licence key the user pastes in, once a week |

No `tabs`, no `scripting`, no `<all_urls>`, no remote code, no analytics.

## Data and privacy answers

- Does the item collect user data? **No.** No analytics, no telemetry, no crash reporting.
- Chat content: never read into storage; only the length of the message you just sent is used to update a counter.
- Licence key: stored in `chrome.storage.local`; sent only to `api.gumroad.com` for verification.
- Privacy policy URL: `https://rajwinderairdrops.github.io/privacy/`
- Support URL: `https://rajwinderairdrops.github.io/extensions/e/ai-limit-guard/`
- Support email: `tlatest58@gmail.com`

## Screenshots to capture (1280x800)

1. Popup on ChatGPT with the counter at 12/25 and the per-site rows visible.
2. The corner pill in three states: green, amber, red.
3. Settings page with the plan pickers.
4. The compaction prompt copied into a fresh chat, with the resulting brief.

## Reviewer notes

1. Load the extension, open chatgpt.com, send three messages. The pill shows 3/25.
2. Open the popup. Today's rows show counts per site.
3. Click "Copy compact-chat prompt". Clipboard receives the prompt text; nothing is sent anywhere.
4. Paste any string into the licence field. The request goes to `api.gumroad.com` and returns an error for an unknown key; no other network calls exist.

## Known limits, stated up front

- Daily caps change without notice, so the presets are a starting point; Pro lets the user set the exact number.
- The counter starts at install, so a day already in progress shows only what happened after install.
- Token counts are estimates: Latin text runs about four characters per token, Devanagari about two and a half.
