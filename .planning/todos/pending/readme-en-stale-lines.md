---
created: 2026-12-29
class: docs
severity: low
source: .planning/audits/drift-2026-12-29.md
repo: hectorchanht/openinsurance
---

# README.en.md and README.md: stale or missing lines

- README.en.md line 15 says `dissections.js` has one dissection from each of steps 15 to 46; the pack runs to step 53.
- The Files lists leave out `scripts/mutation-check.py` (named only under step 48), `scripts/icons.mjs`, `scripts/dawn-chrome.mjs` with `dawn-chrome.json`, `.smoke/`, and the publish allowlist (`_routes.json`, `dawn-publish.json`, `functions/_middleware.js`).
- A new site file must be added to `_routes.json` or it answers 404 live. Neither README says so.
- README.en.md points to a "suite lock" that is not in this repo and is not explained.
- README.md says `node test.js` is offline, then that it downloads the Space module. It needs the network unless `DAWN_SPACE_FILE` is set.
- `--part=` and `--live32` to `--live53` are missing from the main `test.js` entry.

## Done when
- Each line above is corrected.
- The dissection count per step is dropped or computed, so it cannot go stale again.
