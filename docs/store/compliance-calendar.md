# Store listing — India Compliance Calendar

Package: `public/extensions/e/compliance-calendar/compliance-calendar-1.0.0.zip`

- Display name: `India Compliance Calendar`
- Category: Productivity / Business tools
- Language: English (India)

## Short description (132 char limit)

`GST, TDS, PF and ITR due dates in one list, weekend dates moved to Monday, with a reminder before every filing. Offline.`

## Full description

Every filing date, already worked out.

GSTR-1 on the 11th, GSTR-3B on the 20th, TDS and TCS on the 7th, PF and ESI on the 15th, advance tax four times a year, TDS returns each quarter, ITR in July, the tax audit report in September, GSTR-9 in December. The list is written once and kept current, and when a date lands on a Saturday or Sunday it moves to the next working day with a note saying it did.

WHAT IT DOES
- Monthly dates: TDS/TCS, GSTR-1, PF and ESI, GSTR-3B
- Quarterly and annual: TDS returns, four advance tax instalments, ITR for audited and non-audited cases, the tax audit report, GSTR-9 and 9C
- Weekend adjustment, labelled on the row so you know the date moved
- Tick an entry when you file it; the tick is remembered for that occurrence only
- A browser notification 7 days before a due date, 30 days on Pro
- Free: 60-day view, 7-day warning. Pro: full year, 30-day warning, CSV export

HONEST LIMITS
This is a calendar, not tax advice. Governments extend deadlines by notification, and this extension does not know about an extension until it is updated. Confirm on the portal before filing. Rows exist for the counts that matter to a small business; state VAT and professional tax are not included.

PRIVACY
Everything is computed on your machine. No account, no server, no tracking. The only network call is the optional weekly licence check with Gumroad.

## Permission justification (Chrome review)

| Permission | Why |
| --- | --- |
| `storage` | Saves filed ticks and reminder bookkeeping |
| `alarms` | Runs the reminder check every six hours |
| `notifications` | Shows the reminder |
| `host_permissions: https://api.gumroad.com/*` | Verifies the optional Pro licence |

No content scripts, no tabs access, no remote code, no calendar access request.

## Reviewer test steps

1. Load the zip and open the popup.
2. Confirm the list shows upcoming monthly entries (TDS on the 7th, GSTR-1 on the 11th, PF/ESI on the 15th, GSTR-3B on the 20th) with notes.
3. Find an entry whose published date fell on a weekend and confirm the row says the date moved.
4. Tick an entry, close and reopen the popup, confirm the tick is still there.
5. Press "Check reminders now" and confirm a notification for anything inside the warning window.

## Screenshots to capture

1. Popup with a month of entries, one ticked
2. A moved weekend date with its label
3. A notification
4. Pro view showing the full year

## Pricing

Free tier as above. Pro: full-year view, 30-day warning, CSV export. Licence on Gumroad, verified weekly, 7-day offline grace.
