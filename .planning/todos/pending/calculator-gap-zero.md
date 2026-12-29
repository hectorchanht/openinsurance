---
created: 2026-12-29
class: bug
severity: medium
source: .planning/audits/drift-2026-12-29.md
repo: hectorchanht/openinsurance
---

# Calculator prints `HKD -0` when the gap is exactly 0

`calc.js` `renderHTML` has no `gap === 0` branch, so a family whose numbers balance reads that it holds "HKD -0 more" than counted, in EN and 繁中. First reported 2026-12-14; the report was never pushed.

## Done when
- A balanced family reads that its cover matches what the method counts.
- Both `known()` lines for it in `test.js` become `ok()`.
