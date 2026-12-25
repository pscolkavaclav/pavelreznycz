import json
import re
import unittest
from collections import Counter

from content_db import (PREFIX, ROOT, SOURCE, connect, document, initialize,
                        render, set_hidden)


class SiteTest(unittest.TestCase):
    def setUp(self):
        self.db = connect(":memory:")
        self.addCleanup(self.db.close)
        initialize(self.db)

    def test_complete_document(self):
        counts = Counter(row[0] for row in self.db.execute("SELECT section FROM items"))
        self.assertEqual(counts, dict(role=36, aktivity=6, oceneni=9,
                                      tisk=19, media=6, terminy=66))
        payload = render(self.db).decode().split(PREFIX)[1]
        encoded, _ = json.JSONDecoder().raw_decode(payload)
        self.assertEqual(json.loads(encoded), json.loads(SOURCE))

    def test_local_files(self):
        paths = set(re.findall(r"_assets/[a-zA-Z0-9_./-]+", SOURCE))
        self.assertGreater(len(paths), 180)
        for path in paths:
            self.assertGreater((ROOT / "public" / path).stat().st_size, 0)

    def test_hide_and_restore(self):
        original = document(self.db)
        rows = list(self.db.execute("SELECT * FROM items"))
        for row in rows:
            set_hidden(self.db, row["id"], True)
        initialize(self.db)
        hidden = json.dumps(document(self.db))
        for row in rows:
            for element in json.loads(row["elements"]).values():
                self.assertNotIn(element["_"], hidden)
            set_hidden(self.db, row["id"], False)
        self.assertEqual(document(self.db), original)
        with self.assertRaises(ValueError):
            set_hidden(self.db, 900, True)

    def test_one_date(self):
        first = self.db.execute("SELECT * FROM items WHERE section='terminy' ORDER BY id").fetchone()
        set_hidden(self.db, first["id"], True)
        expected = json.loads(SOURCE)
        before = expected["page"]["A"]["A"][first["page"]]["E"]
        after = document(self.db)["page"]["A"]["A"][first["page"]]["E"]
        self.assertEqual([e["_"] for e in after], [e["_"] for e in before if e != before[1]])
        self.assertEqual(sorted(e["A"] for e in after), sorted(e["A"] for e in before)[:-1])

    def test_pages(self):
        from build import build
        html = build(self.db)
        self.assertIn('<h1>Pavel', html)
        self.assertIn('<details id="upcoming" name="dock"', html)
        self.assertEqual(html.count('name="dock"'), 2)
        self.assertIn("timeZone: 'Europe/Prague'", html)
        self.assertIn('photos/tisk-novinky-portret.webp', html)
        self.assertTrue((ROOT / '.nojekyll').is_file())
        for path in re.findall(r'(?:src|href)="(?!https?:|mailto:|#)([^"]+)"', html):
            self.assertTrue((ROOT / path.split('?')[0]).is_file(), path)
        dates = re.findall(r'<time datetime="([^"]+)"', html)
        self.assertEqual(len(dates), 66)
        self.assertEqual(dates, sorted(dates))
        set_hidden(self.db, 77, True)
        self.assertEqual(build(self.db).count('<time '), 65)

    def test_portfolio_sections(self):
        from build import build
        from html import unescape
        html = build(self.db)
        sections = dict(re.findall(r'<section id="(\w+)">(.*?)</section>', html, re.S))
        for key, count in dict(vzdelani=5, role=36, aktivity=6, oceneni=9,
                               tisk=23, media=6, program=66).items():
            self.assertEqual(sections[key].count('<article>'), count, key)
        self.assertIn('Domluvit spolupráci', sections['nabidka'])
        self.assertIn('CrossFit', sections['bio'])
        self.assertIn('<video controls', sections['media'])
        self.assertEqual(sections['role'].count('<img '), 36)
        self.assertEqual(sections['tisk'].split('<details>')[0].count('<article>'), 4)
        self.assertEqual(sections['tisk'].count('<article><img '), 23)
        originals = json.dumps(json.loads(SOURCE)['page']['A']['A'])
        for url in set(re.findall(r'https?://[^" ]+', originals)):
            self.assertIn(f'href="{url}"', unescape(html))
        for anchor in re.findall(r'href="#([^"]+)"', html):
            self.assertIn(f'id="{anchor}"', html)
        set_hidden(self.db, 76, True)
        self.assertNotIn('<video', build(self.db))

    def test_updates(self):
        from build import build
        html = build(self.db)
        march = html.split('<summary>Březen 2027</summary>')[1].split('</details>')[0]
        self.assertEqual(len(set(re.findall(r'eventId=(\d+)', march))), 17)
        self.assertEqual(march.count('Zadáno'), 3)
        self.assertIn('Vyprodáno', march)
        self.assertNotIn('Zeptat se', html)
        self.assertIn('hudební režie CD', html)
        self.assertIn('Jsme (nejen) muzikál!', html)
        self.assertEqual(html.count('open.spotify.com/track/'), 4)

    def test_external_links(self):
        from build import build
        for tag in re.findall(r'<a [^>]+>', build(self.db)):
            if re.search(r'href="(?:https?:)?//', tag):
                self.assertIn('target="_blank"', tag)
                self.assertIn('rel="noopener"', tag)
            else:
                self.assertNotIn('target=', tag)

    def test_mobile_navigation(self):
        from build import build
        html = build(self.db)
        menu = html.split('<nav id="menu"')[1].split('</nav>')[0]
        anchors = re.findall(r'href="#([^"]+)"', menu)
        self.assertEqual(anchors, re.findall(r'<(?:body|section|footer) id="([^"]+)"', html))
        self.assertIn('popovertarget="menu"', html)
        header = html.split('<header>')[1].split('</header>')[0]
        self.assertIn('<h1>Pavel Režný</h1>', header)
        self.assertIn('Herec / Zpěvák / Dirigent', header)
        self.assertEqual(len(set(re.findall(r'data-title="([^"]+)"', header))), 11)
        self.assertIn('class="shows"', header)
        self.assertIn('href="#media">Videa</a>', menu)
        self.assertNotIn('<output>', header)
        self.assertIn('class="dots"', header)
        self.assertNotRegex(html, '[↗↓↑]')
        self.assertNotIn('<p>Pavel Režný</p>', html)
        quick = html.split('<div class="quick">')[1].split('</div>')[0]
        self.assertEqual(re.findall(r'href="#(\w+)"', quick),
                         ['bio', 'oceneni', 'program', 'kontakt'])
        self.assertIn('photos/dracula-dekovacka.jpg', header)
        self.assertLess(html.index('class="shows"'), html.index('id="program"'))
        self.assertIn('src="stage.js?v=5"', html)
        social = html.split('<div class="social">')[1].split("</div>")[0]
        self.assertEqual(re.findall(r'aria-label="([^"]+)"', social), ["Instagram", "Facebook", "E-mail"])

    def test_seo(self):
        from build import build
        html = build(self.db)
        url = 'https://pavelrezny.cz/'
        self.assertNotIn('github.io', html)
        self.assertNotIn('noindex', html)
        self.assertIn(f'<link rel="canonical" href="{url}">', html)
        self.assertIn(f'<meta property="og:url" content="{url}">', html)
        image = re.search(r'og:image" content="([^"]+)"', html)[1]
        self.assertTrue(image.startswith(url))
        self.assertTrue((ROOT / image.removeprefix(url)).is_file())
        data = json.loads(re.search(r'ld\+json">(.*?)</script>', html, re.S)[1])
        self.assertEqual([x['@type'] for x in data['@graph']], ['WebSite', 'ProfilePage', 'Person'])
        for key in ('role', 'aktivity'):
            section = html.split(f'<section id="{key}">')[1].split('</section>')[0]
            self.assertNotIn('alt=""', section)
        self.assertIn(url + 'sitemap.xml', (ROOT / 'robots.txt').read_text())
        for page in ('page.html', 'redesign/index.html', 'experiment/index.html', 'experiment/data/index.html'):
            self.assertIn('content="noindex"', (ROOT / page).read_text(), page)
