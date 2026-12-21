# Launch checklist

Per product. Tick each box only when it is actually true — this list exists to stop
"launched" from meaning "I made a page".

## Before you build the payment flow

- [ ] Product does one thing well enough that a stranger would pay for it
- [ ] Free tier is defined and genuinely useful
- [ ] The paid features are the ones people actually ask for
- [ ] You know your monthly cost and therefore your break-even customer count

## Billing

- [ ] Provider chosen using `research/01-billing-india.md`, not by habit
- [ ] Account verified (KYC/identity) — payouts do not work until this passes
- [ ] Test-mode purchase completed end to end
- [ ] Real low-value purchase completed with your own card, then refunded
- [ ] Webhook endpoint reachable over HTTPS from the provider's dashboard
- [ ] Webhook secret set and stored in the host's secret manager, not the repo
- [ ] Duplicate webhook delivery does not double-grant (replay the event and check)
- [ ] Failed payment path tested (declined card → `past_due` → grace → expiry)
- [ ] Cancellation tested: access continues until period end, then stops
- [ ] Refund tested: access revoked
- [ ] Restore purchase works (mobile) or licence re-download works (desktop)
- [ ] Recurring mandate compliant with RBI rules if selling to Indian customers

## Product page

- [ ] One sentence saying what it does and for whom
- [ ] 5–7 screenshots of the real product, consistent size
- [ ] A 30–60 second demo of the core action
- [ ] Pricing table with the free tier visible
- [ ] FAQ: refunds, updates, platform support, licence terms
- [ ] Privacy policy and licence/EULA linked
- [ ] A support address a human answers
- [ ] Page loads under 2 seconds on a phone

## Security

- [ ] No secrets in the repository or the client bundle (`git log -p | grep -i secret`)
- [ ] Private licence key stored in the host's secret manager
- [ ] Admin endpoints require authentication
- [ ] Rate limiting on webhook and checkout endpoints
- [ ] Backups of the subscription store
- [ ] Tested: tampered licence is rejected, wrong webhook signature is rejected

## Marketplace listings

- [ ] Platform eligibility checked for an India-based seller
- [ ] Fees understood and accepted
- [ ] Listing copy written fresh for each platform (not copy-pasted)
- [ ] Screenshots meet the platform's exact size requirements
- [ ] Store-specific requirements met (privacy policy URL, age rating, category)
- [ ] Submission reviewed by you before publishing
- [ ] Approval status tracked; rejection reasons recorded and fixed

## After launch

- [ ] Analytics on the product page (visits, checkout starts, purchases)
- [ ] Revenue per provider tracked somewhere you will actually look
- [ ] Refund and chargeback emails reach you
- [ ] A weekly check that webhooks are still arriving
- [ ] A plan for what happens if a provider suspends the account (export customers first)

## Things never to do

- Buy reviews, ratings, or "users".
- List the same product on many platforms with identical copy.
- Claim a launch, feature, or customer that did not exist.
- Enable auto-renewal before cancellation is tested.
- Leave the free tier so generous that nobody converts, or so tight that nobody stays.
