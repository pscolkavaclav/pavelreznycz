# Redesign webu Pavla Režného

Samostatná statická verze webu. Po publikování z větve `main` poběží na
https://pscolkavaclav.github.io/pavlik-test/redesign/ bez jakéhokoli buildu na serveru.

## Myšlenka

Bílé jeviště a tři reflektory, červený, zelený a modrý, za herce, zpěváka a dirigenta. Dohromady dávají bílé světlo.
Kde postava některý z nich zakryje, vznikne barevný stín. Žlutá, růžová a azurová jsou zároveň barvy sekcí.
Písmo Anybody se umí zúžit i roztáhnout, takže jméno každé role vyplní řádek jinak.

## Úpravy

- Obsah se bere ze stejné databáze jako původní web (`content_db.py`). Po skrytí nebo obnovení položky spusťte z kořene repozitáře `python3 redesign/sestav.py`.
- Šablona je `sablona.html`, vzhled `css/styl.css`, chování `js/web.js`, 3D scéna `js/jeviste.js`. Soubor `index.html` je generovaný.
- Odehraná představení se skrývají sama podle data v prohlížeči návštěvníka.
- Náhled: `python3 -m http.server` v kořeni a http://localhost:8000/redesign/. Otevření souboru přímo z disku nestačí, prohlížeč z něj nenačte moduly.
- Nová role potřebuje fotografii v `img/foto/`, výřez s průhledným pozadím v `img/role/` a jejich rozměry v `img/rozmery.json`.

## Technologie

three.js (WebGL 2) bez frameworku, nativní moduly, `popover`, `dialog`, View Transitions, animace vázané na scroll a obrázky AVIF.
Bez WebGL, bez JavaScriptu i se zapnutým omezením pohybu zůstává celý obsah dostupný.
Písma Anybody a Schibsted Grotesk mají licenci OFL, three.js licenci MIT.
