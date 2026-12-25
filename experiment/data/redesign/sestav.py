"""Sestaví redesign/index.html ze stejné databáze obsahu jako původní web.

Spuštění z kořene repozitáře: python3 redesign/sestav.py
"""
from collections import defaultdict
from contextlib import closing
from datetime import date, datetime
from html import escape
from itertools import groupby
from pathlib import Path
from string import Template
from urllib.parse import quote
import json
import re
import sys

ZDE = Path(__file__).resolve().parent
sys.path.insert(0, str(ZDE.parent))
from build import clean  # noqa: E402  sdílené opravy překlepů z původního webu
from content_db import SOURCE, connect, initialize, texts  # noqa: E402

MAIL = 'reznyjr@yahoo.com'
ROZMERY = json.loads((ZDE / 'img/rozmery.json').read_text())
MESICE = ['', 'Leden', 'Únor', 'Březen', 'Duben', 'Květen', 'Červen',
          'Červenec', 'Srpen', 'Září', 'Říjen', 'Listopad', 'Prosinec']
DNY = ['pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota', 'neděle']
# Která výřezová postava patří k oceněné roli
OCENENA = {'Smrt': 'smrt', 'Ježíš Nazaretský': 'jezis', 'Tony': 'tony', 'Joe Gillis': 'gillis'}
# Rozestavení postav na děkovačce: soubor, x, z, výška
DEKOVACKA = [
    ('todd', -5.35, .9, 2.9), ('oakleigh', -3.65, .8, 3.15), ('smrt', -1.75, .95, 3.2),
    ('thalie', .55, .8, 3.0), ('tony', 2.6, .95, 3.05), ('moderator', 4.3, .85, 3.0),
    ('keno', -4.7, 3.0, 2.15), ('favell', -3.0, 3.1, 1.85), ('dolly', -1.55, 3.0, 2.2),
    ('jezis', -.3, 3.25, 2.25), ('mamma', .85, 3.05, 2.1), ('kocky', 2.2, 3.1, 2.0),
    ('gillis', 4.1, 3.0, 2.0),
]


# Totéž pro úzkou obrazovku, navíc s výškou schodu: x, y, z, výška
DEKOVACKA_UZCE = {
    'todd': (-2.35, 3.5, .75, 2.4), 'smrt': (-.15, 3.5, .7, 2.7), 'moderator': (2.25, 3.5, .8, 2.4),
    'oakleigh': (-2.2, 1.75, 1.9, 2.25), 'thalie': (.1, 1.75, 1.8, 2.1), 'tony': (2.35, 1.75, 1.95, 2.2),
    'keno': (-2.75, 0, 3.4, 1.7), 'favell': (-1.55, 0, 3.7, 1.45), 'dolly': (-.45, 0, 3.4, 1.75),
    'jezis': (.4, 0, 3.7, 1.75), 'mamma': (1.2, 0, 3.4, 1.65), 'kocky': (2.45, 0, 3.6, 1.6),
    'gillis': (-.7, 0, 5.4, 1.5),
}


def oprav(text):
    """Chybějící mezery a překlepy z původního exportu."""
    for a, b in (('2024před', '2024 před'), ('premiéramuzikálu', 'premiéra muzikálu'),
                 ('Elisabeth.Trvalo', 'Elisabeth. Trvalo'), ('Story ,', 'Story,'), (' 🤔', ''),
                 ('Fleet street', 'Fleet Street')):
        text = text.replace(a, b)
    # neslabičné předložky a spojky nenechávat na konci řádku
    return re.sub(r'(?<![\w&;])([AaIiKkOoSsUuVvZz]) (?=\S)', '\\1\u00a0', text)


def cisty(text):
    return oprav(clean(text))


def odstavce(radky):
    return ''.join(f'<p>{cisty(r)}</p>' for r in radky)


def foto_id(prvky):
    for i in re.findall(r'"A\?": "d", "A": "(MA[\w-]+)"', prvky):
        if i in ROZMERY['foto']:
            return i
    raise ValueError('Chybí fotografie položky')


