"""Turn parsed LCL statements (lcl_statements.py --json) into a Finch backup file.

    py -3 tools/lcl_to_finch.py lcl.json finch-backup-michel.json

Restore it from Settings -> Backup -> Restore from JSON on the profile that should
own the data. The file carries only tables; the active profile is kept.

Decisions:
- One account per LCL account number; opening balance = the earliest statement's
  ANCIEN SOLDE. Gaps between statements get an adjustment row so the running
  balance still lands on every printed closing balance.
- Moves between the user's own accounts are flagged `transfer` and paired across
  accounts when amount and date line up (+/- 7 days). Round-up savings
  ("OPTION SYSTEM'EPARGNE") and PEA cash movements are transfers too.
- Categories come from a small keyword map; what it does not know stays
  uncategorized so the user annotates it once in the app.
"""
import json
import re
import sys
from collections import defaultdict

ACCOUNTS = {
    '00509074272': {'id': 'a_lcl_cc',  'name': 'LCL Compte de dépôt', 'type': 'checking'},
    '00509974323': {'id': 'a_lcl_ldds', 'name': 'LCL LDDS',            'type': 'savings'},
    '00509011832': {'id': 'a_lcl_lj',  'name': 'LCL Livret Jeune',    'type': 'savings'},
    '00509346589': {'id': 'a_lcl_pea', 'name': 'LCL PEA (espèces)',   'type': 'brokerage'},
}

CATS = {
    'cat_dining': 'Dining', 'cat_groceries': 'Groceries', 'cat_transport': 'Transport',
    'cat_subs': 'Subscriptions', 'cat_shopping': 'Shopping', 'cat_health': 'Health',
    'cat_entertain': 'Entertainment', 'cat_income': 'Income', 'cat_transfer': 'Transfer',
    'cat_tech': 'Tech', 'cat_housing': 'Housing', 'cat_utilities': 'Utilities',
}
ICON = {'cat_dining': '🍽', 'cat_groceries': '🛒', 'cat_transport': '🚗', 'cat_subs': '▶', 'cat_shopping': '🛍',
        'cat_health': '✚', 'cat_entertain': '◐', 'cat_income': '💼', 'cat_transfer': '⇆', 'cat_tech': '◆',
        'cat_housing': '🏠', 'cat_utilities': '⚡'}

OWN_TRANSFER = re.compile(r"VIREMENT M MICHEL|VIR SEPA M MICHEL|OPTION SYSTEM|RETRAIT TOTAL AU PROFIT|Trade Republic|VERSEMENT ALS", re.I)
RULES = [
    (r'ELECTRICITE DE|VIR INST EDF|\bCAF\b|INTERETS|REMBT BOURSE|SALAIRE|PAIE', 'cat_income'),
    (r'ALIPAY|Taobao|AMAZON|OCHAMA|PHOTOMATON|ALP\*|TEMU|SHEIN|FNAC|DECATHLON|IKEA|ZARA|UNIQLO|ACTION\b', 'cat_shopping'),
    (r'UBER|RATP|SNCF|NAVIGO|BOLT|LIME|TOTAL\b|ESSO|BP\b|AUTOROUTE|BLABLA|TRANSILIEN', 'cat_transport'),
    (r'Bouygues|ORANGE|FREE MOBILE|FREE TELECOM|SFR|AVANSSUR|EDF\b|ENGIE\b|VEOLIA\b(?! ENVIRONNEME)|ASSURANCE|MAIF|MACIF', 'cat_utilities'),
    (r'MAC DONAL|MC DONAL|SOGERES|BIRDY|IVS France|BURGER|KFC|SUBWAY|PIZZA|SUSHI|RESTAUR|BOULANG|CAFE|STARBUCKS|DELIVEROO|UBER EATS|FOREST|RELAIS|\bSR\b|PING ME', 'cat_dining'),
    (r'CARREFOU|FRANPRIX|MONOPRIX|LECLERC|LIDL|AUCHAN|INTERMARCHE|CASINO|PICARD|G20|BIOCOOP|NATURALIA', 'cat_groceries'),
    (r'GOOGLE|DEEZER|SPOTIFY|NETFLIX|STEAM|MULLVAD|PIKCLOUD|PRIME|ANTHROPIC|LINKEDIN|OPENAI|APPLE\.COM|ICLOUD|DISNEY|CANAL|YOUTUBE|MICROSOFT|ADOBE|PROTON', 'cat_subs'),
    (r'PHARMA|DOCTOLIB|MEDECIN|DENTIST|OPTIC|MUTUELLE|HOPITAL|LABORATOIRE', 'cat_health'),
    (r'HELLO ASSO|CINEMA|UGC|PATHE|FNAC SPECT|TICKETMASTER|BILLET|THEATRE|MUSEE|BASIC FIT|FITNESS', 'cat_entertain'),
    (r'LOYER|RENT\b|SYNDIC|FONCIA|NEXITY', 'cat_housing'),
]


def categorize(label, account_type, amount):
    if account_type == 'brokerage':
        return 'cat_transfer', True          # PEA cash: buys, sells, fees - not spending
    if OWN_TRANSFER.search(label):
        return 'cat_transfer', True
    for pat, cat in RULES:
        if re.search(pat, label, re.I):
            return cat, False
    return None, False


