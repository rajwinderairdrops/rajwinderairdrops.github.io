# Amazon product links

Every article used to send readers to an Amazon search page. That works, and it
earns, but it asks the reader to choose again after they already read a
recommendation. A `/dp/` link goes straight to the thing the paragraph just
described.

## What runs

```bash
python3 pipeline/resolve_amazon.py                 # resolve every product query
python3 pipeline/resolve_amazon.py --retry         # retry anything not yet picked
python3 pipeline/resolve_amazon.py --validate      # drop picks that fail the strict check
node site/build.mjs
```

`data/affiliate-queries.json` lists each product query and how many articles use
it. `data/amazon-picks.json` is the audit trail: every candidate considered, the
ones rejected and why. `data/affiliate-links.json` holds what the build reads.

## What a pick has to clear

| Check | Bar |
|---|---|
| Rating | 4.0 or better |
| Rating count | 150 or more |
| Price | inside the band for that kind of item |
| Long words | every query word of six letters or more appears in the title |
| Brand | a brand named in the query appears in the title |
| Stock | the product page has a buy box |

The long-word and brand rules exist because the first run produced a grapeseed
oil article linking to olive oil, and a skillet article linking to a lid. A
topical match is not a match.

Price bands by product type:

| Kind | Band |
|---|---|
| Consumable (oil, cloth, pad) | ₹200 to ₹2000 |
| Small (rod, brush, mat, scraper) | ₹200 to ₹4000 |
| Tool (stone, thermometer, sharpener) | ₹400 to ₹9000 |
| Investment (knife, skillet, oven, board) | ₹1000 to ₹15000 |

## Current state

75 products resolved, covering 280 product links across 90 pages. The remaining
product queries keep their search link, which is the honest fallback: a search
page that always resolves beats a product page that might not, and it beats a
wrong product by a wide margin.

Manual rejections are recorded in `data/amazon-picks.json` with
`"status": "rejected manually"`. The five so far were a kadai sold as a wok lid,
a 26cm lid for a 30cm query, a stainless knob for a silicone query, an 8-inch lid
for a 26cm query, and an 18cm nakiri for a 16.5cm query.

## Re-running safely

The resolver is resumable: it skips anything already picked and writes after
every query, so an interrupted run loses nothing. Amazon serves a stripped page
to a request that does not look like a browser, which is why the headers in the
script are specific and why a retry pass is sometimes needed.

## Checking a link by hand

```bash
python3 pipeline/amazon_link.py <product-url-or-asin>
```

That prints the tagged link and, with `--key`, wires it to a query.
