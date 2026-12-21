# EarnKaro short links: what each one resolves to

Every link shared so far follows one shape:

```
<merchant>.in/<shareid>
  -> trackingv3.linkredirect.in/visitretailer/<store>?id=5873728&shareid=<shareid>
  -> merchant page
```

`id=5873728` is the EarnKaro user id. The `shareid` is minted per offer inside
the app, so it cannot be generated for an arbitrary product. That is why the
links have to be copied by hand.

## Resolved so far

| Short link | Retailer | Category | Usable here? |
|---|---|---|---|
| `fktr.in/PCx7rKn` | Flipkart | General store | Yes - exposed `affid=rohanpouri` and `affExtParam2=5873728`, now applied to every Flipkart search link |
| `myntr.it/CD2NqRQ` | Myntra | Fashion | No |
| `ajiio.in/lUyr5jq` | AJIO | Fashion | No |
| `bitli.in/1JCm9ds` | AGEasy | Senior care | No |
| `bitli.in/8meWNob` | Wondergifts | Gifting | No |
| `bitli.in/AcMf5W4` | Hamara Mall | Deals / cosmetics | No |
| `bitli.in/i8M0ill` | BOBCARD Eterna | Credit card | No |
| `bitli.in/YarqSCz` | IDFC First | Credit card | No |
| `bitli.in/boqzi76` | SBM ZET | Credit card | No |
| `bitli.in/cIWjU4P` | Axis Neo | Credit card | No |

| `bitli.in/7uFcC2y` | Art of Puja | Puja items | No |
| `bitli.in/Y5Tsxy1` | Kerala Ayurveda | Supplements | No |
| `bitli.in/9G8j6pc` | Hummel | Sportswear | No |
| `bitli.in/SPq0Pz1` | Sirona | Feminine hygiene | No |

Fourteen links, one usable. The credit-card offers are EarnKaro's highest-paying
category and worth real money, but they belong on a personal-finance site. On a
knife-care article they would be the clearest possible signal that the page is
written for a commission rather than a reader.

## Why the fashion and gifting links stay out

The site is cast iron, carbon steel, knife care and cutting boards. A Myntra or
AJIO link has nothing to buy that the article discussed, so a reader clicking it
lands on clothing. That is a bounce, and Google and AdSense both read an
off-topic outbound link as a quality problem. A link that earns nothing but
costs trust is worth less than no link.

## What is actually needed

Product-level links for cookware and knives:

1. Open the EarnKaro app or site
2. Search the product, for example `lodge cast iron skillet`
3. Open the product page, tap Share, copy the link
4. It resolves to a `visitproduct/...` URL rather than a store URL, which is the
   difference between a link that converts and a link that dumps the reader on a
   homepage

Or use `data/affiliate-links.json`, where the key is the product query used in
the article and the value is the tracked URL. One entry then applies to every
article that uses that product.

## Checking a link before pasting it

```bash
python3 pipeline/check_aff_link.py https://bitli.in/XXXXXXX
```

It prints the retailer, whether the link is a product, a deal card or a store
front page, and whether the retailer sells anything this site discusses. Worth
running before hunting for a share link: it saves the round trip.

A product link resolves to `visitproduct/...` without `Catcard` in the path.
That is the only kind that converts.
