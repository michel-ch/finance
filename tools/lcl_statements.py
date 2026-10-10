"""Parse LCL PDF statements (compte de depot, livrets, PEA especes) into transactions.

Usage:
    py -3 tools/lcl_statements.py <pdf...>              # summary + balance check per file
    py -3 tools/lcl_statements.py --json out.json <pdf...>

The layout is a table with a DATE / LIBELLE / VALEUR / DEBIT / CREDIT header. Plain
text loses the column, so this works from word positions: the x of the DEBIT and
CREDIT headers on each page decides which column an amount sits in.
"""
import json
import re
import sys
from collections import defaultdict

import pdfplumber

DATE_RE = re.compile(r'^\d{2}\.\d{2}$')
AMOUNT_RE = re.compile(r'^\d{1,3}(?:\s?\d{3})*,\d{2}$')
PERIOD_RE = re.compile(r'du (\d{2})\.(\d{2})\.(\d{4}) au (\d{2})\.(\d{2})\.(\d{4})')
ACCOUNT_KIND = [
    (r'RELEVE DE COMPTE', 'checking', 'Compte de depot'),
    (r'LIVRET JEUNE', 'savings', 'Livret Jeune'),
    (r'LIVRET DE DEV', 'savings', 'LDDS'),
    (r'LIVRET A', 'savings', 'Livret A'),
    (r'PLAN EPARGNE EN ACTIONS', 'brokerage', 'PEA (especes)'),
    (r'RELEVE', 'savings', 'Livret'),
]


def amount(tok):
    return float(tok.replace(' ', '').replace(' ', '').replace(',', '.'))


def lines_of(page):
    """Group words into visual lines: a new line starts when the top moves by more than 3pt."""
    words = sorted(page.extract_words(keep_blank_chars=False, use_text_flow=False, x_tolerance=1.5), key=lambda w: (w['top'], w['x0']))
    out, cur, cur_top = [], [], None
    for w in words:
        if cur_top is None or abs(w['top'] - cur_top) > 3:
            if cur: out.append(sorted(cur, key=lambda x: x['x0']))
            cur, cur_top = [w], w['top']
        else:
            cur.append(w)
    if cur: out.append(sorted(cur, key=lambda x: x['x0']))
    return out


def merge_thousands(ws):
    """Join "1" + "812,11" (pdfplumber splits on the thin space) into one amount word."""
    merged, i = [], 0
    while i < len(ws):
        t = ws[i]['text']
        if re.fullmatch(r'\d{1,3}', t) and i + 1 < len(ws) and AMOUNT_RE.match(ws[i + 1]['text']) and ws[i + 1]['x0'] - ws[i]['x1'] < 12:
            merged.append({'text': t + ' ' + ws[i + 1]['text'], 'x1': ws[i + 1]['x1'], 'x0': ws[i]['x0']})
            i += 2
            continue
        merged.append(ws[i])
        i += 1
    return merged


