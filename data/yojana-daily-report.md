# Yojana desk — daily report

**Date:** 2026-12-30
**Desk:** Hindi government-scheme (`/yojana/`)
**Published:** 5 articles
**PR:** #42 (squash-merged as `15b6e69`), CI `verify` green on both runs, Pages deploy green
**Live check:** all five URLs return HTTP 200 on https://rajwinderairdrops.github.io/ with the expected `<title>`, one `<h1>`, a correct canonical and JSON-LD; the featured image also returns 200

## Published today

| Slug | Title | Words | Gate score | Primary sources |
|---|---|---|---|---|
| `sukanya-samriddhi-account-kaise-khole` | सुकन्या समृद्धि खाता कैसे खोलें: कागज, जमा और नियम | 1604 | 100 | nsiindia.gov.in (scheme page, SSY Rules 2016), indiapost.gov.in |
| `pmjjby-claim-kaise-kare` | PMJJBY क्लेम कैसे करें: कागज, बैंक और नामांकन | 1393 | 100 | jansuraksha.gov.in (PMJJBY FAQ PDF, claim-cum-discharge form) |
| `ek-rashtra-ek-rashan-card-kaise-kaam-karta-hai` | एक राष्ट्र एक राशन कार्ड: दूसरे राज्य में राशन कैसे लें | 1413 | 100 | nfsa.gov.in (Mera Ration FAQ PDF, coverage page), impds.nic.in |
| `aadhaar-me-janmtithi-kaise-sudhare` | आधार में जन्मतिथि कैसे सुधारें: केंद्र, कागज और सीमा | 1373 | 100 | uidai.gov.in (enrolment and update FAQ, acceptable documents) |
| `naya-voter-id-kaise-banaye` | नया वोटर आईडी कैसे बनवाएं: Form 6 का पूरा तरीका | 1316 | 100 | voters.eci.gov.in (Form 6 guidelines PDF), eci.gov.in |

Gate: `python3 pipeline/quality_gate.py` PASS, 186 published posts, threshold 75.
Tests: `node site/build.mjs` built 186 posts; `python3 tests/test_site.py` 31070 checks, 0 failures.
Interlink: `python3 pipeline/interlink.py` rebuilt 5 blocks; each new post carries 6 internal links (3 written by hand, 3 generated).

## What each article stops short of

No article states a scheme date, instalment number, deadline or beneficiary count. Where a figure appears it is quoted from the rule or FAQ that carries it, and the reader is told to confirm the current figure at the counter:

- SSY: ₹250 opening deposit, ₹100 multiples, ₹1,000 minimum and ₹1.5 lakh ceiling per year, ₹50 default penalty, 15 years of deposits, 21-year maturity, 50 per cent withdrawal for higher education — all from SSY Rules 2016.
- PMJJBY: ₹2 lakh cover, ₹436 annual premium, age 18–50, one account, one claim, 30-day lien, "preferably within 30 days" on the claim form — all from the Jan Suraksha FAQ and the form itself.
- ONORC: 5 kg per person and 35 kg per AAY family, 75/50 per cent coverage, "about 30 states/UTs in the IMPDS matrix" — all from nfsa.gov.in.
- Aadhaar: one date-of-birth change in a lifetime, once for gender, twice for name, online service limited to address and documents — all from the UIDAI FAQ.
- Form 6: 4.5 × 3.5 cm photo, name in both languages, address proof in the name of applicant/parents/spouse, free speed-post EPIC, Section 31 penalty — all from the ECI guidelines PDF.

No hands-on testing, no testimonial and no invented quote appears in any of the five.

## Intents already taken (checked before writing)

`ujjwala-gas-connection-kaise-le`, `jan-dhan-account-kaise-khole`, `epfo-passbook-kaise-dekhe`, `atal-pension-yojana-kaise-jude`, `pm-awas-yojana-status-kaise-dekhe`, `pm-kisan-status-check`, `pm-kisan-ekyc-kaise-kare`, `pm-fasal-bima-claim-kaise-kare`, `ayushman-card-kaise-banaye`, `eshram-card-kaise-banaye`, `nsp-scholarship-apply-kaise-kare`, `ration-card-me-naam-kaise-jode`, `rashan-card-jankari-kahan-dekhe`, `aadhaar-me-naam-kaise-sudhare`, `aadhaar-me-pata-kaise-badle`, `aadhaar-mobile-number-kaise-update-kare`, `aadhaar-biometric-lock-kaise-kare`, `voter-id-me-pata-kaise-badle`, `pan-me-naam-ya-pata-kaise-sudhare`, `jeevan-pramaan-life-certificate-kaise-le`, `digilocker-mein-dastavez-kaise-rakhe`, `bank-se-shikayat-kahan-kare`.

Two boundaries were kept deliberately. Aadhaar date of birth is a different question from name, address and mobile, so it was written; the voter piece is new registration (Form 6), not the address change (Form 8) already published. The ration piece answers "another state", not "where do I see my card details", which the earlier post covers.

## Skipped topics and why

| Topic from the pool | Reason |
|---|---|
| MGNREGA job card, MGNREGA wage status | `nrega.dord.gov.in` returned 401 and `nregastrep.nic.in` did not resolve from this environment. The application and wage-slip steps could not be confirmed, so nothing was written. |
| Khatauni online, jamabandi nakal | `upbhulekh.gov.in` served a JavaScript shell with no readable body, and `bhulekh.up.nic.in` did not respond. The step list would have been guesswork. |
| PMSBY claim | Written topic was PMJJBY. A second claim-at-the-bank article on the same day would have repeated the same intent and cannibalised the first, so PMSBY was left for another day. |
| PM Fasal Bima claim | Already published as `pm-fasal-bima-claim-kaise-kare`; the intent is taken. |
| Old age pension, widow pension (NSAP) | `nsap.nic.in` did not resolve. No verified application route today. |
| Caste, income and domicile certificates | The service sits on state portals with different forms and fee tables; no single official page could be read that describes the step list generally. |
| Labour card | Covered in substance by the existing e-Shram article; a second piece would repeat it. |
| Kisan credit card, soil health card, mudra, PMEGP | `soilhealth.dac.gov.in` returned 403, `mudra.org.in` and `udyamimitra.in` did not resolve. Bank-side steps could not be confirmed. |
| Birth certificate correction | `crsorgi.gov.in` did not resolve; the correction route is state municipal law, not one national procedure. |
| PM KISAN eKYC, farmer registry, bhu-aadhaar | eKYC is already published; the farmer registry and bhu-aadhaar flows sit inside JavaScript applications that could not be read end to end. |
| One nation one ration card | Written today (see above), not skipped. |

## Notes for the next run

- The Jan Suraksha forms are not linked from the HTML page; the links live in `JS/ENGLISH/FORMS-PMJJBY.js`. Fetch that file to get the current claim-form paths.
- NSI pages and the Jan Suraksha portal return `000` to a bare `curl`. A normal browser User-Agent gets 200. Keep the UA in `check_links.py` when auditing these two domains, or they will look dead.
- SSY deposits stop at 15 years but the account matures at 21. Most reader confusion is that gap, so it is spelled out in the article.
- The interlink script rewrites blocks in older posts too. Those nine files were reverted so the PR carried only new content; the next run will rewrite them again.
