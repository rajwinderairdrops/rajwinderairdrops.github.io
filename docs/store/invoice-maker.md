# Store listing — GST Invoice & Quote Maker

Package: `public/extensions/e/invoice-maker/invoice-maker-1.0.0.zip`
Same archive for Chrome Web Store, Edge Add-ons, Opera, Firefox AMO and direct sales.

- Display name (45 char limit): `GST Invoice & Quote Maker`
- Category: Productivity / Business tools
- Language: English (India)

## Short description (132 char limit)

`Make a GST invoice or quote offline: CGST/SGST or IGST split, amount in words, UPI payment line, print to PDF. No account.`

## Full description

A GST invoice in two minutes, on any laptop, without an account.

Fill the client name and state, add your line items, and the tax does the right thing: CGST and SGST when the client is in your state, IGST when they are not. The amount in words, the round off and the UPI line at the bottom are the parts clients and accountants ask for, and they are generated for you.

WHAT IT DOES
- Line items with quantity, rate and GST rate: 0, 5, 12, 18, 28 percent
- Automatic CGST + SGST or IGST, chosen from your state code and the client's
- Amount in words in the Indian crore-lakh format
- Round off shown as its own line, so totals always agree
- UPI ID printed on the invoice with a upi://pay link carrying the exact amount
- Saved business profile and clients, so the next invoice takes seconds
- Print to PDF with a clean A4 layout, no page furniture
- Quotations use the same screen, marked as a quote instead of a tax invoice

FREE AND PRO
- Free: 5 documents a month, all the tax logic
- Pro: unlimited documents, quotations, your own invoice prefix, a logo and CSV export

PRIVACY
Everything stays in your browser's local storage. There is no login, no cloud backup, no analytics and no third-party script. The only network call the extension can make is the licence check against Gumroad, and that happens at most once a week.

## Permission justification (Chrome review)

| Permission | Why |
| --- | --- |
| `storage` | Saves your business profile, clients and documents locally |
| `host_permissions: https://api.gumroad.com/*` | Verifies a Pro licence key. No page content is sent |

No `tabs`, no `scripting`, no content scripts, no remote code.

## Reviewer test steps

1. Load the zip as unpacked, click the toolbar icon.
2. Click "Open the maker". Fill "From" with GSTIN `07ABCDE1234F1Z5`, "To" state `27`.
3. Add an item: 2 x 5000 at 18 percent. Confirm the totals block shows IGST 1800 and grand total 11800.
4. Change the client state to `07`. Confirm it switches to CGST 900 + SGST 900.
5. Press "Print". Confirm the page previews as an A4 invoice with the amount in words.

## Screenshots to capture

1. The maker with a filled invoice (hero)
2. Intra-state totals showing CGST/SGST
3. Inter-state totals showing IGST
4. Print preview on A4
5. Popup with the document count and the Pro field

## Pricing

- Free tier as above
- Pro: monthly and yearly licence on Gumroad, key verified weekly, offline grace of 7 days
