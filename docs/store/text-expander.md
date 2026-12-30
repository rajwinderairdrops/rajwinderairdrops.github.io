# Store listing — Text Expander

Package: `public/extensions/e/text-expander/text-expander-1.0.0.zip`

- Display name: `Text Expander — snippets anywhere`
- Category: Productivity
- Language: English, Hindi

## Short description (132 char limit)

`Type a trigger like ;addr in Gmail, WhatsApp Web or any form and your full text appears. Snippets stay on your device.`

## Full description

Stop retyping the same paragraph.

Set a trigger once, then type it anywhere you type: `;addr` becomes your full address, `;bank` becomes the account details, `;dispatch` becomes the delivery message with tracking. Press space and the trigger is replaced in place.

WHERE IT WORKS
Gmail, Google Docs, WhatsApp Web, Slack, LinkedIn, Shopify, Zoho, Tally web, support desks and plain HTML forms. Anything with a text box: input fields, textareas and rich editors such as Gmail's compose window.

HOW IT WORKS
1. Click the extension, add a trigger and its replacement text
2. Type the trigger in any field and press space, tab or enter
3. The trigger disappears, your text appears, the cursor lands at the end

Also in the box: search across snippets, edit or delete in one click, and an import box that accepts a pasted spreadsheet column (`trigger<TAB>text`). Pro adds unlimited snippets, import and export, and folders.

PRIVACY
Snippets are stored in this browser only. The extension reads a few characters before your cursor when you press space, compares them with your trigger list, and does nothing else. No page content is stored, no keystroke is logged, nothing is uploaded.

## Permission justification (Chrome review)

| Permission | Why |
| --- | --- |
| `storage` | Keeps your snippets in local storage |
| `host_permissions: https://api.gumroad.com/*` | Verifies the optional Pro licence |
| Content script on `<all_urls>` | Expansion has to run in whichever page you type in |

No clipboard access, no network calls except the weekly licence check, no remote code.

## Reviewer test steps

1. Load the zip, click the icon, add trigger `;addr` with the text `12 Nehru Road, Ludhiana 141001`.
2. Open any page with a text box (for example the extension popup is not enough: use `https://www.google.com` search box, or any form).
3. Type `;addr` and press space. Confirm the text is replaced and the caret sits after it.
4. Add a second snippet with a `/` prefix, confirm both prefixes work.
5. Type a trigger inside a word, for example `see;addr`, and confirm nothing is replaced.

## Screenshots to capture

1. Popup with three snippets listed
2. Expansion before/after in a Gmail compose window
3. Import box with a pasted list
4. Pro badge after activation

## Pricing

Free: 20 snippets. Pro: unlimited, import/export, folders. Licence on Gumroad, verified weekly.
