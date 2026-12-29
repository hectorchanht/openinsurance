---
created: 2026-12-29
class: drift
severity: high
source: .planning/audits/drift-2026-12-29.md
repo: hectorchanht/openinsurance
---

# Run the `--live` source re-reads on a schedule

The README says a changed law, regulation or table turns `--live` red until it is re-read. No workflow runs `--live`: `.github/workflows/test.yml` runs `node test.js` only, weekly and on push. A source can change and nobody hears about it until the 365-day clock.

Idea: a weekly job with a matrix of `node test.js --live --part=1/3`, `2/3`, `3/3`. GitHub runners may be refused by sites that answer this Mac, so first run it by hand (`workflow_dispatch`) and see which hosts refuse; a refusal must be named apart from a changed source.

## Done when
- A scheduled run exists and its last result is visible.
- A refused page and a changed source give different messages.
- README.en.md says where and when the re-read runs.
