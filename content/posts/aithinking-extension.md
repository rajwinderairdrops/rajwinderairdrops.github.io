---
title: "AIThinking: A Free ChatGPT Helper Extension for Chrome and Edge"
description: "A small extension that adds a helper card to ChatGPT, so you can keep working while the model writes. What it does, what it does not collect, and how to install it."
slug: "aithinking-extension"
primary_keyword: "chatgpt helper extension"
category: "techniques"
tags: ["chatgpt", "browser extension", "productivity", "tools"]
author: "editorial-team"
published: 2026-12-25
updated: 2026-12-25
status: "published"
featured: false
affiliate: false
---

Most people using ChatGPT keep a second window open for everything the chat box does not do: a scratch pad, a list of prompts, a timer so they remember to stop. AIThinking puts that into one small card that sits on top of the ChatGPT page and opens when you need it.

It is a browser extension for Chrome and Microsoft Edge. It takes a few seconds to install, asks for no account, and does not read your conversations.

## What the card does

Open the card and you get four things in one place:

- A prompt library with the ones people actually reuse: explain this code, find the bug, rewrite shorter, turn this into a table.
- A scratch pad that keeps your notes between sessions, so you can paste a long error message without losing it when the chat reloads.
- A session timer, for the people who forget to stop.
- A one-click copy of your last answer as clean text, without the markdown symbols.

The card sits on the right side of the page on desktop and slides up from the bottom on a laptop with a small screen. It closes when you close it. It does not reopen by itself.

## What it does not do

Worth being clear about, because browser extensions have earned a bad reputation:

- It does not send your chats anywhere. Nothing leaves your browser except the request ChatGPT itself makes.
- It does not ask for your email, phone number or payment details.
- It does not inject ads into the page, pop windows open, or change search results.
- It does not run in the background when the card is closed.

The extension contains a single sponsored banner inside the card. That is how it stays free. It is a plain banner, the same kind you see on a website, and it never covers the chat.

## Requirements

| Item | Detail |
|---|---|
| Browser | Chrome 110+ or Microsoft Edge 110+ |
| Account needed | No |
| Permissions | Access to chatgpt.com only |
| Size | Under 200 KB |
| Price | Free |

## How to install

1. Open the store listing for your browser (Chrome Web Store or Microsoft Edge Add-ons).
2. Press **Add to Chrome** or **Get**.
3. Confirm the permission prompt. The extension only asks for chatgpt.com.
4. Open chatgpt.com. The card handle appears on the right edge.
5. Click the handle once. The card opens and remembers its position next time.

If you use Edge, the same extension installs from the Edge Add-ons store. Both versions are the same build.

## Why a card instead of a sidebar

A sidebar takes width away from the conversation. On a 13-inch laptop that is the difference between reading comfortably and scrolling sideways. A card that opens over the page costs nothing when it is closed, which is most of the time.

## Privacy in one paragraph

The extension stores your scratch pad in your own browser storage. It has no server, no account system and no analytics that identify you. The sponsored banner is served by an advertising network inside an isolated frame; that frame cannot read the page you are on. Uninstalling the extension removes the stored notes with it.

## Known limits

- It works on chatgpt.com. It does not work on the desktop app.
- The card does not translate the interface. It is English only for now.
- Firefox is not supported yet.
- If ChatGPT changes its layout, the card may sit in the wrong place for a day or two until the extension updates.

## Questions people ask

**Is it really free?**
Yes. The single banner inside the card pays for the hosting and the store fees.

**Does it see my conversations?**
No. The code that draws the card has no network calls of its own. You can confirm this by watching the network tab in developer tools while the card is open.

**Will it slow ChatGPT down?**
It adds one small script that runs after the page has loaded. There is no measurable difference in load time.

**How do I remove it?**
Right-click the extension icon and choose Remove, or open your browser's extension page and remove it there. Your scratch pad notes are deleted at the same time.

**Does it work with the free plan?**
Yes. It does not care which plan you are on.
