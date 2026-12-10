import re, sys
def disp(t): return bool(re.search(r"[À-ÿ’]| ", t)) and re.search(r"[A-Za-zÀ-ÿ]", t)
TERN = re.compile(r"\? '([^'\n]*)' : '([^'\n]*)'")
LAB = re.compile(r"\{([A-Z][A-Z_]*_LABELS)\[([^\]\n]+)\]\}")
LAB2 = re.compile(r"(?<![\w.])([A-Z][A-Z_]*_LABELS)\[([^\]\n]+)\](?=[ ,)}`])")
for p in sys.argv[1:]:
    s = open(p).read(); o = s
    s = TERN.sub(lambda m: "? " + (f"tr('{m.group(1)}')" if disp(m.group(1)) else f"'{m.group(1)}'") + " : " + (f"tr('{m.group(2)}')" if disp(m.group(2)) else f"'{m.group(2)}'"), s)
    s = LAB.sub(r"{tr(\1[\2])}", s)
    # Libellés dans les gabarits : ${X_LABELS[k]}
    s = re.sub(r"\$\{([A-Z][A-Z_]*_LABELS)\[([^\]\n]+)\]\}", r"${tr(\1[\2])}", s)
    if s != o:
        if not re.search(r"import \{[^}]*\btr\b[^}]*\} from '@/lib/tr'", s):
            ls = s.split('\n'); k = next(i for i, l in enumerate(ls) if l.startswith('import ')); ls.insert(k, "import { tr } from '@/lib/tr';"); s = '\n'.join(ls)
        open(p, 'w').write(s); print('mod', p)
