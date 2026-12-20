# Agent Workforce + Approval Buttons — Dec 20, 2026

James: update/upgrade/evolve brain+app+website; own Agent Team Workforce
doing everything (R&D, learning, coding updates/upgrades/evolving, bug/error
fixing, whatever needs done) without approval for low-risk work, wired
Approval Buttons for higher-risk, agents know what low risk is, workforce
helps run the app. Plus Nova Idea Agent and speech-to-speech per agent.
Free/cloud only, no paid, no refunds, Studio=everything, owner-only.

## Roster (11, owner-only, seeded + ongoing, run-now + brain-cycle cron 2h)
Builder, Tester/QA, Researcher, Designer, Release (existing role_keys),
Learning (memory banks), Ops/Health (key health+evals+bug sweep),
Promo (drafts only), Finance-watch (read-only, money_moved:false),
Support-drafts (internal only), Nova — Idea Agent (ranked ideas,
Approve=build, learns from choices).

## Low-risk policy (core/risk_policy.py, POLICY_TEXT in agent prompts)
LOW auto-do: research, learning, evals, health, drafts/proposals, copy
fixes, catalog/model updates, promo/support drafts, finance-watch, idea
generation, bug sweeps; bug fixes copy/catalog/additive/non-breaking
auto-apply only tests-passed + rollback-able + pre-approval window
(Dec 7 2026–Mar 7 2027).
APPROVAL always: spending, credentials, auth/billing/security/financial
code, deletion, publishing/posting, pricing, money movement, breaking
changes, deploys, code/upgrade apply, building unpicked ideas.
BLOCKED: secret access, .env/credential/owner-provisioning paths, refunds.
Unknown kinds fail closed to approval.

## Approval Buttons (execute on approve)
core/approvals.py dispatch: upgrade decide+apply, promo publish,
code-change staged release, workforce task run, idea -> Builder build
task + preference learning, bug_fix -> fix task, payout recorded only
(passkey path preserved, no money by button/voice), generic executed.
Reject discards + learns. Already-decided 409. Owner notifications on
new items + decisions. Owner page: what/who/why/risk/diff, big
Approve/Reject, history/audit.

## Bug sweep + voice
Tester+Ops sweep: eval suite, key health, route sanity, audit failures,
failed tasks, kill switch, support backlog, pending approvals; low-risk
fix tasks, higher-risk ApprovalItems, patches via upgrade proposals.
Talk per agent: AssemblyAI STT -> in-role reply -> ElevenLabs TTS
(browser fallbacks labelled), transcript saved, voice commands
status/run/approve-reject with confirmation; money/credentials refused.

## Verification
tests/test_workforce.py 10 passed; related existing 5 passed; tsc clean.
Live verification + first-run results recorded in parent report.
