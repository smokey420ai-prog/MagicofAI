# Any-card checkout (Dec 19, 2026)

Owner direction: users can pay with any card they like. PayPal and
Cash App were briefly considered the same day and then dropped by the
owner ("Never mind on PayPal then and cashapp") — Stripe-only stands.

## What changed
- Every Stripe Checkout Session (subscriptions $5/$10/$20/$50,
  credit packs, marketplace) now explicitly sets
  `payment_method_types = [card, link]`: any card (Visa, Mastercard,
  Amex, Discover, ...), Apple Pay / Google Pay ride on the card type
  automatically where the buyer is eligible, plus Link.
- Checkout copy on pricing, subscription manager, Buy Credits, and
  marketplace now says "Pay with any card you like ... plus Apple Pay /
  Google Pay / Link where available", with the no-refunds disclosure.
- No PayPal or Cash App code, copy, or env vars were shipped (draft
  work was removed before push). All existing keys untouched.

## Verification (no real charge)
- Live Stripe account: US, charges/payouts enabled, card_payments and
  link_payments capabilities active.
- Created and immediately expired three live Checkout Sessions —
  subscription (Starter price), credit pack (1,000), marketplace
  (price_data) — each returned `payment_method_types: [card, link]`,
  status open, then expired. No payment was completed.
- Money route unchanged: in-app/website checkout -> owner earnings
  pile (Stripe business account, daily settlement, business debit
  card, owner withdrawals with passkey approval). Owner free forever.
