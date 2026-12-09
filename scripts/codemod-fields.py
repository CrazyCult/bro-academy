import re, sys
P1 = re.compile(r'\{([A-Za-z_][\w.]*)\.(title|summary|benefit|subtitle|shortTitle|label|unit|text|hint)\}')
P2 = re.compile(r'\$\{([A-Za-z_][\w.]*)\.(title|summary|benefit|subtitle|shortTitle|label|unit|text|hint)\}')
for f in sys.argv[1:]:
    s = open(f).read(); o = s
    s = P1.sub(r'{tr(\1.\2)}', s)
    s = P2.sub(r'${tr(\1.\2)}', s)
    if s != o:
        if not re.search(r"import \{[^}]*\btr\b[^}]*\} from '@/lib/tr'", s):
            lines = s.split('\n'); k = next(i for i, l in enumerate(lines) if l.startswith('import ')); lines.insert(k, "import { tr } from '@/lib/tr';"); s = '\n'.join(lines)
        open(f, 'w').write(s); print('mod', f)
