#!/usr/bin/env python3
"""Do the tests bite? Each edit to dissections.js goes on its own scratch copy, and `node test.js` must turn red there.

Usage (a full offline suite per edit, so run it under the suite lock):
  python3 scripts/mutation-check.py edits.json
edits.json: [["short name", "text in dissections.js", "wrong text"], ...]
An unchanged copy must stay green. Exit 0 only if every edit is caught. The repo itself is never edited.
"""
import json, pathlib, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parent.parent


def run(base, i, name, old, new):
    copy = base / str(i)
    shutil.copytree(ROOT, copy, ignore=shutil.ignore_patterns('.git', '.claude', 'node_modules'))
    if old:
        p = copy / 'dissections.js'
        s = p.read_text(encoding='utf8')
        if old not in s:
            return False, f'BAD   {name}: text not found, nothing was tested'
        p.write_text(s.replace(old, new, 1), encoding='utf8')
    r = subprocess.run(['node', 'test.js'], cwd=copy, capture_output=True, text=True, timeout=300)
    fails = [x for x in (r.stdout + r.stderr).splitlines() if x.startswith('FAIL')]
    good = bool(fails) if old else r.returncode == 0
    return good, f"{'ok   ' if good else 'BAD  '} {name}: exit {r.returncode}, {len(fails)} red" + (f'; {fails[0][:140]}' if fails else '')


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    edits = [['unchanged copy', '', '']] + json.loads(pathlib.Path(sys.argv[1]).read_text(encoding='utf8'))
    if len(edits) < 2 or any(len(e) != 3 or not e[1] for e in edits[1:]):
        sys.exit('edits.json needs at least one [name, old, new], and old may not be empty')
    with tempfile.TemporaryDirectory() as t, ThreadPoolExecutor(4) as pool:
        out = list(pool.map(lambda a: run(pathlib.Path(t), a[0], *a[1]), enumerate(edits)))
    print('\n'.join(line for _, line in out))
    sys.exit(0 if all(good for good, _ in out) else 1)


if __name__ == '__main__':
    main()