def parse(path):
    txs, meta = [], {'file': path, 'opening': None, 'closing': None, 'period': None}
    with pdfplumber.open(path) as pdf:
        first = pdf.pages[0].extract_text() or ''
        m = PERIOD_RE.search(first)
        if not m:
            raise ValueError('no period in ' + path)
        y1, y2 = int(m.group(3)), int(m.group(6))
        m1, m2 = int(m.group(2)), int(m.group(5))
        meta['period'] = (f'{y1}-{m1:02d}-{int(m.group(1)):02d}', f'{y2}-{m2:02d}-{int(m.group(4)):02d}')
        for pat, typ, label in ACCOUNT_KIND:
            if re.search(pat, first):
                meta['type'], meta['label'] = typ, label
                break
        acc = re.search(r'N° de compte[^\n]*\n[^\n]*?(\d{5,7}|\d{4,5}\s?\d{5,6}\s?[A-Z]?)', first)
        meta['account_no'] = re.sub(r'[^0-9]', '', path.split('_')[-2]) if '_' in path else None

        def year_for(mm):
            # a dd.mm inside the period; statements never span more than 7 months
            if y1 == y2:
                return y1
            return y1 if mm >= m1 else y2

        for page in pdf.pages:
            debit_x = credit_x = None
            for ws in lines_of(page):
                texts = [w['text'] for w in ws]
                if 'DEBIT' in texts and 'CREDIT' in texts:
                    debit_x = next(w['x1'] for w in ws if w['text'] == 'DEBIT')
                    credit_x = next(w['x1'] for w in ws if w['text'] == 'CREDIT')
                    continue
                if not texts:
                    continue
                joined = ' '.join(texts)
                # balances
                if 'ANCIEN SOLDE' in joined or 'SOLDE EN EUROS' in joined or 'SOLDE INTERMEDIAIRE' in joined:
                    amts = [w for w in merge_thousands(ws) if AMOUNT_RE.match(w['text'])]
                    if amts and debit_x is not None:
                        val = amount(amts[-1]['text'])
                        # a balance in the debit column is negative
                        if abs(amts[-1]['x1'] - debit_x) < abs(amts[-1]['x1'] - credit_x):
                            val = -val
                        if 'ANCIEN SOLDE' in joined and meta['opening'] is None:
                            meta['opening'] = val
                        elif 'SOLDE EN EUROS' in joined:
                            meta['closing'] = val
                    continue
                if not DATE_RE.match(texts[0]) or debit_x is None:
                    continue
                if 'TOTAUX' in joined:
                    continue
                merged = merge_thousands(ws)
                amts = [w for w in merged if AMOUNT_RE.match(w['text'])]
                if not amts:
                    continue
                a = amts[-1]
                val = amount(a['text'])
                is_debit = abs(a['x1'] - debit_x) < abs(a['x1'] - credit_x)
                # label: everything between the date and the value date (dd.mm.yy)
                label_words = []
                value_date = None
                for w in merged[1:]:
                    if w is a or AMOUNT_RE.match(w['text']):
                        continue
                    if re.fullmatch(r'\d{2}\.\d{2}\.\d{2}', w['text']) and value_date is None and w['x0'] > 250:
                        value_date = w['text']
                        continue
                    if w['text'] == '.':
                        continue
                    label_words.append(w['text'])
                dd, mm = texts[0].split('.')
                date = f'{year_for(int(mm))}-{mm}-{dd}'
                txs.append({
                    'date': date,
                    'label': ' '.join(label_words).strip(),
                    'amount': -val if is_debit else val,
                    'valueDate': value_date,
                })
    return txs, meta


def main(argv):
    out_json = None
    if argv and argv[0] == '--json':
        out_json, argv = argv[1], argv[2:]
    result = []
    bad = 0
    for p in argv:
        try:
            txs, meta = parse(p)
        except Exception as e:  # noqa
            print('FAIL', p, e)
            bad += 1
            continue
        debits = -sum(t['amount'] for t in txs if t['amount'] < 0)
        credits = sum(t['amount'] for t in txs if t['amount'] > 0)
        check = None
        if meta['opening'] is not None and meta['closing'] is not None:
            check = round(meta['opening'] + credits - debits - meta['closing'], 2)
        flag = 'OK' if check == 0 else ('?' if check is None else f'DIFF {check}')
        print(f"{flag:10} {p.split(chr(92))[-1]:50} {meta['period'][0]}..{meta['period'][1]} tx={len(txs):3} open={meta['opening']} close={meta['closing']} deb={debits:.2f} cred={credits:.2f}")
        result.append({'meta': meta, 'transactions': txs})
    if out_json:
        with open(out_json, 'w', encoding='utf-8') as f:
            json.dump(result, f, ensure_ascii=False, indent=1)
        print('wrote', out_json)
    if bad:
        sys.exit(1)


if __name__ == '__main__':
    main(sys.argv[1:])
