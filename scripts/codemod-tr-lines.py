"""Enveloppe dans tr() les textes JSX seuls sur leur ligne (entre une balise et la suivante)."""
import json, re, sys
LINE = re.compile(r"^(\s+)([^<>{}=;`]*[A-Za-zÀ-ÿ][^<>{}=;`]*?)\s*$")
for p in sys.argv[1:]:
    L = open(p).read().split('\n'); ch = False
    for i in range(1, len(L) - 1):
        m = LINE.match(L[i])
        if not m: continue
        prev = next((L[j] for j in range(i - 1, -1, -1) if L[j].strip()), '')
        nxt = next((L[j] for j in range(i + 1, len(L)) if L[j].strip()), '')
        t = m.group(2).strip()
        if t.startswith(("//", "*", "import", "export", "return", "const ", "let ", "if ", "type ")) or t.endswith(",") or any(c in t for c in "?()|&"): continue
        if not prev.rstrip().endswith('>') or not nxt.lstrip().startswith(('<', '{')): continue
        L[i] = m.group(1) + '{tr(' + json.dumps(t, ensure_ascii=False) + ')}'; ch = True
    if ch:
        s = '\n'.join(L)
        if not re.search(r"import \{[^}]*\btr\b[^}]*\} from '@/lib/tr'", s):
            ls = s.split('\n'); k = next(i for i, l in enumerate(ls) if l.startswith('import ')); ls.insert(k, "import { tr } from '@/lib/tr';"); s = '\n'.join(ls)
        open(p, 'w').write(s); print('mod', p)
