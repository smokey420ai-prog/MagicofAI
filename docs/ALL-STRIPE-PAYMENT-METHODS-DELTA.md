# All Stripe payment methods — Dec 19, 2026

Owner direction: "Keep cash app on there and all payments that come
whit stripe" (supersedes the earlier same-day "never mind on PayPal
then and cashapp" for Cash App; PayPal remains unavailable, see below).

## How checkout works

Every paid purchase (subscriptions $5/$10/$20/$50, credit packs,
marketplace, anything paid in app+website) uses Stripe Managed
Payments Checkout with **no `payment_method_types` restriction** —
Managed Payments rejects that parameter and presents every payment
method Stripe offers that the buyer, location, currency, and purchase
mode (recurring vs one-time) are eligible for. Tax (Managed Payments
calculates/collects/remits), no-refunds policy, owner free forever,
and all keys are unchanged.

## Enabled on the Stripe account (verified via API Dec 19, 2026)

Both payment-method configurations on the account were switched on
for every available method via the Payment Method Configurations API
(display_preference=on). Available + on:

- Cards (any card), Apple Pay, Google Pay, Link
- **Cash App Pay** (`cashapp_payments` capability active)
- Klarna, Affirm, Afterpay/Clearpay (buy now, pay later)
- Amazon Pay, WeChat Pay
- US bank account / ACH (`us_bank_account`), Pay by Bank, ACSS Debit
- Bancontact, BLIK, EPS, MB WAY, Pix, Satispay

Capabilities active on the account include card, cashapp, klarna,
affirm, afterpay_clearpay, amazon_pay, us_bank_account_ach,
acss_debit, pay_by_bank, bancontact, blik, eps, mb_way, pix,
satispay, link. Cartes Bancaires is pending; Scalapay inactive.

## Verified live (no real charge)

Created and immediately expired live Checkout Sessions for
subscription, credit pack, and marketplace: all 200,
`managed_payments.enabled=true`,
`payment_method_types=['card', 'cashapp']` (Apple Pay / Google Pay /
Link ride on the card type at checkout; local methods such as Pix,
Bancontact, Kakao Pay, UPI appear for eligible buyer
locations/currencies under Managed Payments + Adaptive Pricing).
Sessions expired unpaid; no payment completed.

## Honest limits

- **PayPal is not available** on this US Stripe account
  (`paypal available=false` in both configurations; PayPal-via-Stripe
  is not offered to US Managed Payments merchants). Nothing to enable
  via API or Dashboard.
- Klarna and Cash App Afterpay under Managed Payments are off by
  default at Stripe's platform level and may need Stripe Support to
  opt the account into the "All local payment methods" configuration
  before they appear at Managed Payments checkout, even though the
  account configurations now have them on. Exact step for James:
  contact Stripe Support and ask to enable the "All local payment
  methods" configuration (Klarna + Cash App Afterpay) for Managed
  Payments. Affirm/ACH/Amazon Pay similarly only appear where Stripe
  Managed Payments presents them for the buyer/mode.
- Buy-now-pay-later and bank-debit methods generally don't support
  recurring subscriptions; Stripe shows each buyer only eligible
  methods per purchase.
- Checkout copy now reads: "Pay with any card, Cash App Pay, Apple
  Pay, Google Pay, Link, Klarna, Affirm, Afterpay, Amazon Pay, bank
  payment (ACH) and more — every payment option Stripe offers for
  your location and purchase is shown at checkout" on pricing,
  subscription manager, Buy Credits, and marketplace.

## All money to the same place

Owner direction: "And all money go to the some [same] place."
Every payment method — card, Cash App Pay, Klarna, Affirm, Afterpay,
Amazon Pay, bank/ACH, wallets, local methods — settles through the
one Stripe account to the owner earnings pile (Stripe business
account, daily settlement; business debit card spends from it;
withdrawals passkey-approved). No method routes anywhere else; there
is no second processor, account, or payout destination in checkout
code. The webhook now records the actual payment method used
(`payment_method`, `settles_to=owner_earnings_pile`) on every
credit-pack, marketplace, and subscription payment event, and the
earnings ledger entry description names the method (credit packs now
write a ledger entry too).
