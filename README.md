# OpenInsurance

OpenInsurance opens insurance with real data and truth: the only aim is your family's stability. Dawn sells no insurance and takes no commission — education, never advice, never sales.

Live: https://openinsurance.dawnstudio.app/

Status: the live page's STATUS section is the single public status. As of 2026-12-08: roadmap step 1 (seed content pack — the eight dissections) is done; step 2 (Space prototype) is live at `#space`; step 3 (grilling) is done — the record is `GRILLING.md` (live at `/GRILLING.md`); step 4 (the teaching calculator) is done, live at `#calculator`; step 5 (real data) is done — two dissections, `#d-death-and-illness-by-age` and `#d-cost-by-age`, Hong Kong and Alberta; step 6 (real data, part 2) is done — `#d-why-claims-are-refused` now carries the complaint bodies' own counts and `#d-how-fast-medical-costs-rise` the official medical-cost series; step 7 (money flows) is done — `#d-how-sellers-are-paid`, what the people selling insurance are paid, from the regulators' own rules; next is step 8 (money flows, part 2: what commission costs in total, from insurers' own filings and the regulators' statistics).

Founding brief: `openinsurance-idea-2026-11-21.md` in the Dawn workspace. Single static page, EN / 繁中 toggle, no build, no deps.

## Files
- `index.html` — the page. URL = state: `?lang=zh`, `#dissections`, `#d-<id>` deep links (scrolled to after render).
- `dissections.js` — the content pack (eight seed dissections + two real-data dissections from step 5 + one from step 6 + one from step 7): the one source of the published dissections, plus its rules and renderer, the one owner of the how-much-cover method (`coverGap`, `WORKED_FAMILY`), and the one owner of every table value the real-data dissections quote (`REAL_DATA`).
- `space.js` — the Space's config: a family ticks off each dissection, keeps notes and its own numbers. The Space itself is the shared Dawn Space module (`https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js`, repo dawn-studio, its rules owned by `lib/dawn-space/v1/dawn-space.test.js`); this file holds only OpenInsurance's storage key (`openinsurance-space-v1`, unchanged), number fields, bridges and strings. Rows come from `dissections.js` (no second copy); no network call, no analytics; download / load a JSON copy; forget wipes it. Bridges: OpenLaw wills (`#hk-will`, `#ab-will`), OpenHealth 死 hall (`#hall-si`).
- `calc.js` — the teaching calculator (roadmap step 4): reads the family's Space numbers on the page (parsed by the Space's own rules), works them through `OpenInsuranceDissections.coverGap` line by line, labelled teaching example. Holds no arithmetic, stores nothing, no network, no analytics.
- `GRILLING.md` — roadmap step 3: facts, decisions (AUTO / OPEN / SETTLED), what step 4 builds. test.js checks every decision carries a state and every OPEN a recommendation.
- `test.js` — `node test.js` (fetches the shared Dawn Space module and fails unless its MD5 equals the pin in `SHARED_MD5`; `DAWN_SPACE_FILE=<path>` uses a local copy instead) / `node test.js --live` (also checks the deployed files match the repo by MD5, and that the Space's bridge anchors exist on the live OpenLaw / OpenHealth sites). CI runs it on every push and weekly.

## Pack rules (test.js fails if any breaks)
- Every number wears one truth label: **official / primary** (government, law text, or the body itself stating its own rules), **market example** (a real product or quote; never a recommendation), **reported** (a primary figure read second-hand), **teaching example** (made-up numbers showing a method), **not verified** (common saying, no primary source).
- Prose carries no `%` / `HK$` / `US$` / `C$`; numbers live only in labelled figures.
- Official figures cite an official source; sources are https on an allow-listed host for their kind; no tracking or affiliate params; no sales language.
- Every dissection is in EN and 繁中 with the same number of points, is jurisdiction-labelled (General / Hong Kong / Alberta), and carries a `checked` date. Past 365 days it is not rendered and CI turns red.
- Every "not verified" figure is also listed, whole, in the page's "Not verified" block.

## Provenance and corrections
Drafted from OpenTeacher content pack v1 (`openteacher/source/content-packs/openinsurance/content-pack-v1.md`, md5 615b23a87e6d438bf674a304e23dcd0f), then re-checked against the live sources on 2026-12-06. Corrections:
- Whole vs term premium ratio: the draft's "6 to 18 times" (source LSM Insurance, which refuses automated reading) is replaced by Policygenius US quotes, rates as of 2024-10-01 — about 8 to 22 times for 20-year term, US$500,000.
- Insurance Complaints Bureau limit: HK$1,500,000 (ICB FAQ), plus the 6-month deadline and personal-policies-only scope.
- Alberta: creditor protection now cites Insurance Act s. 666 (designated beneficiary → not part of the estate, not subject to creditors; family-class designation → exempt from seizure). The draft's "irrevocable designation" route is not in s. 666 and was dropped. Two-year incontestability cites ss. 652–653. The Canada Life advisor blog source was replaced with the Act and FCAC.
- VHIS: renewal to 100, no lifetime limit, and the 0 / 25 / 50 / 100 phase-in for unknown pre-existing conditions are cited from the Standard Plan policy template.
- Medical inflation (10.3% 2024, 9.8% 2025 forecast) is labelled **reported**: WTW's own page refused automated reading, so it is cited via Alea.
- Hong Kong "two-year incontestable" and "beneficiary payout outside the estate" claims could not be cited from an HK statute or regulator page here, so they are labelled not verified.

No licensed professional has reviewed the pack yet.

## Real-data rules (roadmap step 5; test.js fails if any breaks)
- One owner: `REAL_DATA` in `dissections.js` holds each table value as the primary source published it (q(x), l(x), rates, prices) with its table id, period and read date (2026-12-07). Every figure's EN and 繁中 text must show those values; derived numbers (deaths per 100,000, how many alive at 40 die before 65, the 60-vs-30 price ratio) are computed by `per100k` / `dieBefore65` / the test from the block and named "computed by OpenInsurance".
- Sources, per place: **official** — Census and Statistics Department table 115-01021 (Hong Kong life tables 2025), Statistics Canada tables 13-10-0114-01 (Alberta life table 2022/2024) and 13-10-0111-01 (Alberta cancer incidence 2023), Hong Kong Cancer Registry (Hospital Authority, a statutory body; 2024 factsheet). **market example** — Bowtie's published premium schedules (yearly renewable, dated 4 Sep 2024; 20-year level, dated 7 Jul 2026) and PolicyMe's published 20-year term rates (Canada-wide, updated 3 Dec 2026; no Alberta-only table was readable). Prices are examples, never a recommendation.
- Said plainly, no number: neither place publishes an all-illness morbidity table (insurers' critical-illness tables are private); no seller checked publishes a readable whole-life price table without a quote request.
- `node test.js --live` re-reads the C&SD API and Statistics Canada's WDS API and fails if a quoted value moved; it also checks every step-5 source still answers (Statistics Canada's table viewer refuses automated clients, so its check is the WDS read).

## Real data, part 2 (roadmap step 6; test.js fails if any breaks)
- Same one owner: `REAL_DATA.icb`, `.olhi`, `.hkCpi`, `.hkDha`, `.abCpi`, `.cihi` (read 2026-12-07). Every value appears in its figure, EN and 繁中; changes are computed by `pctChange` and named "computed by OpenInsurance"; the complaint counts must add up the way the reports' own tables do.
- Why claims are refused — **official** (the complaint body counting its own cases): Insurance Complaints Bureau Annual Report 2025-2026 (447 claim complaints closed in 2025, by cause, policy type and outcome; its survey of member insurers gives a settlement rate close to 91%, said as the insurers' own figure, undefined, and the rest never called a refusal rate); OLHI 2026 Annual Report (486 complaints, year to 31 Mar 2026, Canada-wide, by product and company function — it does not count by cause, and Alberta is not split out). Said plainly, no number: an Alberta / Canada refusal rate, and the Insurance Authority's own counts (ia.org.hk refuses automated reading, HTTP 403).
- How fast medical costs rise — three measures, each **official** from its owner: price of care (C&SD table 510-60003, CPI health; Statistics Canada table 18-10-0005-01, Alberta CPI health care), total health spending (Health Bureau Domestic Health Accounts 2024/25, provisional; CIHI Health Expenditure Data in Brief 2026, Alberta per person, forecasts), and spending through insurance (DHA privately purchased insurance; CIHI private insurance per person, Canada-wide). The WTW medical-trend rate (10.3% 2024, 9.8% 2025 forecast) stays **reported**: it is insurers' claim cost per insured person, and no government in either place publishes that rate; every copy says so.
- `node test.js --live` re-reads C&SD 510-60003, the Statistics Canada WDS vectors and the Health Bureau's DHA CSVs, and pins the ICB, OLHI and CIHI PDFs by MD5 (a re-issued report turns it red until re-read).

## Money flows (roadmap step 7; test.js fails if any breaks)
- Same one owner: `REAL_DATA.hkSpread`, `.abPay`, `.abForm`, `.ccir` (read 2026-12-08). Every value appears in its figure, EN and 繁中; quotes are verbatim from the block.
- How the people selling insurance are paid (`how-sellers-are-paid`, Hong Kong + Alberta) — **reported**: the Insurance Authority's Practice Note on commission spreading for regular-premium participating policies (issued 30 Jul 2025, in force 1 Jan 2026: no more than 70% of total commission in the first policy year, the rest over at least 5 years), read through DLA Piper's summary because ia.org.hk refuses automated reading (HTTP 403). **official**: Alberta's Insurance Agents and Adjusters Regulation (AR 122/2001 s. 1(d) conflict of interest, s. 15(4) restricted-certificate holders must disclose that they are paid), Alberta's Life Insurance Disclosure Form (a replacement policy carries new costs, the agent's commission among them) and the CCIR / CISRO fair-treatment guidance (Sep 2018: pay and sales targets as conflicts of interest; disclosure must not put an unreasonable onus on the customer).
- `term-vs-whole`: the old not-verified line ("first-year commission on whole life is especially high") is replaced by the reported IA rule; exact commission rates by company and product are said once, as not verified, in `how-sellers-are-paid`, with what was searched (IA, AR 122/2001, Fair Practices Regulation AR 128/2001, CCIR / CISRO, the Alberta form).
- `node test.js --live` pins the Alberta regulation, the Alberta form and the CCIR guidance PDFs by MD5 (an amended regulation turns it red until re-read) and checks the DLA Piper page still answers (it refuses automated clients with HTTP 429; any other non-200 is a dead citation). When ia.org.hk can be read, the IA figure moves from reported to official.

## Space rules (test.js fails if any breaks)
- One source: `space.js` holds no dissection id or text; rows come from `OpenInsuranceDissections.live()`.
- Private: `space.js` makes no network call and has no analytics hook; the Space markup carries no `data-cta`.
- No silent loss: a malformed import is refused whole with a reason; entries for a dissection no longer published are kept and counted; blocked storage is detected and the page says so; a stored Space that cannot be read is never overwritten by the next tick (the page says so until the family loads a copy or forgets).
- One shared module: the page loads the Space from dawnstudio.app by URL (never a copy) and `test.js` pins its MD5; if it cannot load, the Space section says so.
- Not yet: one Dawn account (`@dawn-studio/auth`) to sync across devices — named, not built.

## Calculator rules (test.js fails if any breaks)
- One method: `coverGap` in `dissections.js` — yearly amount the family depends on × years + debts + education − savings − cover. The dissection's worked family (HK$8,300,000) must equal `coverGap(WORKED_FAMILY)`, every figure in its text included; `calc.js` shows whatever `coverGap` returns.
- One source of numbers: the six inputs are Space fields (`education`, `savings` added in step 4, storage key unchanged); a step-2 copy still loads.
- Never guessed: a blank, negative or garbage input stays blank, is named, and no total is shown. Overflow is said, never Infinity. More held than counted is said as arithmetic.
- Labelled **teaching example**, not advice, not a verdict; EN / 繁中; no network, no analytics hook, no `data-cta`.
- Not built (GRILLING Q1c / Q1d, OPEN — waits for the founder): the lapse-trap view (premium as a share of income) and any depth beyond one screen.
