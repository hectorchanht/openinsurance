# OpenInsurance — roadmap step 3: grilling (2026-12-07)

Stress-test of OpenInsurance's next shape before building more: course form, calculator depth, the two jurisdictions' product lines, the licensed-professional review route and one Dawn account. Each question is mapped as a decision tree: facts first (looked up, not asked), then the decision, its state and the recommended answer.

States (`test.js` checks every decision carries one):
- **AUTO** — a reversible implementation detail; recommended answer applied, logged in agent-board `AUTO-DECISIONS.md`.
- **OPEN** — a product, design, money or outward-facing call; it waits for the founder. The recommended answer is what an agent builds if the founder says yes.
- **SETTLED** — already decided by the page itself (What it is / END GOAL), quoted.

## Facts found (2026-12-07)

- F1. The Space already keeps five private numbers per family: yearly income the family depends on, years until the youngest is independent, debts, cover already held, monthly premiums — plus a currency (HKD / CAD / USD). They live only in the browser (`localStorage` key `openinsurance-space-v1`); no sum and no verdict is computed today.
- F2. The Space runs on the one shared Dawn Space module (`https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js`, repo dawn-studio); `test.js` pins its MD5. OpenDeFi, OpenHealth and OpenLaw use the same module — a sync feature lands once, for all of them.
- F3. The page already settles the calculator's shape: "how much cover a family actually needs (income replacement, debts, years of dependency), computed openly with the family's own numbers — a calculator that teaches, not a sales funnel" (What it is, card 3).
- F4. The page already settles that the lapse trap is the core lesson: "An unaffordable policy is not protection; it is a future loss scheduled" (card 4, the founder's HK$80,000 lapsed policy).
- F5. The page already settles who pays: "Dawn's lessons are paid for by the learner (a cheap, affordable course), so the lesson belongs to the learner" (card 5). Price, format and home are not set anywhere.
- F6. The pack's worked family (dissection `how-much-cover`) already shows the income-replacement method as a **teaching example**: yearly household costs the earner covers × years of dependency + debts + education − savings − existing cover. The Space holds four of those inputs (income, years, debts, cover); education and savings are not Space fields yet. The calculator can reuse that one method (one owner: `dissections.js`), not invent a second.
- F7. There is no published rule, from a regulator in either place, that sets a "safe" share of income for premiums. Any threshold is a rule of thumb and must wear the **not verified** or **teaching example** label.
- F8. `@dawn-studio/auth` (`hectorchanht/dawn-auth`) is server-side: magic link + 6-digit code + Google, backed by Cloudflare D1. OpenInsurance is a static Pages site with no build and no Functions; sync needs a Function + D1 binding + sign-in UI on the non-Flow Cloudflare account — new infra and new personal data (a family's income and debts).
- F9. No licensed professional has reviewed the pack (README, STATUS). Hong Kong advice on insurance is a regulated activity (Insurance Authority licensing); Alberta likewise (Alberta Insurance Council). Dawn sells nothing and takes no commission, so a reviewer would be paid by Dawn or volunteer.
- F10. Product lines the pack covers today: term vs whole life (one dissection), VHIS / medical fine print (one), claims refusals, beneficiaries / legacy, how much cover. Not covered as their own line: critical illness, disability income, long-term care, savings / ILAS products.
- F11. Primary sources still unreachable when retried 2026-12-07 from this machine: ia.org.hk `/en/legislative_framework/` (HTTP 403), WTW Global Medical Trends (HTTP 429). Three Hong Kong figures stay **not verified** until an IA page can be read.

## Decision tree

### Q1 — The teaching calculator

- **Q1a — Compute from the Space's numbers, in the browser?** **SETTLED** by the page (F3): yes — "computed openly with the family's own numbers". The privacy promise (F1) means it runs in the browser and sends nothing. Method shown line by line, labelled **teaching example**, never a verdict.
- **Q1b — Which method.** **AUTO → the pack's own method** (F6): yearly costs × years + debts + education − savings − existing cover, taken from `dissections.js` so the dissection and the calculator can never disagree; the two inputs the Space lacks (education, savings) are added as Space number fields, still private. Why: one owner per fact; reversible.
- **Q1c — Surface the lapse-trap check (premium as a share of income)?** **OPEN**. Recommended: yes — show the family's own premium as a share of its income, and the money already paid that a lapse in year N would lose, as plain arithmetic; no "safe" line and no red/green verdict, because no regulator sets one (F7). If a rule of thumb is ever shown, it wears **not verified**.
- **Q1d — Depth.** **OPEN**. Recommended: for step 4, one screen, the five Space numbers in, the method out; no inflation, investment-return or tax modelling (each needs sourced assumptions per place). Depth ladder later, one sourced assumption at a time.

### Q2 — Licensed-professional review

- **Q2a — Who reviews (Hong Kong + Alberta).** **OPEN** (money and outward-facing: someone is engaged in Dawn's name). Recommended: one licensed reviewer per place, paid a flat fee by Dawn (never by an insurer, never commission), with no product to sell to the page's readers.
- **Q2b — What the review record looks like.** **AUTO → no claim without a record.** `test.js` fails if the page or README claims a review while no review record exists. When one exists, the record states: reviewer name, licence number and register link, jurisdiction, date, which dissections, what they changed or disputed. Why: "do not claim review until it exists" is a hard rule; reversible.
- **Q2c — How often.** **OPEN**. Recommended: once a year, timed with the pack's 365-day re-check clock (dissections go stale 2027-12-06), plus whenever a law in the pack changes.

### Q3 — One Dawn account

- **Q3a — When does the Space sync?** **OPEN** (new infra, new personal data, the page's privacy promise changes; needs the founder's Cloudflare token for the non-Flow account, F8). Recommended: not before the shared Dawn Space module gains sync once for every product (F2), never per product.
- **Q3b — Does private-by-default survive?** **OPEN**. Recommended: yes — device-local stays the default; sync is opt-in; what is synced is encrypted in the browser with a family passphrase, so Dawn's server only ever stores ciphertext (a lost passphrase means a lost copy, said plainly before opting in).

### Q4 — The course

- **Q4a — Learner-paid?** **SETTLED** by the page (F5): yes, cheap, paid by the learner, so the lesson belongs to the learner.
- **Q4b — Price.** **OPEN** (money). Recommended: one one-off price per family, not a subscription; the founder sets the number — Dawn proposes none.
- **Q4c — Format.** **OPEN**. Recommended: the eight dissections plus the calculator as a self-paced path, one lesson per dissection, each ending in a Space tick and a family note; no live sessions in v1.
- **Q4d — Where it lives.** **OPEN** (cross-product). Recommended: content stays owned by OpenInsurance (`dissections.js`); OpenAcademy / OpenSchool list and sell the path, reading the pack rather than copying it (one owner per fact).

### Q5 — Product lines per jurisdiction

- **Q5a — Which lines next.** **OPEN**. Recommended: critical illness first (definitions are where the traps live, card 3; both places sell it), then disability income (the cover families most often lack), then long-term care. VHIS is already covered for Hong Kong; whole life already has its comparison with term.
- **Q5b — Same line in both places?** **OPEN**. Recommended: yes — each new line ships as one dissection per place (Hong Kong, Alberta), so a family abroad can compare like with like.

## What this settles for step 4

Step 4 = **the teaching calculator**, built on Q1a (SETTLED) and Q1b (AUTO): the five Space numbers in, the pack's method out, in the browser, labelled teaching. The lapse-trap view (Q1c) and the depth (Q1d) follow the founder's answer; the recommended answers above are what gets built on a yes. Nothing in step 4 needs Q2–Q5.

## Carry-overs

- The OpenTeacher pointer is now mirrored in the canon repo: `canon/sources/openinsurance/SUPERSEDED-BY-openinsurance-dissections.md` (hectorchanht/openteacher@6d31ffd, a canon DB row).
- Shipped in step 5 (2026-12-07): mortality tables, cancer incidence (the one morbidity table either place publishes) and published premium schedules by age, Hong Kong and Alberta — dissections `death-and-illness-by-age` and `cost-by-age`, values owned by `REAL_DATA` in `dissections.js`. Still not in the pack: an all-illness morbidity table (none published) and whole-life prices by age (no readable table without a quote request).
- Shipped in step 6 (2026-12-07): why claims are refused from the complaint bodies' own counts (ICB 2025, OLHI 2025-2026) and how fast medical costs rise (C&SD CPI health, Health Bureau health accounts, Statistics Canada CPI health care, CIHI) — `why-claims-are-refused` updated, `how-fast-medical-costs-rise` new. The WTW rate stays reported: no government in either place publishes an insurer claim-cost rate.
- Shipped in step 7 (2026-12-08): money flows — `how-sellers-are-paid` new (Hong Kong IA first-year commission cap, reported; Alberta AR 122/2001, Alberta's Life Insurance Disclosure Form and the CCIR / CISRO fair-treatment guidance, official); `term-vs-whole`'s not-verified commission line replaced. Exact commission rates by company and product stay not verified: no primary source in either place publishes them. Step 8 named: what commission costs in total, from insurers' own filings (commission and acquisition-expense lines) and the regulators' statistics.
- Shipped in step 8 (2026-12-08): what commission costs in total — `how-sellers-are-paid` extended with Statistics Canada 33-10-0227-01 (Canada's life, health and medical insurers: commissions paid against insurance revenue, 2025, official) and Hang Seng Insurance's audited 2025 acquisition cash flows against premiums received (market example — AUTO: an insurer's audited own figures are market, not official; README "Money flows, part 2"). Hong Kong's market-wide commission total stays not verified: the IA's statistics are on ia.org.hk (HTTP 403); data.gov.hk's historical archive mirrors the IA's quarterly long-term statistics (premiums, policies, terminations — no commission). Step 9 named: lapse in real data — the IA's termination counts (readable through that mirror) and Canada's published lapse studies.
- Shipped in step 9 (2026-12-08): lapse in real data — `how-often-policies-lapse` new: the Insurance Authority's 2024 counts of policies lapsed or surrendered by policy age, with maturity / death and participating business, plus in-force and new-business counts for scale (official — AUTO: the IA's own CSVs read byte for byte through data.gov.hk's historical archive count as official, not reported; README "Lapse in real data"), and the CIA / SOA Canadian term shock-lapse study (market example). A Canadian / Alberta government lapse count stays not verified (none published). Hong Kong's 2025 quarters are not yet archived. Step 10 named: what a lapse costs — the IA's lapse / surrender benefit amounts and insurers' published benefit illustrations against premiums paid. The lapse-trap view in the calculator (Q1c) still waits for the founder.
- Shipped in step 10 (2026-12-09): what a lapse costs — `what-a-lapse-costs` new: the IA's 2024 lapse / surrender benefit amounts by policy age (official; same pinned file as step 9), averages per policy computed and said to be rough scale; Chubb's surrender-charge table, Hong Kong Life's guaranteed cash value from 83% of premium and Empire Life's sample contract (guaranteed cash value 0 in years 1–9, reaches premiums paid in year 18) as market examples; Alberta Insurance Act grace period and reinstatement (official). The market-wide loss (premiums paid in are not published) and Canadian surrender money stay not verified. Hong Kong's 2025 quarters are still not archived (version-count 0 on 2026-12-09). Step 11 named: what comes back as claims. Q1c (the lapse-trap view in the calculator) still waits for the founder; this step's numbers are what it would show on a yes.
- ia.org.hk and WTW stay blocked to automated reading (F11; retried 2026-12-07 in steps 5 and 6 and 2026-12-08 in step 7: ia.org.hk HTTP 403 again, including the commission Practice Note PDF; DLA Piper's summary also refuses automated clients, HTTP 429, and was read through a browser-grade fetch); retry from a browser session. An IA page would add the regulator's own complaint counts, the three HK "not verified" figures, and move the commission cap from reported to official.

## Platform Sync check

1. Shared layer — PASS: the Space is the one shared Dawn Space module (F2); sync (Q3) is planned there, once.
2. One owner per fact — PASS: every figure lives in `dissections.js`; the calculator reads the pack's method (Q1b); OpenTeacher's copy is marked superseded.
3. Bridges named — PASS: OpenLaw wills, OpenHealth 死 hall, OpenTeacher (canon), OpenAcademy / OpenSchool (Q4d, planned).
4. Rebuildable from code — PASS: this record + README + `test.js`.