# Kde je na fotce Pavel, když se obrázek ořízne na úzký portál
STRED = {'MAGKYsXcyi0': '24% 40%', 'MAGKYrGtCbg': '30% 30%', 'MAGKYrdbpuQ': '78% 30%', 'MAGKYrAVuY8': '60% 30%', 'MAGKYq3l2hc': '35% 20%'}


def obrazek(i, alt='', sizes='(max-width: 700px) 92vw, 40vw', trida=''):
    w, h = ROZMERY['foto'][i]
    mala = min(640, round(640 * w / max(w, h)))
    poloha = f' style="object-position:{STRED[i]}"' if i in STRED else ''
    return (f'<img{f" class={trida}" if trida else ""}{poloha} src="img/foto/{i}.avif" srcset="img/foto/{i}-s.avif {mala}w, img/foto/{i}.avif {w}w" '
            f'sizes="{sizes}" width="{w}" height="{h}" alt="{alt}" loading="lazy" decoding="sync">')


def vyrez(jmeno, alt='', slozka='solo'):
    w, h = ROZMERY[slozka][jmeno]
    return f'<img src="img/{slozka}/{jmeno}.webp" width="{w}" height="{h}" alt="{alt}" loading="lazy" decoding="sync">'


def cista_adresa(url):
    """Bez měřicích a náhledových parametrů, které se do odkazů přilepily při kopírování."""
    if '?' not in url:
        return url
    zaklad_url, dotaz = url.split('?', 1)
    zbyde = [p for p in dotaz.split('&') if p.split('=')[0] not in ('_gl', '_ga', '_zn', 'preview', 'fbclid', 'gclid') and not p.startswith('utm_')]
    return zaklad_url + ('?' + '&'.join(zbyde) if zbyde else '')


def odkaz(url, popis, trida=''):
    t = f' class="{trida}"' if trida else ''
    ven = '' if url.startswith(('#', 'mailto:')) else ' target="_blank" rel="noopener"'
    return f'<a{t} href="{escape(cista_adresa(url), quote=True)}"{ven}>{popis}</a>'


# ---------- sekce ----------
def html_role(role):
    def polozka(n, r):
        w, h = ROZMERY['role'][r['foto']]
        fw, fh = ROZMERY['foto'][r['foto']]
        return (f'<li><button type="button" data-role="{n}" data-src="img/role/{r["foto"]}.webp" data-w="{w}" data-h="{h}" '
                f'data-rok="{r["rok"]}" data-foto="img/foto/{r["foto"]}.avif" data-fw="{fw}" data-fh="{fh}">'
                f'<img src="img/foto/{r["foto"]}-s.avif" width="{fw}" height="{fh}" alt="" loading="lazy" decoding="sync">'
                f'<b>{r["postava"]}</b><span class="titul">{r["titul"]}</span><small data-rok="{r["rok"]}">{r["scena"]}</small></button></li>')
    vystup, n = [], 0
    for rok, skupina in groupby(role, key=lambda r: r['rok']):
        radky = []
        for r in skupina:
            radky.append(polozka(n, r))
            n += 1
        vystup.append(f'<section><h3>{rok}</h3><ul>{"".join(radky)}</ul></section>')
    return '\n'.join(vystup)


def html_aktivity(aktivity):
    vystup = []
    for i, a in enumerate(aktivity):
        radky = ''.join(f'<li>{x}</li>' for x in a['dila'])
        vystup.append(f'<article{" class=otevreny" if i == 0 else ""}>{obrazek(a["foto"], sizes="(max-width: 900px) 92vw, 60vw")}'
                      f'<h3><button type="button" aria-expanded="{"true" if i == 0 else "false"}">{a["nazev"]}</button></h3><ul>{radky}</ul></article>')
    return '\n'.join(vystup)


def html_oceneni(oceneni):
    hlavni = next((o for o in oceneni if o['nazev'].startswith('Cena Thálie')), None)
    skupiny = defaultdict(list)
    for o in oceneni:
        skupiny[(o['postava'], o['titul'])].append(o)
    sloupce = []
    for (postava, titul), ceny in sorted(skupiny.items(), key=lambda x: -len(x[1])):
        ceny.sort(key=lambda o: (o is not hlavni, -int(o['rok'])))
        radky = ''.join(f'<li{" class=hlavni" if o is hlavni else ""}><b>{o["rok"]}</b> {o["nazev"]}</li>' for o in ceny)
        figura = vyrez(OCENENA[postava]) if postava in OCENENA else ''
        sloupce.append(f'<article><div class="figura">{figura}</div><h3>{postava}</h3><p class="titul">{titul}</p><ul>{radky}</ul></article>')
    return '\n'.join(sloupce)


