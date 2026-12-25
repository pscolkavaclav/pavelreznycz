# Pavel Režný — experiment

Otevřete index.html. Web funguje i v podsložce bez instalace závislostí.

Složka data obsahuje jednorázovou kopii projektu bez historie Gitu. Generátor čte zveřejněné sekce z data/index.html. Při úpravě obsahu, template.html nebo stage.html spusťte v této složce `python3 generate.py`. Vzhled a interakce se upravují přímo ve web.css a web.js.

Pro lokální kontrolu v Linuxu s Python Playwright a Chromium spusťte `python3 check.py`. Přepíše náhledy 1366.png a 390.png.
