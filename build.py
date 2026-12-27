"""Sestaví index.html ze šablony a dat ve složce data/.

Zároveň přesune termíny starší než týden z data/terminy.json do ročních
souborů data/archiv/<rok>.json, aby seznam termínů nerostl donekonečna.
"""
import hashlib
import json
from datetime import datetime, timedelta
from html import escape
from itertools import groupby
from pathlib import Path
from string import Template
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
DATA = ROOT / 'data'
WEB = 'https://pavelrezny.cz/'
PRAHA = ZoneInfo('Europe/Prague')

# Stejné hodnoty používá stage.js, který stránku upravuje mezi sestaveními.
DELKA = timedelta(hours=3)
UCHOVAT = timedelta(days=7)

MESICE = ('Leden', 'Únor', 'Březen', 'Duben', 'Květen', 'Červen', 'Červenec',
          'Srpen', 'Září', 'Říjen', 'Listopad', 'Prosinec')


# --- Data ---

def nacti(nazev):
    return json.loads((DATA / f'{nazev}.json').read_text(encoding='utf-8'))


def uloz_terminy(soubor, terminy):
    """Jeden termín na řádek, aby se soubor dobře upravoval ručně."""
    radky = ',\n'.join('  ' + json.dumps(t, ensure_ascii=False) for t in terminy)
    soubor.parent.mkdir(parents=True, exist_ok=True)
    soubor.write_text(f'[\n{radky}\n]\n' if terminy else '[]\n', encoding='utf-8')


def zacatek(termin):
    return datetime.fromisoformat(termin['datum']).replace(tzinfo=PRAHA)


def archivuj(ted, slozka=DATA):
    """Přesune termíny starší než týden do archivu a vrátí zbývající."""
    soubor = slozka / 'terminy.json'
    puvodni = json.loads(soubor.read_text(encoding='utf-8'))
    terminy = sorted(puvodni, key=lambda t: t['datum'])
    stare = [t for t in terminy if zacatek(t) < ted - UCHOVAT]
    aktualni = [t for t in terminy if zacatek(t) >= ted - UCHOVAT]
    # Nejdřív zapsat archiv. Při přerušení tak termín nikdy nezmizí z obou míst.
    for rok, skupina in groupby(stare, key=lambda t: t['datum'][:4]):
        archiv = slozka / 'archiv' / f'{rok}.json'
        ulozene = json.loads(archiv.read_text(encoding='utf-8')) if archiv.is_file() else []
        nove = [t for t in skupina if t not in ulozene]
        uloz_terminy(archiv, sorted(ulozene + nove, key=lambda t: t['datum']))
    if aktualni != puvodni:
        uloz_terminy(soubor, aktualni)
    return aktualni


# --- HTML ---

def odkaz(url, text, trida=''):
    trida = f' class="{trida}"' if trida else ''
    return f'<a{trida} href="{escape(url)}" target="_blank" rel="noopener">{escape(text)}</a>'


def foto(soubor, popis=''):
    return f'<img src="{escape(soubor)}" loading="lazy" decoding="async" alt="{escape(popis)}">'


def odstavce(texty):
    return ''.join(f'<p>{escape(text)}</p>' for text in texty)


def rozbalovaci(nadpis, obsah, otevrit=False):
    return f'<details{" open" if otevrit else ""}><summary>{nadpis}</summary>{obsah}</details>'


def radek(nazev, popis):
    return f'<article><strong>{escape(nazev)}</strong><small>{popis}</small></article>'


def mrizka(karty, limit, nadpis=''):
    """Prvních `limit` karet je vidět hned, zbytek po rozbalení."""
    def obal(vyber):
        return '<div class="grid">' + '\n'.join(vyber) + '</div>'
    dalsi = karty[limit:]
    return obal(karty[:limit]) + (rozbalovaci(f'{nadpis} ({len(dalsi)})', obal(dalsi)) if dalsi else '')


def akce_terminu(termin, ted):
    if zacatek(termin) + DELKA <= ted:
        return '<span class="past">Proběhlo</span>'
    if not termin.get('odkaz'):
        return f'<span>{escape(termin["stav"])}</span>'
    trida = 'ticket' if termin['stav'] == 'Vstupenky' else ''
    return odkaz(termin['odkaz'], termin['stav'], trida)


def radek_terminu(t, ted):
    d = zacatek(t)
    return (f'<article><time datetime="{d:%Y-%m-%dT%H:%M:%S}">{d.day}. {d.month}. · {d:%H:%M}</time>'
            f'<strong>{escape(t["nazev"])}</strong>{akce_terminu(t, ted)}</article>')


def program(terminy, ted):
    if not terminy:
        return '<p>Momentálně nejsou vypsané žádné termíny.</p>'
    budouci = [t for t in terminy if zacatek(t) > ted]
    otevreny = (budouci or terminy)[0]['datum'][:7]
    casti = []
    for mesic, skupina in groupby(terminy, key=lambda t: t['datum'][:7]):
        rok, cislo_mesice = map(int, mesic.split("-"))
        radky = [radek_terminu(t, ted) for t in skupina]
        nadpis = f'{MESICE[cislo_mesice - 1]} {rok}'
        casti.append(rozbalovaci(nadpis, '\n'.join(radky), mesic == otevreny))
    return '\n'.join(casti)


