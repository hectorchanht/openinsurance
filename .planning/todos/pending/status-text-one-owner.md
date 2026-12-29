---
created: 2026-12-29
class: drift
severity: medium
source: .planning/audits/drift-2026-12-29.md
repo: hectorchanht/openinsurance
---

# Release history is hand-kept in several places

README.en.md calls the page's STATUS section the single public status, then repeats it. STATUS (`L.k13` in `index.html`) is one paragraph of about 44,000 characters in English; the README.en.md Status line is another of about 26,000; the ROADMAP cards and README.md tell the same steps again. Every step edits all of them, and the copies already drift (see `readme-en-stale-lines`).

Idea: STATUS says what is live now and what is next, in a few lines; the ROADMAP cards keep the per-step record; the READMEs link to it.

## Done when
- One place holds the per-step record.
- STATUS is readable on a 390 px phone without scrolling through a wall of text.
- `test.js` checks the short form instead of the long one.
