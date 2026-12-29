---
created: 2026-12-29
class: refactor
severity: medium
source: .planning/audits/drift-2026-12-29.md
repo: hectorchanht/openinsurance
---

# `test.js` copies its fetch and text helpers into every step

`test.js` holds about 35 copies of `flat`, in nine spellings, and about 37 `curlNN` functions, with matching `textNN` and `md5` lines. The dup sweep misses them because each copy is renamed. The copies differ: some decode `&amp;` or `&lsquo;` and some do not, so a lesson learned about one site (user agent, retries, parallel limits) stays in one step.

Reuse: one `liveRead` helper taking per-host options, and one `flat`. Move steps over a few at a time; the pinned words and MD5 values do not change.

## Done when
- One definition each of the fetch, `flat`, text and md5 helpers.
- Per-host rules live in one table.
- The offline pass count does not drop, and `--live` gives the same result before and after.
