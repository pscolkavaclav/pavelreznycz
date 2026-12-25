# Redesign webu Pavla Režného

Samostatná statická verze webu na https://pscolkavaclav.github.io/pavlik-test/redesign/. GitHub Pages ji publikuje z větve `main` bez buildu.

## Myšlenka

Tmavé jeviště, barvy fraku (půlnoční modř, perleť, červený karafiát) a jedna čára světla: stopa taktovky, kterou vede návštěvník.

- **Úvod:** světlo kreslí tři profese. Herec je obrys postavy, zpěvák hlasová vlna, dirigent čtyřdobé gesto. Kurzor taktovku převezme a světlo osvětluje reliéf portrétu.
- **Nadpisy:** písmo Anybody se u kurzoru roztáhne jako harmonika, šířka řádku se nemění.
- **Vzdělání:** časová osa ze strun, na které se dá brnknout.
- **Role:** 36 rolí jsou tři oktávy. Každá klávesa zahraje tón a herec se v částicích promění v další postavu. Při posouvání stránky se fotky jen rychle prolnou, aby byl pořád vidět člověk.
- **Termíny:** po najetí se ukáže fotografie z inscenace, pokud je mezi rolemi.
- **Kontakt:** děkovačka, štych sleduje kurzor, na jeviště se dají házet karafiáty a postavy se ukloní.

## Úpravy

- Obsah se bere ze stejné databáze jako původní web (`content_db.py`). Po skrytí nebo obnovení položky spusťte z kořene repozitáře `python3 redesign/sestav.py`.
- Šablona je `sablona.html`, vzhled `css/styl.css`. Soubor `index.html` je generovaný.
- `js/web.js` řídí stránku, `js/jeviste.js` 3D scény, `js/harmonika.js` nadpisy a `js/zvuk.js` tóny. Zvuk začne až prvním stiskem klávesy, potom zní i při posouvání rolí a dá se vypnout.
- Odehraná představení se skrývají sama podle data v prohlížeči návštěvníka.
- Náhled: `python3 -m http.server` v kořeni a http://localhost:8000/redesign/. Otevření souboru přímo z disku nestačí, prohlížeč z něj nenačte moduly.
- Nová role potřebuje fotografii v `img/foto/`, výřez s průhledným pozadím v `img/role/` a jejich rozměry v `img/rozmery.json`.

## Technologie

three.js (WebGL 2) s vlastními shadery, Web Audio, variabilní písmo, nativní moduly, `popover`, `dialog`, View Transitions, animace vázané na scroll a obrázky AVIF.
Bez WebGL, bez JavaScriptu i se zapnutým omezením pohybu zůstává celý obsah dostupný.
Písma Anybody a Schibsted Grotesk mají licenci OFL, three.js licenci MIT.
