# Store listing — Expiry & Renewal Tracker

Package: `public/extensions/e/expiry-tracker/expiry-tracker-1.0.0.zip`

- Display name: `Expiry & Renewal Tracker`
- Category: Productivity
- Language: English

## Short description (132 char limit)

`Insurance, licences, warranties and subscriptions in one list, with a browser reminder before each one expires. Offline.`

## Full description

The renewals nobody remembers until it is too late.

Shop insurance, trade licence, FSSAI, GST registration, AMC, domain, warranty: add the date once and the extension keeps it in front of you. The popup sorts everything by days left, so the top row is always the next thing to act on. Overdue items are red, the next thirty days are amber, everything else waits quietly.

WHAT IT DOES
- Add what expires: name, date, category, note
- Sorted list with day counts written the way people speak: today, tomorrow, in 12 days, 3 days overdue
- A browser notification before the date, once a day per item, and it stops nagging a week after the date passes
- Repeating renewals: monthly, quarterly or yearly. The Renewed button rolls the date to the next occurrence, keeping the original day of the month
- CSV export for your accountant or your own records
- Free: 10 items, 30-day warning. Pro: unlimited items, 90-day warning, repeats, CSV

PRIVACY
Dates and notes stay in this browser. No account, no sync, no server. The only network call is the optional weekly licence check with Gumroad.

## Permission justification (Chrome review)

| Permission | Why |
| --- | --- |
| `storage` | Saves your items and the reminder bookkeeping |
| `alarms` | Wakes the extension every six hours to look for dates that need a reminder |
| `notifications` | Shows the reminder itself |
| `host_permissions: https://api.gumroad.com/*` | Verifies the optional Pro licence |

No content scripts, no tabs access, no remote code.

## Reviewer test steps

1. Load the zip, click the icon.
2. Add an item: name `Shop insurance`, date tomorrow, category Insurance.
3. Confirm it appears at the top with the label "tomorrow" in amber.
4. Press "Check reminders now" and confirm the notification appears once; press again and confirm no duplicate for the same day.
5. Add a repeating yearly item, press "Renewed" and confirm the date moves a year forward.

## Screenshots to capture

1. Popup with three items, one overdue in red and one due soon in amber
2. The add form filled
3. A browser notification
4. CSV export contents

## Pricing

Free tier as above. Pro: unlimited items, 90-day warning, repeats, CSV. Licence on Gumroad, verified weekly, 7-day offline grace.
