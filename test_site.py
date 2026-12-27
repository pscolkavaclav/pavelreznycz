import json
import re
import tempfile
import unittest
from datetime import datetime, timedelta
from html import unescape
from pathlib import Path

from build import DATA, PRAHA, ROOT, WEB, archivuj, nacti, sestav, udalosti, zacatek

TED = datetime(2027, 1, 10, 12, tzinfo=PRAHA)


def termin(datum, **zmeny):
    return {'datum': datum, 'nazev': 'Rebecca', 'misto': 'Nová scéna DJKT', 'stav': 'Vstupenky',
            'odkaz': 'https://example.com/', **zmeny}


def sekce(html, nazev):
    return html.split(f'<section id="{nazev}">')[1].split('</section>')[0]


class DataTest(unittest.TestCase):
    def test_terminy(self):
        for soubor in [DATA / 'terminy.json', *(DATA / 'archiv').glob('*.json')]:
            terminy = json.loads(soubor.read_text(encoding='utf-8'))
            for t in terminy:
                with self.subTest(soubor=soubor.name, termin=t):
                    self.assertRegex(t['datum'], r'^\d{4}-\d\d-\d\dT\d\d:\d\d$')
                    zacatek(t)
                    self.assertTrue(t['nazev'] and t['stav'])
                    self.assertIn(t.get('misto'), [None, *nacti('mista')])
                    self.assertRegex(t.get('odkaz') or 'https://', r'^https?://')
                    if soubor.parent.name == 'archiv':
                        self.assertEqual(t['datum'][:4], soubor.stem)

    def test_soubory_existuji(self):
        zdroje = ''.join((ROOT / f).read_text(encoding='utf-8') for f in ('index.html', 'style.css'))
        cesty = set(re.findall(r'(?:photos|public)/[\w./-]+', zdroje))
        self.assertGreater(len(cesty), 70)
        for cesta in cesty:
            self.assertTrue((ROOT / cesta).is_file(), cesta)
        # Na web se nahrávají celé složky, nemají v nich zůstávat nepoužité soubory.
        for slozka in ('photos', 'public'):
            for soubor in (ROOT / slozka).rglob('*'):
                if soubor.is_file():
                    self.assertIn(soubor.relative_to(ROOT).as_posix(), cesty)


class TerminyTest(unittest.TestCase):
    def test_archivace(self):
        with tempfile.TemporaryDirectory() as docasna:
            slozka = Path(docasna)
            stary, hranice, novy = (termin(d) for d in ('2026-12-31T19:00', '2027-01-03T12:00', '2027-04-01T19:00'))
            starsi = termin('2027-01-02T19:00')
            (slozka / 'terminy.json').write_text(json.dumps([novy, stary, hranice, starsi]), encoding='utf-8')
            self.assertEqual(archivuj(TED, slozka), [hranice, novy])
            self.assertEqual(archivuj(TED, slozka), [hranice, novy])
            obsah = lambda f: json.loads((slozka / f).read_text(encoding='utf-8'))
            self.assertEqual(obsah('terminy.json'), [hranice, novy])
            self.assertEqual(obsah('archiv/2026.json'), [stary])
            self.assertEqual(obsah('archiv/2027.json'), [starsi])
            # Další archivace přidává a nic nepřepisuje.
            archivuj(TED + timedelta(days=120), slozka)
            self.assertEqual(obsah('archiv/2027.json'), [starsi, hranice, novy])
            self.assertEqual(obsah('terminy.json'), [])

    def test_zobrazeni(self):
        html = sekce(sestav([termin('2027-01-09T19:00'), termin('2027-01-10T10:00'),
                             termin('2027-04-05T19:00', stav='Vyprodáno', odkaz=None)], TED), 'program')
        self.assertEqual(html.count('<span class="past">Proběhlo</span>'), 1)
        self.assertEqual(html.count('class="ticket"'), 1)
        self.assertIn('<details open><summary>Duben 2027</summary>', html)
        self.assertIn('<span>Vyprodáno</span>', html)
        self.assertIn('Momentálně nejsou', sestav([], TED))

    def test_vsechny_mesice(self):
        html = sestav([termin(f'2028-{m:02}-01T19:00') for m in range(1, 13)], TED)
        self.assertEqual(sekce(html, 'program').count('<summary>'), 12)

    def test_udalosti(self):
        skript = udalosti([termin('2027-07-05T19:00'), termin('2027-01-20T19:00', stav='Zadáno'),
                           termin('2027-01-22T19:00', stav='Zrušeno'),
                           termin('2027-01-21T19:00', misto=None), termin('2027-01-01T19:00')], nacti('mista'), TED)
        [udalost] = json.loads(re.search(r'>(.*)</script>', skript)[1])['@graph']
        self.assertEqual(udalost['startDate'], '2027-07-05T19:00:00+02:00')
        self.assertEqual(udalost['location']['address']['addressLocality'], 'Plzeň')
        self.assertEqual(udalosti([], {}, TED), '')


class StrankaTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = sestav(nacti('terminy'), TED)

    def test_nejblizsi_terminy_pri_nacteni(self):
        terminy = [termin(f'2027-01-{den:02}T10:00') for den in range(10, 15)]
        html = sestav(terminy, TED)
        for trida in ('shows', 'dates'):
            karty = html.split(f'<div class="{trida}">')[1].split('</div>')[0]
            self.assertEqual(re.findall(r'datetime="([^"]+)"', karty),
                             [t['datum'] + ':00' for t in terminy[1:4]])
        self.assertIn('<details id="upcoming" name="dock">', html)
        for data in ([], terminy[:1]):
            html = sestav(data, TED)
            self.assertIn('<div class="playbill" hidden>', html)
            self.assertIn('<details id="upcoming" name="dock" hidden>', html)

    def test_sekce(self):
        for nazev, pocet in {'oceneni': 'oceneni', 'vzdelani': 'vzdelani', 'role': 'role',
                             'aktivity': 'aktivity', 'tisk': 'tisk', 'media': 'videa'}.items():
            self.assertEqual(sekce(self.html, nazev).count('<article>'), len(nacti(pocet)), nazev)
        self.assertNotIn('$', self.html)

    def test_odkazy(self):
        for tag in re.findall(r'<a [^>]+>', self.html):
            venku = re.search(r'href="https?:', tag)
            self.assertEqual(bool(venku), 'target="_blank" rel="noopener"' in tag, tag)
        for kotva in re.findall(r'href="#([^"]+)"', self.html):
            self.assertIn(f'id="{kotva}"', self.html)
        zkratky = self.html.split('<div class="quick">')[1].split('</div>')[0]
        self.assertEqual(re.findall(r'href="#([^"]+)">([^<]+)</a>', zkratky),
                         [('nahoru', 'Úvod'), ('bio', 'Bio'), ('oceneni', 'Ocenění'),
                          ('program', 'Termíny'), ('nabidka', 'Spolupráce')])
        menu = self.html.split('<nav id="menu"')[1].split('</nav>')[0]
        self.assertEqual(re.findall(r'href="#([^"]+)"', menu),
                         re.findall(r'<(?:body|section|footer) id="([^"]+)"', self.html))

    def test_vyhledavace(self):
        self.assertNotIn('github.io', self.html)
        self.assertNotIn('noindex', self.html)
        self.assertIn(f'<link rel="canonical" href="{WEB}">', self.html)
        self.assertIn(f'<meta property="og:url" content="{WEB}">', self.html)
        obrazek = re.search(r'og:image" content="([^"]+)"', self.html)[1]
        self.assertTrue((ROOT / obrazek.removeprefix(WEB)).is_file())
        osoba = json.loads(re.search(r'ld\+json">(.*?)</script>', self.html, re.S)[1])['@graph'][2]
        self.assertEqual(osoba['name'], 'Pavel Režný')
        for nazev in ('role', 'aktivity'):
            self.assertNotIn('alt=""', sekce(self.html, nazev))
        self.assertIn(f'{WEB}sitemap.xml', (ROOT / 'robots.txt').read_text())

    def test_bez_canvy(self):
        self.assertNotRegex(unescape(self.html).lower(), r'canva|_assets')


if __name__ == '__main__':
    unittest.main()
