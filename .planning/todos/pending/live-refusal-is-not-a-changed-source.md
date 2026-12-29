---
created: 2026-12-29
class: drift
severity: high
source: .planning/audits/drift-2026-12-29.md
repo: hectorchanht/openinsurance
---

# `--live` reports a refused page as a changed source

On 2026-12-29 `--live` was red with nothing shown to have changed. `kings-printer.alberta.ca` answered HTTP 403 for all 23 Alberta PDFs the pack cites, and the steps that read it directly print `FAIL ... is the copy read (md5 null)` or `answers 200`. Reading the archived copies side by side also lost files that answer 200 one at a time.

The README already records this lesson twice: Bowtie's bot check (2026-12-25) is counted as refused, and later steps read the Internet Archive's copy. The older blocks (steps 7, 10, 14, 15, 16, 17) never got either fix. A check that is always red hides a real change.

Reuse: the `refusedPages` count added for Bowtie, and the archived-copy pins of steps 47 to 52. Pairs with `share-live-test-helpers`.

## Done when
- A 403, 429, 503 or empty download is counted as refused and names the host; it is never a FAIL, and never a pass.
- Steps that read the King's Printer directly use a pinned archived copy, dated on the source.
- `--live` is green, or red only for a source that changed.
