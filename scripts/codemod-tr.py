"""Enveloppe les textes JSX littéraux et quelques attributs dans tr(). Idempotent."""
import json, re, sys

TEXT = re.compile(r'(?<![=\-])>([ \t]*)([^<>{}\n]*[A-Za-zÀ-ÿ][^<>{}\n]*?)([ \t]*)<(?=[/A-Za-z])')
ATTR = re.compile(r'\b(aria-label|title|placeholder|label)="([^"{}]*[A-Za-zÀ-ÿ][^"{}]*)"')

def run(path):
    s = open(path).read()
    orig = s
    def text(m):
        t = m.group(2)
        if t.strip().startswith(('//', '*')) or '=>' in t or '&&' in t or t.strip() in ('', ):
            return m.group(0)
        return '>' + m.group(1) + '{tr(' + json.dumps(t, ensure_ascii=False) + ')}' + m.group(3) + '<'
    s = TEXT.sub(text, s)
    s = ATTR.sub(lambda m: f'{m.group(1)}={{tr({json.dumps(m.group(2), ensure_ascii=False)})}}', s)
    if s != orig:
        if not re.search(r"import \{[^}]*\btr\b[^}]*\} from '@/lib/tr'", s):
            lines = s.split('\n')
            # insérer après 'use client' et avant le premier import
            k = next(i for i, l in enumerate(lines) if l.startswith('import '))
            lines.insert(k, "import { tr } from '@/lib/tr';")
            s = '\n'.join(lines)
        open(path, 'w').write(s)
        return True
    return False

changed = [p for p in sys.argv[1:] if run(p)]
print(len(changed), 'fichiers modifiés')
