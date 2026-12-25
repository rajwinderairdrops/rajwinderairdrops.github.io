---
title: "AIThinking: A Free ChatGPT Helper Extension for Chrome and Edge"
description: "A ChatGPT helper extension that puts a prompt library, a scratch pad and a timer beside the chat. What it does, what it never touches, how to install it."
slug: "aithinking-extension"
primary_keyword: "chatgpt helper extension"
category: "techniques"
tags: ["chatgpt", "browser extension", "productivity", "tools"]
author: "editorial-team"
published: 2026-12-25
updated: 2026-12-21
status: "published"
featured: false
affiliate: false
image_alt: "The AIThinking ChatGPT helper extension card open beside a ChatGPT conversation"
seo_title: "AIThinking: A Free ChatGPT Helper Extension for Chrome and Edge"
sources:
  - title: "Chrome for Developers — Declare permissions and warn users"
    url: "https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions"
  - title: "Microsoft Edge — Extension development documentation"
    url: "https://learn.microsoft.com/en-us/microsoft-edge/extensions-chromium/"
faq:
  - q: "Is AIThinking really free?"
    a: "Yes. A single sponsored banner inside the card pays for the store fees and hosting. There is no paid tier, no account and no trial."
  - q: "Does the extension see my ChatGPT conversations?"
    a: "No. The code that draws the card makes no network calls of its own. You can confirm it by opening developer tools, switching to the network tab, and watching while the card is open: the only requests are ChatGPT's own and the banner frame."
  - q: "Will a helper extension slow ChatGPT down?"
    a: "This one adds a small script that runs after the page has loaded, and a card that stays closed until you open it. That adds no measurable delay to the page."
  - q: "How do I remove the extension?"
    a: "Right-click the extension icon and choose Remove, or open the browser's extensions page and remove it there. Your scratch pad notes are deleted with it because they are stored in browser storage, not on a server."
  - q: "How do I remove the sponsored banner?"
    a: "Buy AIThinking Pro for $3 once, open the card and press I already bought. The banner stops and stays off. The free version keeps every feature; Pro only removes the ad."
  - q: "Does it work on the free ChatGPT plan?"
    a: "Yes. The extension does not know or care which plan you are on, because it never talks to an account system."
---

Most people using ChatGPT keep a second window open for everything the chat box does not do: a scratch pad for long error messages, a list of prompts they retype every week, a timer so they remember to stop. A good ChatGPT helper extension puts those in one place instead of in five browser tabs.

AIThinking is one of those. It sits as a small card beside the conversation, opens when you click the handle, and takes a few seconds to install.

## What the card actually does

Open it and there are four things:

- A prompt library with the ones people reuse: explain this code, find the bug, rewrite shorter, turn this into a table.
- A scratch pad that survives a page reload, so a long error message or a half-written brief does not disappear.
- A session timer, for the sessions that run longer than intended.
- One-click copy of the last answer as plain text, without markdown symbols.

The card sits on the right edge on a desktop screen and slides up from the bottom on a small laptop. It closes when you close it and does not reopen by itself.

## Why a card instead of a sidebar

A sidebar takes width from the conversation permanently. On a 13-inch laptop that is the difference between reading a long answer comfortably and scrolling sideways through it.

A card costs nothing when it is closed, which is most of the time. You open it to grab a prompt, then it is out of the way again.

There is also a practical reason. A sidebar has to be part of the page layout, and every time ChatGPT changes its layout a sidebar breaks. A card that floats above the page and anchors to the edge survives those changes better.

## What a ChatGPT helper extension should never do

Browser extensions have earned a bad reputation, and the ones that deserve it share a short list of behaviours. This one avoids all of them:

| Behaviour | AIThinking |
|---|---|
| Sends your prompts or answers to a server | No. No network calls of its own |
| Asks for email, phone or payment | No account exists |
| Injects ads into the page or opens pop-ups | No. One banner inside the card frame |
| Reads other tabs | No. Permission is limited to chatgpt.com |
| Runs in the background when closed | No. The card is the only surface |

One sponsored banner sits inside the card. That is how the extension stays free. It is a plain banner in an isolated frame, the same kind you see on a website, and it never covers the conversation.

If you would rather not see it, there is a paid switch: [AIThinking Pro costs $3, once, and removes the banner for good](https://tlatest.gumroad.com/l/raju). The free version keeps every feature; Pro only removes the ad.

## How to check the permissions yourself

You do not have to take any of this on trust. Chrome and Edge both show exactly what an extension asked for before you install it, and you can audit it afterwards.

1. Open `chrome://extensions` or `edge://extensions`.
2. Find the extension and click **Details**.
3. Read the **Permissions** line. If it says "Read and change your data on chatgpt.com", that is the whole scope.
4. Open developer tools on the ChatGPT tab, go to the Network tab, and leave the card open for a minute. Any request the extension made would appear there.

That is the check worth doing for any extension, not just this one. The Chrome extension documentation lists every permission an extension can request and what each one exposes, and it is worth skimming once so the warnings stop being invisible.

## Requirements and install

| Item | Detail |
|---|---|
| Browser | Chrome 110+ or Microsoft Edge 110+ |
| Account needed | No |
| Permissions | chatgpt.com only |
| Size | Under 200 KB |
| Price | Free |

1. Open the store listing: Chrome Web Store for Chrome, Edge Add-ons for Edge.
2. Press **Add to Chrome** or **Get**.
3. Accept the permission prompt.
4. Open chatgpt.com. The handle appears on the right edge.
5. Click once. The card opens and remembers its position.

Both stores carry the same build. If you switch browsers, install from the matching store rather than copying the folder.

## Privacy, in one paragraph

Your scratch pad lives in the browser's own extension storage on your machine. There is no server, no account system and no analytics that identify a person. The banner frame is isolated from the page, so it cannot read the conversation. Uninstalling removes the notes with the extension.

If you want the longer version of how this site handles data, the [privacy page](/privacy/) covers the website side, and the [editorial policy](/editorial-policy/) explains how product pages like this one are written.

## Known limits

- It works on chatgpt.com. The desktop app is not supported.
- The interface is English only for now.
- Firefox is not supported yet.
- If ChatGPT changes its layout, the card can sit in the wrong place for a day or two until an update ships.

## When a helper extension is the wrong tool

If you only use ChatGPT twice a week, a second window does the same job and costs nothing.

If you work with long documents, a proper note app beside the browser is better than any scratch pad inside an extension.

The case for a card is narrow and specific: you use ChatGPT daily, you retype the same prompts, and you lose long pastes when the page reloads. That is the case it was built for.

For the rest of the toolkit on this site, the [start here page](/start-here/) lists the guides worth reading first.

<!-- interlink:start -->
## Keep reading

- [How to Sharpen Scissors at Home (Kitchen Shears Too)](/how-to-sharpen-scissors/)
- [Best Cutting Board for Knives: Wood, Plastic or Bamboo](/best-cutting-board-for-knives/)
- [Kitchen Knife Sets: What a Good One Contains and What It Does Not](/kitchen-knife-set/)
<!-- interlink:end -->

