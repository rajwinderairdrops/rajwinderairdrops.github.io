# Store listing — Text Expander

Package: `public/extensions/e/text-expander/text-expander-1.0.0.zip`
Same archive for Edge Add-ons, Opera and Firefox AMO. The extension is free with no paid tier, so there is
no licence key, no trial countdown and no purchase link anywhere in the package.

- Display name (45 char limit): `Text Expander — snippets anywhere`
- Category: Productivity
- Language: English (India)
- Price: free

## Short description (132 char limit)

`Type a short trigger like ;addr in Gmail, WhatsApp Web or any form and it becomes your full address or reply. Stored on your device, no account.`

## Full description

- Type ;trigger and press space: the snippet replaces it in place
- Works in Gmail, WhatsApp Web, Google Docs, CRMs and every form, including rich text editors
- Any prefix you like: ;addr, /bank, :thanks
- Search, edit and delete snippets in the popup, and import a list from a spreadsheet
- A per-site switch turns expansion off where you do not want it
- Unlimited snippets, import and export, folders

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
| `storage` | Keeps your snippets and the per-site switches on your device |
| `host_permissions: all sites` | Needed to notice a trigger and replace it inside the page you are typing in. Text is read only at the moment you type a trigger |

No remote code, no `eval`, no inline handlers, no CDN script.

## Reviewer test steps

1. Load the zip as unpacked, click the toolbar icon and add a snippet: trigger ;addr, body your address.
2. Open any page with a text box, type ;addr and press space.
3. Confirm the trigger is replaced by the body and that Ctrl+Z restores the trigger.
4. Type ;addr inside a password field and confirm nothing happens.
5. In the popup, add ;addr for one site to the blocked list and confirm it no longer expands there.

## Screenshots to capture

1. Popup with a few snippets
2. Before and after in a Gmail compose box
3. The per-site switch list
4. Import from CSV
5. Folders in the popup

Capture at 1280x800, one per step above, with the real extension UI and no marketing text baked in.
