# Yojana desk — daily report

**Date:** 2027-01-01
**Desk:** Hindi government-scheme (`/yojana/`)
**Published:** 5 articles
**PR:** #68 (squash-merged as `472580b`), CI `verify` green on both runs, Pages deploy green
**Live check:** all five URLs return HTTP 200 on https://rajwinderairdrops.github.io/ with the expected `<h1>`

## Published today

| Slug | Title | Words | Gate score | Primary sources |
|---|---|---|---|---|
| `vridhavastha-pension-kaise-le` | वृद्धावस्था पेंशन कैसे लें: कागज, कार्यालय और स्टेटस | 1620 | 100 | nsap.nic.in (FAQ, guidelines index, service menu), rural.nic.in, pgportal.gov.in |
| `vidhwa-pension-kaise-le` | विधवा पेंशन कैसे लें: उम्र, कागज और आवेदन की जगह | 1477 | 100 | nsap.nic.in (IGNWPS FAQ entries), rural.nic.in, pgportal.gov.in |
| `mgnrega-job-card-kaise-banaye` | मनरेगा जॉब कार्ड कैसे बनवाएं: कागज और समय-सीमा | 1530 | 100 | nrega.dord.gov.in (official MGNREGA FAQ), rural.nic.in |
| `pmsby-claim-kaise-kare` | PMSBY क्लेम कैसे करें: कागज, बैंक और 30 दिन | 1543 | 100 | financialservices.gov.in (PMSBY page), jansuraksha.gov.in Hindi claim form |
| `mudra-loan-kaise-le` | मुद्रा लोन कैसे लें: श्रेणी, कागज और बैंक की शर्त | 1334 | 100 | financialservices.gov.in (PMMY page), mudra.org.in, india.gov.in |

Gate: `python3 pipeline/quality_gate.py` PASS, 224 published posts, threshold 75, all five at 100.0.
Tests: `node site/build.mjs` built 224 posts; `python3 tests/test_site.py` 36734 checks, 0 failures.
Links: `python3 pipeline/check_links.py --internal` 583 internal links, 0 broken.
Interlink: `python3 pipeline/interlink.py` run before the gate; each new post carries 3-6 body links.

## How the facts were confirmed

Most Indian government portals geo-block this build environment, so "open the portal and read it" was done two ways, and this report says which:

- **Live and readable:** `financialservices.gov.in` PMSBY and PMMY pages (page footer: last updated 05.02.2026). Every figure in the PMSBY and Mudra pieces comes from these two pages.
- **Archived copies of the official pages:** `nsap.nic.in` FAQ and guidelines index (snapshot 2025-04-02), the MGNREGA portal and its FAQ PDF (snapshots 2021-11-30 and 2026-08-11), and the `jansuraksha.gov.in` Hindi PMSBY claim form (snapshot 2026-10-09). The live hosts answer `000` or `401` from here.
- **Nothing beyond what those pages say.** The pension pieces describe the route the portal documents (Gram Panchayat, municipality or block welfare office; online application, application tracking and payment tracking on the portal) and send the reader to the district office for the state's own amount, because the state sets it.

## What each article stops short of

- **Pension amounts.** The NSAP FAQ carries central-share figures, but they belong to the FAQ's own revision and states add their own. The articles say the amount is state-set and name the counter that confirms it. No rupee figure is printed.
- **Sanction timelines.** The NSAP FAQ gives none, so neither do the articles; they say the receipt is what the reader should leave with.
- **MGNREGA timelines are printed** because the FAQ prints them: verification within a fortnight, card within a fortnight of verification, five-year validity, wages weekly or within a fortnight of work, delay compensation beyond the 16th day of muster closure, grievance closed in 15 days. The compensation rate is not printed.
- **PMSBY figures are printed** because the department page prints them (₹20 premium, ₹2 lakh and ₹1 lakh cover, 1 June-31 May), with a line that they can change and the branch confirms them. The claim document list is quoted from the Hindi claim form, including the alternative proof for snake bite and fall cases.
- **Mudra bands are printed** because the department page prints them, including the 24.10.2024 condition on Tarun Plus. No interest rate, processing fee or turnaround is stated anywhere; the article tells the reader to get those in writing.

No hands-on testing, no testimonial, no invented quote, no emoji and none of the banned openers appear in any of the five.

## Intents already taken (checked before writing)

