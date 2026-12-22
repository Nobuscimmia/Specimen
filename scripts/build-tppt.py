#!/usr/bin/env python3
"""Genera www/data/tppt.js dal database Toxic Plants - PhytoToxins (TPPT) di Agroscope.

Uso:
    python3 scripts/build-tppt.py percorso/TPPT_database.xlsx

Il file Excel si scarica da https://www.agroscope.admin.ch/en/toxic-plants-phytotoxin-tppt-database
(copia su Zenodo: https://zenodo.org/records/15758276). Serve il pacchetto openpyxl.

Condizioni d'uso della fonte: uso libero con citazione; l'uso commerciale richiede il
permesso di Agroscope. Lo script non aggiunge dati: converte e traduce. Le note per genere sono
tradotte in scripts/tppt-remarks-it.json; l'originale inglese resta nel file generato.
"""
import json
import re
import sys
from pathlib import Path

import openpyxl

LEVELS = {'nontoxic': 0, 'weak toxic': 1, 'toxic': 2, 'strong toxic': 3, 'very strong toxic': 4}
EFFECTS = {
    'toxic (unknown strength)': 'ungraded',
    'allergenic': 'allergenic',
    'skin-irritating': 'irritant',
    'phototoxic': 'phototoxic',
    'carcinogenic': 'carcinogenic',
    'liver toxic': 'hepatotoxic',
    'stimulating': 'stimulant',
    'estrogenic': 'estrogenic',
    'cytotoxic': 'cytotoxic',
    'infested plants only': 'infested',
}
ANIMALS = {'cat': 'cat', 'dog': 'dog', 'horse': 'horse', 'horses': 'horse', 'cow': 'cattle', 'pig': 'pig'}

# Traduzione delle parti della pianta: frasi più lunghe prima.
PARTS_IT = [
    ('whole plant without aril (red seed coat)', "pianta intera tranne l'arillo (involucro rosso del seme)"),
    ('(or whole plant without fruit)', '(o pianta intera tranne il frutto)'),
    ('(or whole plant without)', '(o pianta intera)'),
    ('(or whole plant)', '(o pianta intera)'),
    ('(or whole part)', '(o pianta intera)'),
    ('(or whole fruit)', '(o frutto intero)'),
    ('(without seed)', '(tranne il seme)'),
    ('highest concentrations in', 'concentrazione massima in:'),
    ('highest concentrationt in', 'concentrazione massima in:'),
    ('highest concentration in', 'concentrazione massima in:'),
    ('leaf (blooming herb)', 'foglia (pianta in fioritura)'),
    ('flowering top of female plant', 'sommità fiorita della pianta femminile'),
    ('flowering top', 'sommità fiorita'),
    ('young plant', 'pianta giovane'),
    ('young herb', 'parte erbacea giovane'),
    ('whole plant', 'pianta intera'),
    ('aerial part', 'parte aerea'),
    ('seed coat', 'tegumento del seme'),
    ('root bark', 'corteccia della radice'),
    ('root cortex', 'corteccia della radice'),
    ('tree bark', 'corteccia del tronco'),
    ('rhizome', 'rizoma'),
    ('capsule', 'capsula'),
    ('pollen', 'polline'),
    ('flower', 'fiore'),
    ('latex', 'lattice'),
    ('tuber', 'tubero'),
    ('shoot', 'germoglio'),
    ('fruit', 'frutto'),
    ('fuit', 'frutto'),
    ('seed', 'seme'),
    ('leaf', 'foglia'),
    ('root', 'radice'),
    ('bark', 'corteccia'),
    ('bulb', 'bulbo'),
    ('herb', 'parte erbacea'),
    ('wood', 'legno'),
]
ENGLISH_LEFT = re.compile(r'\b(whole|plant|part|or|seed|fruit|leaf|root|bark|bulb|herb|wood|highest|without|young|of|in|top|tree|coat|aril|red)\b')


def species_key(name):
    """Genere + epiteto in minuscolo, senza autore e senza segno di ibrido."""
    words = [w for w in str(name).replace('×', ' x ').split() if w.lower() != 'x']
    return ' '.join(words[:2]).lower()


def parse_tox(value):
    """Restituisce (livello | None, effetti, solo piante selvatiche, specie animali)."""
    text = str(value or '').strip()
    if not text or text in ('None', 'unknown'):
        return None, [], False, []
    wild = False
    species = []
    m = re.match(r'^(.*?)\s*\(([^)]*)\)$', text)
    if text not in EFFECTS and m and m.group(1) in LEVELS:
        text, inside = m.group(1), m.group(2)
        if inside == 'only wild growing plants':
            wild = True
        else:
            for token in re.split(r',\s*', inside):
                if token not in ANIMALS:
                    raise SystemExit(f'Specie animale non prevista: {token!r}')
                species.append(ANIMALS[token])
    if text in LEVELS:
        return LEVELS[text], [], wild, species
    effects = []
    for token in re.split(r',\s*', text):
        if token not in EFFECTS:
            raise SystemExit(f'Valore di tossicità non previsto: {value!r}')
        effects.append(EFFECTS[token])
    return None, effects, wild, species


def parts_it(text):
    s = text.lower()
    for en, it in PARTS_IT:
        s = s.replace(en, it)
    if ENGLISH_LEFT.search(s.replace('parte', '').replace('pianta', '').replace('in:', '').replace('in fioritura', '')):
        raise SystemExit(f'Parte della pianta non tradotta: {text!r} -> {s!r}')
    return s[0].upper() + s[1:]


