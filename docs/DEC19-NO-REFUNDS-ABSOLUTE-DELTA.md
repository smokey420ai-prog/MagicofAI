# No refunds — absolute (Dec 19, 2026)

Owner direction: "We don't do refunds." The wire-everything build's
"credit refunds on cap/stub/failure" is removed/reversed.

- No refunds of money, credits, subscriptions, marketplace, themes,
  or anything paid, anywhere in app/website. No refund-request flow.
  `POST /finance/refunds` stays 403; financial core returns
  `refused_no_refund_policy`.
- Credits: charge only on success. Caps/balance are pre-checked
  (`credits.precheck`); maker charge is deferred until the creation
  row saves; gateway charges only after a real provider succeeds
  (stub/failure never charged); voice charges only when real audio
  is produced; crypto agent run charges only after success.
  `credits.refund/refund_pending/refund_since` deleted — no
  credit-back path exists. Completed charges are final.
- Copy aligned: Terms, /legal/refunds (credits sentence added),
  pricing, checkout, marketplace, Buy Credits, business services
  ("Full refund before work starts" removed), brain/finance hints.
  Legacy refund tables remain accounting history only.