`ujjwala-gas-connection-kaise-le`, `jan-dhan-account-kaise-khole`, `epfo-passbook-kaise-dekhe`, `atal-pension-yojana-kaise-jude`, `pm-awas-yojana-status-kaise-dekhe`, `pm-kisan-status-check`, `pm-kisan-ekyc-kaise-kare`, `pm-fasal-bima-claim-kaise-kare`, `pmjjby-claim-kaise-kare`, `ayushman-card-kaise-banaye`, `eshram-card-kaise-banaye`, `nsp-scholarship-apply-kaise-kare`, `ration-card-me-naam-kaise-jode`, `rashan-card-jankari-kahan-dekhe`, `ek-rashtra-ek-rashan-card-kaise-kaam-karta-hai`, `aadhaar-me-naam-kaise-sudhare`, `aadhaar-me-pata-kaise-badle`, `aadhaar-me-janmtithi-kaise-sudhare`, `aadhaar-mobile-number-kaise-update-kare`, `aadhaar-biometric-lock-kaise-kare`, `voter-id-me-pata-kaise-badle`, `naya-voter-id-kaise-banaye`, `pan-me-naam-ya-pata-kaise-sudhare`, `jeevan-pramaan-life-certificate-kaise-le`, `digilocker-mein-dastavez-kaise-rakhe`, `bank-se-shikayat-kahan-kare`, `sukanya-samriddhi-account-kaise-khole`, `udyam-registration-kaise-kare`, `credit-score-kaise-sudharta-hai`.

Three boundaries were kept deliberately. Old-age and widow pension are two different counters, two different age bands and two different forms, so both were written; the widow piece carries the handover at 60 that the old-age piece only mentions. PMSBY is accident cover and PMJJBY is life cover, so the claim routes differ and the PMSBY piece points at the PMJJBY one. MGNREGA job card is the registration question; the wage-status question was left out so the two would not answer the same thing.

## Skipped topics and why

| Topic from the pool | Reason |
|---|---|
| Caste, income, domicile certificate | The service lives on state e-District portals with their own forms and fee tables. `edistrict.up.gov.in` did not resolve and no single official page describes the step list generally, so the article would have been guesswork. |
| Khatauni online, jamabandi nakal | `upbhulekh.gov.in` serves a JavaScript shell with no readable body, and the record format is state law. Nothing to confirm. |
| Ration card eKYC | `nfsa.gov.in` returned a server error page (500) and the state portals behind it were unreachable. |
| Birth certificate correction | `crsorgi.gov.in` did not resolve; correction is municipal law, not one national procedure. |
| Kisan credit card | `rbi.org.in` circular pages timed out and `agriwelfare.gov.in` returned 403. Bank-side steps could not be read from an official page. |
| Soil health card | `soilhealth.dac.gov.in` returned 403 and the only snapshot is from 2024. Mudra was picked instead on the same day. |
| PMEGP loan | `kviconline.gov.in` did not resolve. |
| CM helpline | Each state runs its own number and portal; no national page to confirm. |
| Farmer registry, bhu-aadhaar | Both sit inside JavaScript applications that could not be read end to end. |
| Post matric / minority scholarship | The NSP route is already published as `nsp-scholarship-apply-kaise-kare`; a second piece would cannibalise it. |
| Labour card | Covered in substance by the existing e-Shram article. |
| Aadhaar address change, voter ID address change, PAN correction, EPFO passbook, PM awas status, Ujjwala, Jan Dhan, PM Kisan, Atal Pension, Sukanya, PM Fasal Bima, PMJJBY | Already published; the intent is taken. |

## Notes for the next run

- The Jan Suraksha content lives in `JS/ENGLISH/<PAGE>.js`, not in the HTML. The form paths are in `JS/ENGLISH/FORMS-PMSBY.js` and `FORMS-PMJJBY.js`; the PDFs sit under `Files/PMSBY/<language>/ClaimForm.pdf` and `ApplicationForm.pdf`.
- Geo-block list from this environment: `nsap.nic.in`, `nrega.dord.gov.in` (401 JSON), `jansuraksha.gov.in`, `mudra.org.in`, `udyamimitra.in`, `services.india.gov.in`, `crsorgi.gov.in`, `pmjay.gov.in`, `pensionersportal.gov.in` — all `000` or `401`. `nrega.nic.in` now only redirects to the blocked host. Wayback snapshots are the workable route for these, and they must be dated in the report as done above.
- `soilhealth.dac.gov.in` and `agriwelfare.gov.in` answer 403 to a browser user agent; `nfsa.gov.in` answers 500. Do not read those as "page missing".
- Three older posts still have no body links outside their generated block: `aadhaar-biometric-lock-kaise-kare`, `aadhaar-me-naam-kaise-sudhare`, `aadhaar-mobile-number-kaise-update-kare`. `interlink.py --check` flags them. They pass the gate because the generated block supplies the links, but each is worth one hand-written link.
- `public/images/og/how-to-flatten-a-whetstone.png` is untracked in the repository; the previous knife post shipped without its OG image being committed.
- `npm ci` replaces the tracked `node_modules` symlink with a real directory. Restore it with `git checkout -- node_modules` before committing, or the diff carries a deletion.