def main():
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    wb = openpyxl.load_workbook(sys.argv[1], read_only=True, data_only=True)

    rows = list(wb['Plants'].iter_rows(values_only=True))
    col = {name: i for i, name in enumerate(rows[0]) if name}

    # Tossine per pianta: prima le principali.
    # Classe chimica di ogni tossina: la più specifica (l'ultima dell'elenco della fonte).
    classes_it = json.loads((Path(__file__).resolve().parent / 'tppt-classes-it.json').read_text(encoding='utf-8'))
    class_names = sorted(classes_it)
    class_index = {name: i for i, name in enumerate(class_names)}
    tox_rows = list(wb['Phytotoxins'].iter_rows(values_only=True))
    tcol = {name: i for i, name in enumerate(tox_rows[0]) if name}
    toxin_class = {}
    for r in tox_rows[1:]:
        listed = [c.strip() for c in str(r[tcol['PSM_class']] or '').split(',') if c.strip()]
        if listed:
            if listed[-1] not in class_index:
                raise SystemExit(f'Classe chimica non tradotta: {listed[-1]!r}')
            toxin_class[r[tcol['Phytotoxin_number']]] = class_index[listed[-1]]

    # Tossine per pianta: prima le principali. Ruolo: 0 principale, 1 in miscela, 2 minore.
    rank = {'major toxin': 0, 'toxin in toxin mixture': 1, 'toxin and metabolite': 1, 'minor toxin': 2}
    toxins = {}
    for r in list(wb['Relationships'].iter_rows(values_only=True))[1:]:
        if r[3] and r[2] and str(r[5]) in rank:
            toxins.setdefault(r[3], []).append((rank[str(r[5])], str(r[2]).strip(), toxin_class.get(r[1], -1)))

    plants = {}
    for r in rows[1:]:
        name = r[col['Latin_plant_name']]
        if not name:
            continue
        key = species_key(name)
        h_level, h_effects, h_wild, _ = parse_tox(r[col['Human_toxicity']])
        a_level, a_effects, _, a_species = parse_tox(r[col['Animal_toxicity']])
        part = str(r[col['Toxic_plant_part']] or '').strip()
        part = '' if part == 'None' else part
        names = []
        seen = set()
        for role, tox, cls in sorted(toxins.get(r[col['Plant_number']], [])):
            if tox not in seen:
                seen.add(tox)
                names.append([tox, cls, role])

        entry = {}
        if h_level is not None:
            entry['h'] = h_level
        if h_effects:
            entry['he'] = h_effects
        if h_wild:
            entry['hw'] = 1
        if a_level is not None:
            entry['a'] = a_level
        if a_effects:
            entry['ae'] = a_effects
        if a_species:
            entry['as'] = a_species
        if part:
            entry['p'] = part
            entry['pi'] = parts_it(part)
        if names:
            entry['t'] = names[:6]

        old = plants.get(key)
        if old:
            # Più righe per la stessa specie (varietà): vale il livello più alto.
            for k in ('h', 'a'):
                if k in old and (k not in entry or old[k] > entry[k]):
                    entry[k] = old[k]
            for k in ('he', 'ae', 'as'):
                merged = list(dict.fromkeys(old.get(k, []) + entry.get(k, [])))
                if merged:
                    entry[k] = merged
            both = {x[0]: x for x in entry.get('t', []) + old.get('t', [])}
            if both:
                entry['t'] = sorted(both.values(), key=lambda x: (x[2], x[0]))[:6]
            for k in ('p', 'pi', 'hw'):
                if k not in entry and k in old:
                    entry[k] = old[k]
        plants[key] = entry

    # Note della fonte per genere: testo originale inglese e traduzione italiana.
    here = Path(__file__).resolve().parent
    italian = json.loads((here / 'tppt-remarks-it.json').read_text(encoding='utf-8'))
    genera = {}
    for r in list(wb['Remarks'].iter_rows(values_only=True))[1:]:
        if not r[0] or not r[1]:
            continue
        genus = str(r[0]).strip().rstrip('*')
        text = ' '.join(str(r[1]).split())
        if genus not in italian:
            raise SystemExit(f'Manca la traduzione della nota per il genere {genus}')
        if genus.lower() in genera:
            genera[genus.lower()]['e'] += ' ' + text
        else:
            genera[genus.lower()] = {'e': text, 'i': italian[genus]}

    out = Path(__file__).resolve().parent.parent / 'www' / 'data' / 'tppt.js'
    out.parent.mkdir(parents=True, exist_ok=True)
    header = (
        '/* Dati di tossicità: Toxic Plants - PhytoToxins (TPPT) Database, Agroscope (Svizzera).\n'
        '   Günthardt B. F. et al. (2018), J. Agric. Food Chem. 66, 7577-7588, doi:10.1021/acs.jafc.8b01639.\n'
        '   Condizioni: uso libero con citazione della fonte; uso commerciale solo con permesso di Agroscope.\n'
        '   File generato da scripts/build-tppt.py: non modificare a mano. */\n'
    )
    body = json.dumps(dict(sorted(plants.items())), ensure_ascii=False, separators=(',', ':'))
    notes = json.dumps(dict(sorted(genera.items())), ensure_ascii=False, separators=(',', ':'))
    classes = json.dumps({'e': class_names, 'i': [classes_it[n] for n in class_names]}, ensure_ascii=False, separators=(',', ':'))
    out.write_text(
        header + 'window.Specimen.tppt = ' + body + ';\nwindow.Specimen.tpptGenus = ' + notes + ';\nwindow.Specimen.tpptClasses = ' + classes + ';\n',
        encoding='utf-8',
    )
    print(f'{len(plants)} specie e {len(genera)} note di genere scritte in {out} ({out.stat().st_size // 1024} KB)')


if __name__ == '__main__':
    main()