def karta_role(role):
    popis = role.get('popis_fotky', f'Pavel Režný jako {role["nazev"]}')
    return (f'<article>{foto(role["foto"], popis)}<h3>{escape(role["nazev"])}</h3>'
            f'<small>{role["rok"]} · {escape(role["misto"])}</small></article>')


def karta_aktivity(aktivita):
    prace = ''.join(f'<li>{escape(p)}</li>' for p in aktivita['prace'])
    return (f'<article>{foto(aktivita["foto"], aktivita["popis_fotky"])}'
            f'<h3>{escape(aktivita["nazev"])}</h3><ul>{prace}</ul></article>')


def karta_clanku(clanek):
    dalsi = ''.join(odkaz(o['odkaz'], o['nazev']) for o in clanek.get('dalsi_odkazy', []))
    return (f'<article>{foto(clanek["foto"], clanek["popis_fotky"])}<small>{escape(clanek["zdroj"])}</small>'
            f'<h3>{odkaz(clanek["odkaz"], clanek["titulek"])}</h3><p>{escape(clanek["popis"])}</p>{dalsi}</article>')


def karta_videa(video):
    nazev = escape(video['nazev'])
    if 'video' in video:
        nahled = (f'<video controls playsinline preload="none" aria-label="{nazev}" '
                  f'poster="{escape(video["foto"])}" src="{escape(video["video"])}"></video>')
    else:
        nahled = foto(video['foto'])
    return (f'<article>{nahled}<div><h3>{nazev}</h3>{odstavce(video["text"])}'
            f'{odkaz(video["odkaz"], "Přejít na záznam")}</div></article>')


# --- Údaje pro vyhledávače ---

def udalosti(terminy, mista, ted):
    """Veřejná budoucí představení se známým místem jako schema.org TheaterEvent."""
    vysledek = []
    for t in terminy:
        if zacatek(t) <= ted or t['stav'] in ('Zadáno', 'Zrušeno') or t.get('misto') not in mista:
            continue
        adresa = mista[t['misto']]
        udalost = {
            '@type': 'TheaterEvent',
            'name': t['nazev'],
            'startDate': zacatek(t).isoformat(),
            'eventStatus': 'https://schema.org/EventScheduled',
            'eventAttendanceMode': 'https://schema.org/OfflineEventAttendanceMode',
            'image': f'{WEB}photos/pavel-rezny.jpg',
            'location': {
                '@type': 'Place',
                'name': t['misto'],
                'address': {
                    '@type': 'PostalAddress',
                    'streetAddress': adresa['ulice'],
                    'addressLocality': adresa['mesto'],
                    'postalCode': adresa['psc'],
                    'addressCountry': 'CZ',
                },
            },
            'performer': {'@type': 'Person', '@id': f'{WEB}#pavel-rezny', 'name': 'Pavel Režný'},
        }
        if t.get('odkaz'):
            dostupnost = 'SoldOut' if t['stav'] == 'Vyprodáno' else 'InStock'
            udalost['offers'] = {'@type': 'Offer', 'url': t['odkaz'],
                                 'availability': f'https://schema.org/{dostupnost}'}
        vysledek.append(udalost)
    if not vysledek:
        return ''
    data = json.dumps({'@context': 'https://schema.org', '@graph': vysledek}, ensure_ascii=False)
    return f'<script type="application/ld+json">{data.replace("<", chr(92) + "u003c")}</script>\n'


# --- Sestavení ---

def verze(soubor):
    """Otisk obsahu v adrese souboru. Po změně si ho prohlížeč stáhne znovu."""
    return hashlib.sha256((ROOT / soubor).read_bytes()).hexdigest()[:8]


def sestav(terminy, ted):
    sablona = Template((ROOT / 'sablona.html').read_text(encoding='utf-8'))
    nejblizsi = [t for t in terminy if zacatek(t) > ted][:3]
    return sablona.substitute(
        nejblizsi='\n'.join(radek_terminu(t, ted) for t in nejblizsi),
        skryt_terminy='' if nejblizsi else ' hidden',
        verze_css=verze('style.css'),
        verze_js=verze('stage.js'),
        udalosti=udalosti(terminy, nacti('mista'), ted),
        program=program(terminy, ted),
        oceneni=''.join(radek(o['nazev'], escape(o['popis'])) for o in nacti('oceneni')),
        vzdelani=''.join(radek(v['obor'], f'{escape(v["skola"])}<br>{escape(v["obdobi"])}')
                         for v in nacti('vzdelani')),
        role=mrizka([karta_role(r) for r in nacti('role')], 6, 'Další role'),
        aktivity=mrizka([karta_aktivity(a) for a in nacti('aktivity')], 6),
        tisk=mrizka([karta_clanku(c) for c in nacti('tisk')], 4, 'Další články'),
        videa='\n'.join(karta_videa(v) for v in nacti('videa')),
    )


if __name__ == '__main__':
    nyni = datetime.now(PRAHA)
    (ROOT / 'index.html').write_text(sestav(archivuj(nyni), nyni), encoding='utf-8')