def html_tisk(clanky):
    def clanek(c, trida=''):
        dalsi = ''.join(odkaz(u, 'Další recenze' if 'recenze-' in u else 'Web magazínu', 'dalsi') for u in c['dalsi'])
        velky = '(max-width: 900px) 92vw, 60vw' if trida else '(max-width: 700px) 92vw, 24vw'
        t = f' class="{trida}"' if trida else ''
        return (f'<article{t}>{obrazek(c["foto"], sizes=velky)}<div><h3>{odkaz(c["url"], c["titulek"])}</h3>'
                f'<p>{c["perex"]}</p><p class="zdroj">{c["zdroj"]}</p>{dalsi}</div></article>')
    vedouci, zbytek = clanky[0], clanky[1:]
    prvni, dalsi = zbytek[:6], zbytek[6:]
    html = clanek(vedouci, 'vedouci') + f'<div class="sloupce">{"".join(map(clanek, prvni))}</div>'
    if dalsi:
        html += (f'<details><summary><span class="zavreno">Zobrazit dalších {len(dalsi)} článků</span><span class="otevreno">Skrýt starší články</span></summary>'
                 f'<div class="sloupce">{"".join(map(clanek, dalsi))}</div></details>')
    return html


def html_media(media):
    vystup = []
    for i, m in enumerate(media):
        if m['video']:
            w, h = ROZMERY['foto']['trailer']
            obraz = f'<video controls playsinline preload="none" width="{w}" height="{h}" poster="img/foto/trailer.avif" src="video/trailer.mp4" aria-label="{m["nazev"]}"></video>'
        else:
            obraz = f'<a class="platno" href="{escape(cista_adresa(m["url"]), quote=True)}" target="_blank" rel="noopener" aria-hidden="true" tabindex="-1">{obrazek(m["foto"], sizes="(max-width: 900px) 100vw, 64vw")}</a>'
        vystup.append(f'<article id="zaznam-{i}"{" class=vybrany" if i == 0 else ""}>{obraz}<div><h3>{m["nazev"]}</h3>{m["popis"]}'
                      f'{odkaz(m["url"], "Přejít na záznam", "tlacitko")}</div></article>')
    return '\n'.join(vystup)


def html_vzdelani(vzdelani):
    od_roku = min(v['od'] for v in vzdelani)
    do_roku = date.today().year + 1
    rozsah = do_roku - od_roku
    radky = []
    for v in vzdelani:
        zacatek, konec = v['od'], v['do'] or do_roku
        dosud = ' class="dosud"' if not v['do'] and len(re.findall(r'\d{4}', v['obdobi'])) < 2 and konec == do_roku else ''
        radky.append(f'<li{dosud} style="--od:{(zacatek - od_roku) / rozsah:.4f};--delka:{max(konec - zacatek, 1) / rozsah:.4f}">'
                     f'<div><b>{v["obor"]}</b><span>{v["skola"]}</span></div><i>{v["obdobi"]}</i></li>')
    osa = ''.join(f'<li style="--od:{(r - od_roku) / rozsah:.4f}">{r}</li>' for r in range(od_roku, do_roku, 4))
    return f'<ol class="roll">{"".join(radky)}</ol><ol class="osa" aria-hidden="true">{osa}</ol>'


def zaklad(nazev):
    """Název inscenace bez poznámek, pro filtr."""
    for zacatek in ('Klec bláznů', 'Jesus Christ Superstar', 'Vánoční koncert'):
        if nazev.startswith(zacatek):
            return zacatek
    return re.sub(r'\s*\(.*?\)', '', nazev)


def fotky_kusu(role):
    """Fotografie z inscenací, které jsou zároveň mezi rolemi."""
    return {zaklad(re.sub(r'<.*?>', '', r['titul']).replace('\u00a0', ' ')): r['foto'] for r in reversed(role)}


