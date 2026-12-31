# KDP product plan — 2 per format

Honest note first: I cannot see live KDP sales data, BSR history or keyword
volumes from this sandbox. What follows is built on durable category behaviour
and on what our own pipeline can actually produce at a quality worth selling.
Verify each pick before you spend a day on it (the check is listed with each one).

## The constraint that decides everything

| Format | KDP rules that matter | What it means for us |
|---|---|---|
| Kindle ebook | Reflowable text, no fixed page size, images cost delivery | Tracing pages make no sense as ebooks. Ebooks must be read-only content |
| Paperback | 24-828 pages, 8.5x11 fine | Our tracing books work now |
| Hardcover | **75 pages minimum** | Our 56-page book cannot ship as hardcover. Extend to 80+ pages first |
| Series | KDP Series Manager, one series, many books | Put every book under "My First Hindi Workbook" |

## Wave 1 — paperback (2)

### P1. Hindi Varnamala Tracing Book (built, ready)
- 56 pages, 8.5x11, 50 letters, word card, shape to colour, certificate
- Competition: many Hindi tracing books exist, but most are thin (25-30 pages)
  and have no English meaning on the page. Ours is longer and bilingual.
- Buyer: Indian parents, NRI parents in US/UK/Canada/Gulf
- Price: 8.99 USD / 399 INR
- Status: **done**, files in `products/out/kdp/`

### P2. Punjabi Gurmukhi Tracing Book (same engine, new font)
- Same layout, 41 Gurmukhi letters (ੳ to ੵ), Punjabi word + English meaning
- Why: Punjabi diaspora demand in Canada/UK/Australia is strong and the
  Gurmukhi tracing shelf is thinner than Hindi
- Extra work: one font (`Noto Sans Gurmukhi`), one letter table, nothing else
- Price: 8.99 USD / 399 INR
- Verify: search "gurmukhi tracing book" on Amazon.com, count results with
  fewer than 30 reviews; if under 20, the shelf is open

## Wave 2 — hardcover (2)

Hardcover needs 75+ pages, so both paperback titles get an extended edition:

### H1. Hindi Varnamala — Extended Edition (hardcover)
- Adds: numbers 1-20 tracing, 12 shape pages, 10 revision pages,
  a 4-page "write your own words" section → 84 pages
- Hardcover survives daily handling by a 4-year-old; parents pay more for it
- Price: 16.99 USD (hardcover royalty is thin; the print cost is close to $7)

### H2. Punjabi Gurmukhi — Extended Edition (hardcover)
- Same extension applied to P2

## Wave 3 — Kindle ebook (2)

Ebooks must be content that reads well on a phone:

### E1. My First 100 Hindi Words (Kindle)
- 100 everyday words, one per row: Devanagari, transliteration, English,
  and a short sentence in Hindi
- Fits the device, cheap to produce from our word tables, and it cross-sells
  the tracing books inside the back matter
- Price: 2.99 USD / 149 INR, 70% royalty band
- Verify: search "hindi words for kids" in Kindle Store, look at the top 5
  books' publication dates. If they are older than two years, the shelf is stale

### E2. Hindi Numbers and Shapes Workbook (Kindle, read-along)
- 1-20 numbers with counting objects described in text, plus 8 shapes
- Sold as a "read and count" book for bedtime, not a workbook
- Price: 2.99 USD / 149 INR

## What to do in what order

1. Publish P1 today (files are ready).
2. Build P2 (one font + one table, roughly an hour of my work).
3. Extend P1 to 84 pages, publish H1.
4. Extend P2, publish H2.
5. Write E1 and E2, publish as ebooks.
6. Add all six to the series "My First Hindi Workbook" so the books page
   links them to each other.

## Verification you must do yourself (5 minutes each)

1. Amazon search the exact niche phrase.
2. Count books on page one with fewer than 30 reviews.
3. Under 20 → publish. Over 100 with strong covers → pick a narrower slice
   (e.g. "Hindi tracing for 3 year olds" instead of "Hindi tracing").
4. Check the top 3 books' "Best Sellers Rank" on the product page. Under
   200,000 overall means the niche actually sells.
