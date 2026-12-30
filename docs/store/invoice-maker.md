# Store listing — GST Invoice & Quote Maker

Package: `public/extensions/e/invoice-maker/invoice-maker-1.0.0.zip`
Same archive for Edge Add-ons, Opera and Firefox AMO. The extension is free with no paid tier, so there is
no licence key, no trial countdown and no purchase link anywhere in the package.

- Display name (45 char limit): `GST Invoice & Quote Maker`
- Category: Productivity
- Language: English (India)
- Price: free

## Short description (132 char limit)

`Make a GST invoice or quote offline: CGST/SGST or IGST split, amount in words, UPI payment line, print to PDF. No account.`

## Full description

- Line items with quantity, rate and GST rate (0, 5, 12, 18, 28)
- Automatic CGST + SGST or IGST from your state and the client's state code
- Amount in words in the Indian crore-lakh format, plus round off
- UPI ID printed on the invoice, with a scannable upi://pay link carrying the exact amount
- Saved clients and your business profile, so the second invoice takes thirty seconds
- Print to PDF with a clean A4 layout; quotations use the same screen
- Unlimited documents, a custom prefix, your logo and CSV export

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
| `storage` | Saves your business profile, clients and documents in your own browser |

No remote code, no `eval`, no inline handlers, no CDN script.

## Reviewer test steps

1. Load the zip as unpacked, click the toolbar icon, press 'Open the maker'.
2. Fill 'From' with GSTIN 07ABCDE1234F1Z5 and the client state 27.
3. Add an item: 2 x 5000 at 18 percent. Confirm IGST 1800 and a grand total of 11800.
4. Change the client state to 07 and confirm it switches to CGST 900 + SGST 900.
5. Press Print and confirm an A4 invoice preview with the amount in words.

## Screenshots to capture

1. The maker with a filled invoice
2. Intra-state totals showing CGST and SGST
3. Inter-state totals showing IGST
4. Print preview on A4
5. Popup with the saved document count

Capture at 1280x800, one per step above, with the real extension UI and no marketing text baked in.