def main(src, dst):
    statements = json.load(open(src, encoding='utf-8'))
    # drop duplicate downloads ("... (1).pdf") by (account, period)
    seen, uniq = set(), []
    for s in statements:
        k = (s['meta']['account_no'], tuple(s['meta']['period']))
        if k in seen:
            continue
        seen.add(k)
        uniq.append(s)
    uniq.sort(key=lambda s: (s['meta']['account_no'], s['meta']['period'][0]))

    accounts, txs, notes = [], [], []
    n = 0
    for acc_no, spec in ACCOUNTS.items():
        mine = [s for s in uniq if s['meta']['account_no'] == acc_no]
        if not mine:
            continue
        opening = mine[0]['meta']['opening']
        running = opening
        for s in mine:
            m = s['meta']
            if m['opening'] is not None and abs(m['opening'] - running) > 0.005:
                gap = round(m['opening'] - running, 2)
                n += 1
                txs.append({
                    'id': f't_lcl_{n:05d}', 'date': m['period'][0], 'accountId': spec['id'], 'account': spec['name'],
                    'amountOriginal': gap, 'amount': gap, 'currency': 'EUR', 'currencyOriginal': 'EUR',
                    'amountBase': gap, 'currencyConverted': None, 'fxRateSnapshot': 1,
                    'merchant': 'Relevé manquant: ajustement de solde', 'description': 'Relevé manquant: ajustement de solde',
                    'categoryId': 'cat_transfer', 'category': 'Transfer', 'cat_icon': '⇆', 'transfer': True,
                    'tags': ['ajustement'], 'source': 'import', 'createdAt': '2026-10-10T00:00:00.000Z',
                })
                notes.append(f"{spec['name']}: gap of {gap:+.2f} before statement {m['period'][0]} (missing statement) -> adjustment row")
                running = m['opening']
            for t in s['transactions']:
                cat, is_transfer = categorize(t['label'], spec['type'], t['amount'])
                n += 1
                txs.append({
                    'id': f't_lcl_{n:05d}', 'date': t['date'], 'accountId': spec['id'], 'account': spec['name'],
                    'amountOriginal': t['amount'], 'amount': t['amount'], 'currency': 'EUR', 'currencyOriginal': 'EUR',
                    'amountBase': t['amount'], 'currencyConverted': None, 'fxRateSnapshot': 1,
                    'merchant': t['label'], 'description': t['label'],
                    'categoryId': cat, 'category': CATS.get(cat, ''), 'cat_icon': ICON.get(cat, '•'),
                    'transfer': True if is_transfer else None,
                    'tags': [], 'source': 'import', 'createdAt': '2026-10-10T00:00:00.000Z',
                    'valueDate': t.get('valueDate'),
                })
                running = round(running + t['amount'], 2)
            if m['closing'] is not None and abs(running - m['closing']) > 0.005:
                raise SystemExit(f"{spec['name']} does not reconcile at {m['period'][1]}: {running} vs {m['closing']}")
        accounts.append({
            'id': spec['id'], 'name': spec['name'], 'type': spec['type'], 'currency': 'EUR',
            'openingBalance': opening, 'openingDate': mine[0]['meta']['period'][0] + 'T00:00:00.000Z',
            'balance': running, 'institution': 'LCL', 'number': acc_no, 'archived': False, 'spark': [],
            '_recomputed': True,
        })
        notes.append(f"{spec['name']}: {len([t for t in txs if t['accountId'] == spec['id']])} rows, {mine[0]['meta']['period'][0]} .. {mine[-1]['meta']['period'][1]}, closing {running:.2f}")

    # pair own transfers across accounts: same amount, opposite sign, within 7 days
    for t in txs:
        if t['transfer']:
            t['transfer'] = True
        else:
            del t['transfer']
    outs = [t for t in txs if t.get('transfer') and t['amount'] < 0]
    ins = {}
    for t in txs:
        if t.get('transfer') and t['amount'] > 0:
            ins.setdefault(round(t['amount'], 2), []).append(t)
    from datetime import date as D
    def dd(s): return D(int(s[:4]), int(s[5:7]), int(s[8:10]))
    paired = 0
    for o in outs:
        cands = [i for i in ins.get(round(-o['amount'], 2), []) if i['accountId'] != o['accountId'] and 'transferPairId' not in i and abs((dd(i['date']) - dd(o['date'])).days) <= 7]
        if cands:
            i = min(cands, key=lambda c: abs((dd(c['date']) - dd(o['date'])).days))
            pid = 'pair_' + o['id']
            o['transferPairId'] = pid
            i['transferPairId'] = pid
            paired += 1
    notes.append(f'{paired} transfer pairs linked across accounts')

    blob = {
        'profileId': None, 'exportedAt': '2026-10-10T00:00:00.000Z',
        'source': 'tools/lcl_to_finch.py',
        'tables': {'accounts': accounts, 'transactions': txs},
    }
    json.dump(blob, open(dst, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    uncats = sum(1 for t in txs if not t['categoryId'])
    print('\n'.join(notes))
    print(f'transactions {len(txs)}, uncategorized {uncats}, accounts {len(accounts)} -> {dst}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
