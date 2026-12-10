"""Enveloppe les textes JSX collés à une expression : `}texte<`, `>texte{`, `}texte{`."""
import json, re, sys
BAD = set('()=;?&|`\'"$[]')
def ok(t):
    return re.search(r'[A-Za-zÀ-ÿ]{2,}', t) and not any(c in BAD for c in t) and not t.strip().startswith(('//', '*', ',', ':', '.')) and not re.search(r'[A-Za-z_]:', t)
PAT = re.compile(r'(?<![=\-])([>}])([^<>{}\n]+?)(?=[<{])')
for p in sys.argv[1:]:
    s = open(p).read(); out = []; ch = [False]
    for line in s.split('\n'):
        st = line.lstrip()
        if st.startswith(('import ', 'export type', 'type ', '//', '*', '/*')) or '`' in line or ('className=' in line and line.count('"') % 2):
            out.append(line); continue
        def rep(m):
            t = m.group(2)
            if not ok(t) or 'tr(' in t: return m.group(0)
            # ignorer les génériques et comparaisons TypeScript
            if m.group(1) == '}' and re.match(r'\s*(else|catch|finally|while)\b', t): return m.group(0)
            ch[0] = True
            return m.group(1) + '{tr(' + json.dumps(t, ensure_ascii=False) + ')}'
        out.append(PAT.sub(rep, line))
    if ch[0]:
        s = '\n'.join(out)
        if not re.search(r"import \{[^}]*\btr\b[^}]*\} from '@/lib/tr'", s):
            ls = s.split('\n'); k = next(i for i, l in enumerate(ls) if l.startswith('import ')); ls.insert(k, "import { tr } from '@/lib/tr';"); s = '\n'.join(ls)
        open(p, 'w').write(s); print('mod', p)
