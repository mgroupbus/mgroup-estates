# -*- coding: utf-8 -*-
"""Add data-th / data-ru to any element whose whole visible text matches the
dictionary. Run it again after editing a page or the dictionary: it is
idempotent, and it never touches an element that already carries data-th.

Only elements whose entire text is one dictionary entry are changed, so a
sentence that merely contains the word "Rent" is left alone. Attributes
handled separately: placeholder -> data-ph-*.

    python3 i18n/apply.py index.html contact.html
    python3 i18n/apply.py --report index.html     # what is still untranslated
"""
import json, re, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DICT = json.load(open(os.path.join(ROOT, 'i18n', 'dict.json'), encoding='utf-8'))
DICT = {k: v for k, v in DICT.items() if not k.startswith('_')}

SKIP_TAGS = ('script', 'style', 'svg', 'title', 'option')
OPEN_TAG = re.compile(r'<([a-zA-Z][\w-]*)((?:"[^"]*"|\'[^\']*\'|[^>"\'])*?)>', re.S)


def body_of(html):
    i = html.find('<body')
    return (0, len(html)) if i < 0 else (html.index('>', i) + 1, html.rfind('</body>'))


def apply_to(html):
    lo, hi = body_of(html)
    head, body, tail = html[:lo], html[lo:hi], html[hi:]
    changed = 0

    def one(m):
        nonlocal changed
        tag, attrs = m.group(1), m.group(2)
        if tag.lower() in SKIP_TAGS or 'data-th=' in attrs:
            return m.group(0)
        close = '</%s>' % tag
        start = m.end()
        end = body.find(close, start)
        if end < 0:
            return m.group(0)
        inner = body[start:end]
        if '<' in inner:                      # only leaf elements
            return m.group(0)
        key = inner.strip()
        if key not in DICT:
            return m.group(0)
        th, ru = DICT[key]
        changed += 1
        return '<%s%s data-th="%s" data-ru="%s">' % (tag, attrs, th, ru)

    body = OPEN_TAG.sub(one, body)

    def ph(m):
        nonlocal changed
        whole, val = m.group(0), m.group(1)
        if 'data-ph-th' in whole or val not in DICT:
            return whole
        th, ru = DICT[val]
        changed += 1
        return '%s data-ph-th="%s" data-ph-ru="%s"' % (whole, th, ru)

    body = re.sub(r'placeholder="([^"]+)"', ph, body)
    return head + body + tail, changed


def report(html):
    lo, hi = body_of(html)
    b = html[lo:hi]
    for t in SKIP_TAGS:
        b = re.sub(r'<%s.*?</%s>' % (t, t), '', b, flags=re.S | re.I)
    seen = {}
    for m in re.finditer(r'>([^<>]+)<', b):
        t = m.group(1).strip()
        if len(t) < 2 or t.startswith('&') or re.fullmatch(r'[\d\s.,%฿$—·–-]+', t):
            continue
        if t not in DICT:
            seen[t] = seen.get(t, 0) + 1
    return seen


def half_translated(html):
    """A translated element with bare words beside it: the page would show
    one language mid-sentence. These cannot be fixed by the dictionary —
    the words need wrapping in an element of their own."""
    lo, hi = body_of(html)
    b = html[lo:hi]
    b = re.sub(r'<script.*?</script>', '', b, flags=re.S)
    b = re.sub(r'<svg.*?</svg>', '', b, flags=re.S)
    out = []
    pat = r'data-th="[^"]*"[^>]*>[^<]*</[a-z]+>\s*(?:<br\s*/?>)?\s*([A-Za-z][^<>]{2,40})<'
    for m in re.finditer(pat, b):
        t = m.group(1).strip()
        if t and not t.startswith('&') and '@' not in t:
            out.append(t)
    return out


if __name__ == '__main__':
    args = sys.argv[1:]
    mode = 'report' if '--report' in args else 'apply'
    files = [a for a in args if not a.startswith('--')]
    for f in files:
        p = os.path.join(ROOT, f)
        html = open(p, encoding='utf-8').read()
        if mode == 'report':
            miss = report(html)
            print('\n%s — ยังไม่มีคำแปล %d ชิ้น' % (f, len(miss)))
            for t, n in sorted(miss.items(), key=lambda kv: -kv[1])[:40]:
                print('   %2dx  %s' % (n, t[:78]))
            half = half_translated(html)
            if half:
                print('   !! แปลครึ่งเดียว %d จุด — ต้องครอบ element เอง:' % len(half))
                for t in half[:10]:
                    print('      %s' % t[:70])
        else:
            out, n = apply_to(html)
            if n:
                open(p, 'w', encoding='utf-8').write(out)
            print('%-34s ใส่คำแปล %d จุด' % (f, n))
