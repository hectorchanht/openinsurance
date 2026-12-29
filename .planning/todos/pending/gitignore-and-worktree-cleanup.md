---
created: 2026-12-29
class: hygiene
severity: medium
source: .planning/audits/drift-2026-12-29.md
repo: hectorchanht/openinsurance
---

# No `.gitignore`; dozens of finished worktrees under `.claude/`

The repo has no `.gitignore`, so `.claude/` shows as untracked in the main checkout and one `git add -A` could stage it. It holds 45 worktrees (72 MB), most of finished steps. Tools that walk the folder read every copy: the dup sweep gave 1,936 clones from the main checkout and 10 from a clean worktree.

Removing worktrees deletes files: check each for uncommitted work and a live session first.

## Done when
- `.gitignore` covers `.claude/worktrees/`.
- Worktrees whose branch is in `main` and whose tree is clean are removed.
- The dup sweep gives the same count from the main checkout as from a clean one.