def html_terminy(terminy, fotky):
    mesice = []
    for (rok, mesic), skupina in groupby(terminy, key=lambda t: (t['kdy'].year, t['kdy'].month)):
        radky = []
        for t in skupina:
            k = t['kdy']
            if t['url']:
                akce = odkaz(t['url'], 'Vstupenky', 'tlacitko')
            elif t['stav'] in ('Zadáno', 'Vyprodáno'):
                akce = f'<span class="stav">{t["stav"]}</span>'
            else:
                predmet = quote(f'{t["prosty"]}, {k.day}. {k.month}. {k.year} v {k:%H:%M}')
                akce = odkaz(f'mailto:{MAIL}?subject={predmet}', 'Zeptat se', 'tlacitko obrys')
            foto = fotky.get(zaklad(t['prosty']))
            foto = f' data-foto="img/foto/{foto}-s.avif"' if foto else ''
            radky.append(f'<li{foto} data-kdy="{k:%Y-%m-%dT%H:%M}" data-kus="{escape(zaklad(t["prosty"]), quote=True)}">'
                         f'<time datetime="{k:%Y-%m-%dT%H:%M}"><b>{k.day}</b><span>{DNY[k.weekday()]} <br>{k.hour}:{k:%M}</span></time>'
                         f'<strong>{t["nazev"]}</strong>{akce}</li>')
        mesice.append(f'<section><h3>{MESICE[mesic]} <span>{rok}</span></h3><ol>{"".join(radky)}</ol></section>')
    return '\n'.join(mesice)


def nejblizsi(terminy):
    budouci = [t for t in terminy if t['kdy'] >= datetime.now() and t['url']]
    t = (budouci or terminy or [None])[0]
    if not t:
        return ''
    k = t['kdy']
    return (f'<span id="nej-kdy">{DNY[k.weekday()]} {k.day}. {k.month}. v\u00a0{k.hour}:{k:%M}</span>'
            f'<strong id="nej-co">{t["nazev"]}</strong>{odkaz(t["url"] or "#program", "Vstupenky", "tlacitko")}')


# ---------- data ----------
def nacti(db):
    zdroj = json.loads(SOURCE)['page']
    strany = zdroj['A']['A']
    d = defaultdict(list)
    for radek in db.execute('SELECT * FROM items WHERE deleted_at IS NULL ORDER BY id'):
        prvky = json.loads(radek['elements']).values()
        surove = [t for e in prvky for t in texts(e) if t != 'Read more']
        texty = [cisty(t) for t in surove]
        adresy = re.findall(r'https?://[^" ]+', radek['elements'])
        s = radek['section']
        if s == 'terminy':
            kdy, nazev, stav = texty
            prosty = re.sub(r'\s+', ' ', surove[1]).strip()
            d[s].append(dict(kdy=datetime.strptime(kdy, '%d.%m.%Y, %H:%M'), nazev=nazev, stav=stav, prosty=prosty,
                             url=adresy[0] if adresy else ''))
        elif s == 'role':
            rok, cela, scena = texty
            postava, _, titul = cela.partition(' – ')
            d[s].append(dict(rok=int(rok), postava=postava, titul=titul, scena=scena, foto=foto_id(radek['elements'])))
        elif s == 'aktivity':
            d[s].append(dict(nazev=texty[-1], dila=texty[:-1], foto=foto_id(radek['elements'])))
        elif s == 'oceneni':
            postava, titul, rok = [x.strip() for x in ' '.join(texty[1:]).rsplit(',', 2)]
            d[s].append(dict(nazev=texty[0], postava=postava, titul=titul, rok=rok))
        elif s == 'tisk':
            d[s].append(dict(zdroj=texty[-1], titulek=texty[-2], perex=' '.join(texty[:-2]), url=adresy[0],
                             dalsi=adresy[1:], foto=foto_id(radek['elements'])))
        elif s == 'media':
            popis = next(e['c'][0] for e in prvky if e['A?'] == 'H' and e['c'][0]['A?'] == 'K')
            nazev = cisty(radek['label']).replace('prostějovský superstar', 'Prostějovský Superstar')
            video = zdroj['F'][0]['id'] in radek['elements']
            d[s].append(dict(nazev=nazev[0].upper() + nazev[1:], popis=odstavce(texts(popis)), url=adresy[0], video=video,
                             foto=None if video else foto_id(radek['elements'])))
    d['role'].sort(key=lambda r: -r['rok'])
    d['terminy'].sort(key=lambda t: t['kdy'])

    def text_strany(n):
        return [t for e in strany[n]['E'] for t in texts(e)]
    vzdelani = []
    for bunka in strany[2]['E'][0]['c'].values():
        obor, skola, obdobi = map(cisty, bunka['B']['A']['C']['A'])
        roky = re.findall(r'\d{4}', obdobi)
        vzdelani.append(dict(obor=obor, skola=skola, obdobi=obdobi, od=int(roky[0]), do=int(roky[1]) if len(roky) > 1 else None))
    return d, text_strany(1), text_strany(2)[1:], vzdelani, text_strany(24)


