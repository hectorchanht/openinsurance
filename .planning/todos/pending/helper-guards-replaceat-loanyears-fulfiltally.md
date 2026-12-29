---
created: 2026-12-29
class: bug
severity: low
source: .planning/audits/drift-2026-12-29.md
repo: hectorchanht/openinsurance
---

# Three pack helpers return nonsense at their edges

Latent: no published figure reaches them today. In `dissections.js`:
- `replaceAt` past the table end or at year 0 gives `short: NaN`.
- `loanYears` at a 0% rate gives `Infinity`.
- `fulfilTally` silently skips a decimal ratio such as `97.5%`.

## Done when
- Each helper refuses or handles the input.
- The three `known()` lines in `test.js` become `ok()`.
