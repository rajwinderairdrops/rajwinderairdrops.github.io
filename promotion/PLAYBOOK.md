# Traffic playbook

68 articles. 68 pins. 68 caption files. This is what to do with them, and what
to avoid.

## What this kit contains

```
promotion/pins/<slug>.png       1000x1500 vertical pin, ready to upload
promotion/captions/<slug>.md    copy for Pinterest, Instagram, X, Facebook,
                                Reddit, Quora and Medium
promotion/index.md              one table linking article -> pin -> copy
promotion/manifest.json         the same data for scripts or a CMS import
```

Regenerate after new articles with:

```bash
cd pipeline && python3 promo_kit.py
```

## The honest constraint

Nothing here posts automatically. Publishing to Pinterest, Reddit, Quora,
Facebook, Instagram, YouTube, Medium or X requires your logged-in account, and
each of those platforms forbids automated posting through unofficial channels.
Doing it anyway risks the account and, on Reddit especially, the domain.

So the split is: this kit does the writing and the artwork; you do the posting.
Twenty minutes a day covers it.

## Priority order

Not all platforms are equal for this niche. Ranked by realistic return:

| Priority | Platform | Why | Effort |
|---|---|---|---|
| 1 | Pinterest | Recipe and how-to content is native there; pins keep working for years | Low |
| 2 | Google | Already submitted; nothing to do but wait | None |
| 3 | Reddit | Real answers in the right subreddits bring steady referral traffic | Medium |
| 4 | Quora | Long-lived answers that rank in Google themselves | Medium |
| 5 | Facebook groups | High intent, but rules vary per group | Medium |
| 6 | YouTube Shorts | Best long-term reach; needs video | High |
| 7 | Medium | Canonical issues; use summaries with a link | Low |
| 8 | X / Instagram | Low referral value for this niche | Low |

Start at the top. Do not spread across eight platforms badly.

## Pinterest

The best fit for this content, and the pins are already made.

**Setup once:**
1. Create a business account (free) at pinterest.com/business/create
2. Claim your website: Settings -> Claimed accounts -> Website. Pinterest gives
   you an HTML tag or a DNS record. The HTML tag can be added to
   `site/lib/templates.mjs` next to the existing verification tags.
3. Create 5 boards matching the categories: Cast Iron, Carbon Steel Kettles and
   Pans, Knife Care, Buying Guides, Care and Repair.

**Per pin:**
- Upload `promotion/pins/<slug>.png`
- Title and description: copy from `promotion/captions/<slug>.md`
- Destination link: the article URL
- Board: the matching category

**Cadence:** 3-5 pins a day for the first month, then 2-3. Pinterest rewards
consistency over volume. Pin one article to two different boards rather than
pinning the same pin five times.

**Rules that matter:** no affiliate links in pins. Link to the article only. The
article may contain affiliate links, and it already discloses them.

## Reddit

The highest risk and the highest reward. Read this before posting.

**What gets you banned:** dropping links in your first post, posting the same
link across many subreddits, and posting articles that read like SEO content.

**What works:** answer a specific question, in your own words, with the useful
part first. Only link if someone asks or if the article genuinely goes deeper.

**Subreddits worth joining:** r/castiron, r/carbonsteel, r/knives,
r/chefknives, r/Cooking, r/AskCulinary, r/seriouseats, r/BuyItForLife

**Sequence:** spend two weeks answering questions with no links at all. Then,
when a question matches an article exactly, answer it fully in the comment and
add "I wrote this up in more detail here if it helps" at the end.

**Cadence:** one genuine comment a day beats one link post a week. Reddit
detects and penalises the second pattern.

## Quora

Lower risk than Reddit and the answers keep ranking in Google for years.

**Per answer:** pick a question that matches an article, answer it properly in
300-500 words with the real substance, then link at the end of the answer for
the full version with sources.

Copy from `captions/<slug>.md` is a starting point, not a finished answer.
Quora's own ranking favours answers that stand alone without the link.

**Cadence:** 3-5 answers a week. Quality over quantity — a single good answer
can send traffic for years.

## Facebook groups

Rules vary wildly and many ban links entirely. Read the group rules and the
last two weeks of posts before posting anything.

**Groups that fit:** cast iron cooking groups, home cooking groups, knife
enthusiast groups, country-specific cooking groups.

**Approach:** post the tip, not the link. "Here is why your seasoning flakes:
too much oil per coat — wipe it off as if you made a mistake." If someone asks
for the source, link then.

**Cadence:** one post a week per group at most, and never the same text twice.

## Instagram

Low referral traffic for this niche, but useful for building a following.

**Format:** carousel posts work well — pick the table from an article (for
example the grit comparison, or the pan-size table) and turn each row into a
slide. The pin images work as the cover.

**Link:** Instagram does not allow clickable captions. Use "link in bio" or a
free link-in-bio tool, and update it weekly.

**Cadence:** 3 posts a week. Reels reach further than static posts.

## YouTube Shorts

The highest ceiling and the highest effort. You do not need to show your face.

**Format:** 30-45 seconds. Show the thing being done — seasoning a pan, testing
a knife on paper, the water-drop test on a hot skillet. Text on screen for the
key point. Link the article in the description.

**Why it works:** a Short can reach tens of thousands of people with no
followers. It is the only platform on this list where that is true.

**Cadence:** one Short a week is enough to test. Do not start here.

## Medium

Medium has a canonical-link problem: republishing a full article can compete
with the original. Use the summary template from `captions/<slug>.md`, which
links back, and set the canonical URL if the option appears.

**Cadence:** one post a week, linking to 2-3 related articles.

## X / Instagram / Threads

Low value for cookware. Post the pin with the title and a link. Do not expect
much, and do not spend time here until the other platforms are running.

## Email

Once the newsletter form has an endpoint, a fortnightly email with one new
article and one refreshed old article is the highest-converting channel you
will ever own. It is also immune to algorithm changes.

## What not to do

- Do not buy traffic, use bots, or join engagement pods
- Do not post the same text to ten subreddits
- Do not put affiliate links on Pinterest, Reddit or Quora — link to the article
- Do not mass-message anyone
- Do not use clickbait titles the article does not deliver
- Do not build spam backlinks; one real mention beats a hundred directory links

## Realistic expectations

| Month | What to expect |
|---|---|
| 1 | Google indexing begins. Pinterest impressions start. Almost no traffic |
| 2-3 | First Google impressions and a few clicks. Reddit and Quora referrals |
| 3-6 | Pinterest starts contributing. Long-tail Google traffic builds |
| 6-12 | Compounding, if the content is genuinely useful |
| 12+ | Amazon commission, once the 3-sale qualification and traffic exist |

Anyone promising faster than this is selling something.

## A weekly routine that fits around a job

| Day | Task | Time |
|---|---|---|
| Mon | Pin 5 articles | 15 min |
| Tue | Answer 2 Quora questions | 20 min |
| Wed | One Reddit comment, no link | 10 min |
| Thu | Pin 5 articles | 15 min |
| Fri | One Medium summary | 15 min |
| Sat | One Facebook group post | 10 min |
| Sun | Check which pins and answers performed; do more of that | 15 min |

That is 100 minutes a week, spread out, and it compounds.
