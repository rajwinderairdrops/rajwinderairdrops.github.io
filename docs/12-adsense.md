# AdSense placements

Four reserved slots, all switched off until a publisher id exists. The site
builds and deploys identically whether they are on or off.

| Slot | Where it appears | Env var |
|---|---|---|
| `articleTop` | Articles, directly below the table of contents | `ADSENSE_SLOT_TOP` |
| `articleMid` | Articles, on the section boundary after the second H2 | `ADSENSE_SLOT_MID` |
| `articleEnd` | Articles, after the body and before the FAQ | `ADSENSE_SLOT_END` |
| `listing` | The `/articles/` archive, after the first row of cards | `ADSENSE_SLOT_LISTING` |

## Why the space is reserved

Every slot carries a `min-height` in pixels, so the browser lays the page out
with the ad's footprint already accounted for. When the ad arrives it fills that
box instead of pushing the article down. That is Cumulative Layout Shift, one of
the Core Web Vitals, and it is the usual reason a blog with ads starts losing
the speed score it had without them.

## Turning them on

Set `ADSENSE_CLIENT` to `ca-pub-...` plus a slot id for each placement you want.
The build then emits `ads.txt` automatically:

```
google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0
```

On GitHub, add these as repository variables so the Pages workflow picks them up:

```
gh variable set ADSENSE_CLIENT --body "ca-pub-XXXXXXXXXXXXXXXX"
gh variable set ADSENSE_SLOT_TOP --body "1234567890"
gh variable set ADSENSE_SLOT_MID --body "1234567891"
gh variable set ADSENSE_SLOT_END --body "1234567892"
```

Leave a slot unset and that placement does not render at all. There is no empty
box left behind.

## Reviewing the layout before approval

```bash
ADSENSE_PREVIEW=1 node site/build.mjs
```

That renders labelled placeholder boxes in the exact positions and heights the
real units will occupy. Useful for judging whether three ads break up an article
too much before you can see them.

## Placement reasoning

Three ads in a 1500-word article is the most that leaves the article readable.
The mid slot sits on a heading boundary rather than inside a paragraph, so the
reader never loses the thread of an argument. The end slot comes before the FAQ,
which is a natural stopping point.

Adsense policy matters here more than optimisation: no ad is labelled as a
recommendation, nothing sits adjacent to a gear link as if the two were related,
and the `Advertisement` label is visible on every unit.