def strukturovana_data(terminy):
    osoba = {'@type': 'Person', '@id': '#pavel', 'name': 'Pavel Režný', 'jobTitle': ['Herec', 'Zpěvák', 'Dirigent'],
             'email': MAIL, 'worksFor': {'@type': 'TheaterGroup', 'name': 'Divadlo J. K. Tyla v Plzni'},
             'sameAs': ['https://www.instagram.com/pavel_rezny/', 'https://www.facebook.com/pavel.rezny.5/']}
    return json.dumps({'@context': 'https://schema.org', '@graph': [osoba]}, ensure_ascii=False).replace('<', '\\u003c')


def sestav(db):
    d, bio, vzd_text, vzdelani, nabidka = nacti(db)
    solisti = []
    for jmeno, x, z, vyska in DEKOVACKA:
        w, h = ROZMERY['solo'][jmeno]
        uzce = dict(zip(('x', 'y', 'z', 'vyska'), DEKOVACKA_UZCE[jmeno]))
        solisti.append(dict(src=f'img/solo/{jmeno}.webp', w=w, h=h, x=x, z=z, vyska=vyska, uzce=uzce))
    kusy = defaultdict(int)
    for t in d['terminy']:
        kusy[zaklad(t['prosty'])] += 1
    sablona = Template((ZDE / 'sablona.html').read_text())
    return sablona.substitute(
        ld=strukturovana_data(d['terminy']), nejblizsi=nejblizsi(d['terminy']),
        bio=cisty(bio[1]), citat=cisty(bio[2].strip('“”„')), pribeh=odstavce([bio[3], bio[4].rstrip('”“')]),
        foto_bio=obrazek('bio', 'Pavel Režný', '(max-width: 900px) 100vw, 46vw'),
        vzdelani_text=odstavce(vzd_text), vzdelani=html_vzdelani(vzdelani),
        role=html_role(d['role']), pocet_roli=len(d['role']),
        aktivity=html_aktivity(d['aktivity']), oceneni=html_oceneni(d['oceneni']),
        thalie=vyrez('thalie', 'Pavel Režný s křišťálovou Cenou Thálie přes rameno'),
        tisk=html_tisk(d['tisk']), media=html_media(d['media']),
        terminy=html_terminy(d['terminy'], fotky_kusu(d['role'])) or '<p>Momentálně nejsou vypsané žádné termíny.</p>',
        nabidka=odstavce([nabidka[-1], nabidka[0].lstrip('“').replace('emailem', 'e-mailem'), nabidka[1].rstrip('„')]),
        foto_nabidka=obrazek('nabidka', 'Pavel Režný zpívá na koncertě', '(max-width: 900px) 100vw, 60vw'),
        foto_kontakt=obrazek('kontakt', 'Ruce Pavla Režného na klaviatuře klavíru', '(max-width: 900px) 100vw, 50vw'),
        solisti=json.dumps(solisti, separators=(',', ':')), mail=MAIL,
    )


if __name__ == '__main__':
    with closing(connect()) as db:
        initialize(db)
        (ZDE / 'index.html').write_text(sestav(db))
