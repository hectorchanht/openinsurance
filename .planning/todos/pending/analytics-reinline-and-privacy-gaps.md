---
created: 2026-12-29
class: drift
severity: medium
source: .planning/audits/drift-2026-12-29.md
repo: hectorchanht/openinsurance
---

# Inlined Dawn Analytics is 1.3.0; upstream is 1.5.0, and four privacy gaps are open

The comment in `index.html` says the module is inlined byte for byte from `hectorchanht/dawn-analytics`. It is two versions behind, and nothing here checks it. Upstream 1.5.0 still has the code behind gaps 1, 3 and 4, so fix those there first, then re-inline. Do not fork it here.
1. Opt-out made in another tab: this tab still sends `session_end`.
2. The comment promises an opt-out "in footer/settings"; the page has no such control.
3. `scrub()` can send short quoted text from a JSON parse error.
4. `scrub()` keeps grouped amounts such as `2,400,000`.

## Done when
- Gaps 1, 3 and 4 are fixed and tested in dawn-analytics.
- `index.html` carries the current module, and a check here fails when it falls behind.
- The page has an opt-out control, or the comment no longer claims one.
- The four analytics `known()` lines in `test.js` become `ok()`.
