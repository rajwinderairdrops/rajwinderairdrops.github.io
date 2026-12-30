# Store listing — India Compliance Calendar

Package: `public/extensions/e/compliance-calendar/compliance-calendar-1.0.0.zip`
Same archive for Edge Add-ons, Opera and Firefox AMO. The extension is free with no paid tier, so there is
no licence key, no trial countdown and no purchase link anywhere in the package.

- Display name (45 char limit): `India Compliance Calendar`
- Category: Productivity
- Language: English (India)
- Price: free

## Short description (132 char limit)

`Every GST, TDS, PF, advance tax and ITR due date in one list, weekend dates moved to Monday, with a reminder before each one. Works offline.`

## Full description

- Monthly: TDS/TCS (7th), GSTR-1 (11th), PF and ESI (15th), GSTR-3B (20th)
- Quarterly and annual: TDS returns, four advance tax instalments, ITR for audited and non-audited cases, the tax audit report, GSTR-9/9C
- Weekend dates move to the next working day and the row says so
- Tick an entry when it is filed; the tick is remembered per occurrence
- A browser notification 30 days before each date
- Full-year view, a 30-day warning and CSV export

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
| `storage` | Remembers which entries you have filed |
| `alarms` | Checks the calendar once a day |
| `notifications` | Shows the reminder before a due date |

No remote code, no `eval`, no inline handlers, no CDN script.

## Reviewer test steps

1. Load the zip as unpacked, click the toolbar icon and press 'Check reminders now' to allow notifications.
2. Confirm the list shows this month's entries with TDS/TCS on the 7th, GSTR-1 on the 11th, PF and ESI on the 15th and GSTR-3B on the 20th.
3. Find a month where a due date lands on a Sunday and confirm the row shows the next working day with a note.
4. Tick GSTR-1 and reopen the popup: the tick is still there.
5. Press 'Export CSV' and confirm the year's dates download.

## Screenshots to capture

1. This month's list with the next date highlighted
2. A weekend date moved to Monday
3. Ticked entries
4. The reminder notification
5. CSV export

Capture at 1280x800, one per step above, with the real extension UI and no marketing text baked in.
