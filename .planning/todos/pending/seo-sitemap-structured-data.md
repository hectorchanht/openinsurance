---
created: 2026-12-29
class: seo
severity: low
source: .planning/audits/drift-2026-12-29.md
repo: hectorchanht/openinsurance
---

# No sitemap and no structured data

`/sitemap.xml` answers 404 and `index.html` has no JSON-LD. The fleet consistency template asks for both on a public page. The 57 dissections are `#d-` anchors on one URL, so a sitemap would list one page today; whether each dissection should have its own URL is a product decision.

## Done when
- `sitemap.xml` is served (add it to `_routes.json`) and named in robots.txt.
- `index.html` has valid structured data that makes no claim of professional review.
