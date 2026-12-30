# Store listing — Expiry & Renewal Tracker

Package: `public/extensions/e/expiry-tracker/expiry-tracker-1.0.0.zip`
Same archive for Edge Add-ons, Opera and Firefox AMO. The extension is free with no paid tier, so there is
no licence key, no trial countdown and no purchase link anywhere in the package.

- Display name (45 char limit): `Expiry & Renewal Tracker`
- Category: Productivity
- Language: English (India)
- Price: free

## Short description (132 char limit)

`Keep insurance, licences, contracts and subscriptions in one list and get a reminder before they lapse. Stored on your device, no account.`

## Full description

- Add what expires, the date, a category and a note
- The popup sorts everything by days left: overdue in red, due soon in amber
- A browser notification before the date, once a day per item, stopping a week after it passes
- Repeat monthly, quarterly or yearly; the Renewed button rolls the date forward without retyping
- CSV export for your accountant or your records
- Unlimited items, a 90-day warning window, repeats and CSV export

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
| `storage` | Keeps your items and their dates on your device |
| `alarms` | Checks the list once a day so the reminder fires on time |
| `notifications` | Shows the reminder before an item expires |

No remote code, no `eval`, no inline handlers, no CDN script.

## Reviewer test steps

1. Load the zip as unpacked, click the toolbar icon and press 'Check reminders now' to allow notifications.
2. Add an item: 'Shop insurance', due in 10 days, category Insurance.
3. Confirm the popup lists it in amber with 10 days left.
4. Add a second item dated yesterday and confirm it shows in red as overdue.
5. Press Renewed on the first item and confirm the date moves forward by its repeat interval.

## Screenshots to capture

1. Popup sorted by days left
2. Adding an item
3. An overdue item in red
4. The reminder notification
5. CSV export of all items

Capture at 1280x800, one per step above, with the real extension UI and no marketing text baked in.
