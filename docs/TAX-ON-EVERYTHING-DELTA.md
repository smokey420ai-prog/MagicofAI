# Tax on everything — Dec 19, 2026

Owner direction: "And add tax on everything as well."

## What was wrong

Stripe Managed Payments (selected Dec 10, 2026 — Stripe handles
tax/fraud/disputes for +3.5%/transaction) was enabled on the account,
but every Checkout Session disabled it (`managed_payments[enabled]=false`)
because the products had no tax code, and no tax was charged anywhere.
Stripe Tax settings were active (tax_behavior=exclusive) but there are
zero tax registrations, so plain `automatic_tax` would have calculated
$0 and left collection/remittance on the owner.

## Fix

- Product tax codes set via Stripe API (verified 200):
  - Subscriptions (Starter/Creator/Pro/Studio products):
    `txcd_10103000` Software as a service (SaaS) — personal use.
  - Credit packs: `txcd_10000000` General — Electronically Supplied
    Services. Marketplace inline items carry the same code in
    `price_data[product_data][tax_code]`.
- Every Checkout Session (subscriptions, credit packs, marketplace —
  i.e. everything paid in app+website) now sends:
  - `managed_payments[enabled]=true` — Stripe is merchant of record;
    it calculates, collects, and remits sales tax/VAT by buyer
    location (`automatic_tax: enabled, liability: stripe`).
  - `billing_address_collection=required` (tax location),
    `tax_id_collection[enabled]=true`.
  - `invoice_creation[enabled]=true` on one-time payments so the
    invoice/receipt shows tax (subscription invoices already do).
  - No `payment_method_types` / `payment_method_configuration` —
    Managed Payments rejects both and controls methods itself: any
    card, Apple Pay, Google Pay, Link always on. No PayPal.
- Prices are tax-exclusive (account default): listed $5/$10/$20/$50,
  credit packs, and marketplace prices exclude tax; tax is added on
  top at checkout and shown before payment.
- Copy: pricing, subscription manager, Buy Credits, marketplace say
  prices exclude tax and tax is calculated at checkout by location;
  Terms state it; No-Refunds Policy gained a Taxes section — tax is
  part of the final sale, covered by no-refunds except where law
  requires otherwise.

## Known limitation — Cash App Pay

Managed Payments auto-enables local payment methods including Cash App
Pay (owner said "never mind on cashapp"). It cannot be pinned off via
API or Dashboard: Stripe support docs say Managed Payments payment
methods are not Dashboard-configurable; the owner must contact Stripe
Support and request the "No local payment methods" configuration
(cards/Apple Pay/Google Pay/Link stay on). Until then Cash App Pay may
appear as an extra option at checkout. Any-card checkout is unaffected.

## Verification (no real charge)

- Live create+expire sessions for subscription, credit pack, and
  marketplace: all 200, `managed_payments.enabled=true`,
  `automatic_tax.enabled=true, liability.type=stripe,
  status=requires_location_inputs` (buyer enters address at checkout,
  tax then calculated and shown before payment), billing address
  required, tax-id collection enabled. Sessions expired unpaid.
- Unit capture test: all three session builders send the tax payload,
  no payment_method_types. TypeScript clean.
- Owner free forever unchanged; all keys untouched; no PayPal.
