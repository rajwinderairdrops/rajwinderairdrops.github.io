# Human-touch status

Honest record of what has and has not happened to the 35 published articles.

## External humanizer: 0 of 35

No article has been through an external humanizer service. Not one.

Every free humanizer found requires one of: an account login, a CAPTCHA, a
per-use payment, or terms that prohibit automated access. This project does not
bypass CAPTCHAs, logins, paywalls or rate limits, so the step stopped there
rather than pretending it happened.

If a service is later chosen that permits this use, the import path is ready:

```bash
python3 pipeline/humanizer.py import <slug> data/humanizer_queue/results/<slug>.txt \
  --service "Service name"
```

The import refuses output that drops a number, link, heading or the primary
keyword, so a bad rewrite cannot silently damage an article.

## Local editorial pass

`python3 pipeline/humanizer.py --all --apply` runs a rule-based refinement and
records `completed_local`. It was evaluated and deliberately not kept as-is: its
main effect was re-serialising YAML frontmatter, which produced roughly 1,000
changed metadata lines across the 35 files for no editorial gain.

What was kept instead is a targeted edit pass:

- 27 articles had sentence-initial "It is" converted to "It's", because the
  formal construction was the most repetitive tic in the corpus (53 occurrences).
- One instance of "robust" replaced with "solid".

Result: 81 lines changed across 27 articles, all in prose.

## What was measured

| Metric | Result |
|---|---|
| AI cliché phrases across 35 articles | 1 hit before the fix, 0 after |
| Sentences | 2,456 |
| Mean sentence length | 16.2 words |
| Standard deviation | 16.1 (high variance — rhythm varies) |
| Short sentences under 8 words | 16.6% |
| Long sentences over 30 words | 5.1% |
| Duplicate sentences across the site | only internal-link lines |

The cliché scan covers: delve, in today's fast-paced, it is important to note,
unlock, elevate, seamless, game-chang, revolutioniz, in conclusion, furthermore,
moreover, navigate the, landscape of, tapestry, testament to, dive into,
in the realm, ever-evolving, robust, leverage, cutting-edge, embark,
multifaceted, holistic, paradigm.

## Prose texture pass (newest 5 articles)

The five newest articles leaned on a bold-lead bullet format for 16-18 items each,
which reads as a template even when the content is good. Sections were rewritten
as flowing paragraphs, keeping every fact:

| Article | Bold leads before | after |
|---|---|---|
| how-to-store-kitchen-knives | 18 | 12 |
| stainless-steel-vs-carbon-steel-pan | 16 | 11 |
| how-to-choose-a-cutting-board | 18 | 11 |

Tables and short lists were kept where a table is genuinely the clearest format.
The aim is varied texture across a page - prose, table, list - rather than one
format repeated until the page looks machine-filled.

## Queue

`data/humanizer_queue/` holds one `.input.txt` per article, ready to paste.
`data/humanizer_queue/results/` is where output goes before import.

## What this does not claim

This is not an AI-detector evasion exercise, and no claim is made that the text
reads as human-authored. The goal is that a reader finds it useful and natural.
