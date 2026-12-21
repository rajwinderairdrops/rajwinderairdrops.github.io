# Amazon Associates: getting to approved

## Where the account stands

| Fact | Value |
|---|---|
| Associate ID | `raju369blog-21` |
| Status | **Pending**, not approved |
| Requirement | Three qualified sales |
| Window | 180 days from application |
| If missed | Application and access withdrawn |

Full access to Associates Central is granted in the meantime, so links track
from the first click. Nothing is lost by publishing now; the clock is the only
thing that matters.

## What a qualified sale is

A purchase made by someone who arrived through one of our links, that ships,
and is not cancelled or returned inside the return window. Purchases made by the
account holder or their household do not count.

Ordering something yourself to seed the account does not work, and asking
friends to buy through the links puts the account at risk. Amazon treats
solicited or incentivised purchases as a violation, and a closed account is
worse than a lapsed application. The three sales have to come from readers.

## The only real lever: readers who are already shopping

A reader who lands on "what is carbon steel" buys nothing. A reader who lands on
"which carbon steel pan should I buy" is one click from a purchase. This site has
both kinds, so the promotion plan is not "post everything" — it is "post the
buying pages first".

Ranked by buying intent:

```bash
python3 pipeline/commercial_priority.py
```

Current top of that list:

| Score | Article | Why it converts |
|---|---|---|
| 10 | `cast-iron-skillet-sizes` | "Which size should I buy" — decision page |
| 9 | `best-whetstone-for-beginners` | Explicit buying list |
| 9 | `best-carbon-steel-pan` | Explicit buying list |
| 9 | `knife-sharpening-kit` | Kit assembly, multiple products per reader |
| 8 | `santoku-vs-gyuto` | Choice between two purchases |
| 8 | `best-carbon-steel-wok` | Explicit buying list |
| 8 | `chef-knife-bag` | Accessory with a clear job |
| 7 | `stainless-steel-vs-carbon-steel-pan` | Choice, then a purchase |
| 7 | `japanese-vs-western-knives` | Choice, then a purchase |
| 7 | `cutting-board-holder` | Small, cheap, low-hesitation item |

Each of these carries ten to fifteen affiliate links already.

## Plan

**Weeks 1 to 4 — get indexed and get the buying pages seen.**
Submit the sitemap in Search Console, request indexing for the ten articles above
first rather than for all ninety-seven. A site that gets its commercial pages
indexed in week one has a head start on the 180-day clock.

**Weeks 3 to 8 — Pinterest, aimed at those ten.**
The pin calendar covers all eighty-one articles across twenty-seven days. That is
fine for building a board, but the first pins should come from the ten above,
because Pinterest traffic arrives in a buying mood more often than search traffic
from an informational query.

**Weeks 4 to 12 — add the missing piece: a reason to buy now.**
Where an article compares two products, it should end with a clear "if you want
X, buy this one" line next to the gear block. Hedging loses the sale. This is
editorial work on the ten pages, not new content.

**Ongoing — watch the report, not the clicks.**
Associates Central reports orders separately from clicks. Clicks without orders
means the traffic is wrong; no clicks means the traffic is missing. They point to
different fixes, so check which one it is before changing anything.

## If the window is closing with one or two sales

Do not manufacture the last one. Instead, push the pages closest to a purchase —
the two cheapest items on the list above, `cutting-board-holder` and
`knife-sharpening-kit`. A reader buying a twenty-pound rack is likelier to
complete than one deciding between two hundred-pound pans.

## What we do not do

- No paid traffic
- No incentivised purchases
- No click exchanges or bot traffic
- No claims of approval before the dashboard says so
