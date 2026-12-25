# Pavel Režný

Zdrojové soubory webu **https://pavelrezny.cz/**. Web je jedna statická stránka bez knihoven a bez databázového serveru.

## Jak přidat nebo upravit termín

Všechny aktuální termíny jsou v souboru [`data/terminy.json`](data/terminy.json), každý na jednom řádku:

```json
{"datum": "2027-04-05T19:00", "nazev": "Rebecca", "misto": "Nová scéna DJKT", "stav": "Vstupenky", "odkaz": "https://…"},
```

| Údaj | Význam |
| --- | --- |
| `datum` | Den a čas začátku v českém čase, ve tvaru rok-měsíc-denThodina:minuta |
| `nazev` | Název představení |
| `misto` | Místo ze souboru `data/mista.json`, nebo `null`, když není známé. Na stránce se neukazuje, slouží vyhledávačům |
| `stav` | Text vpravo: `Vstupenky`, `Vyprodáno`, `Zadáno`, `Zrušeno` nebo vlastní |
| `odkaz` | Adresa pro nákup či informace, nebo `null` |

Na pořadí řádků nezáleží. Řádky odděluje čárka, za posledním být nesmí. Po uložení změny do hlavní verze na GitHubu se stránka sestaví sama.

Odstranění znamená smazat celý řádek. Termíny může upravit i AI (Claude, Codex), stačí jí napsat třeba „Přidej Rebeccu 5. dubna v 19:00“. Přesný postup má v [`AGENTS.md`](AGENTS.md).

## Co se děje automaticky

- Proběhlé představení (3 hodiny po začátku) má místo tlačítka šedý štítek „Proběhlo“.
- Po týdnu termín ze stránky zmizí a přesune se do archivu `data/archiv/<rok>.json`. Archiv se na stránku nenačítá.
- Obojí obstarává `.github/workflows/web.yml` každou noc a po každé úpravě dat. Mezi sestaveními hlídá čas i samotná stránka.

## Složky a soubory

| Soubor | Obsah |
| --- | --- |
| `data/` | Termíny, archiv, role, aktivity, ocenění, vzdělání, tisk a videa |
| `sablona.html` | Kostra stránky a stálé texty |
| `style.css`, `stage.js` | Vzhled a chování |
| `build.py` | Ze šablony a dat sestaví `index.html` a archivuje staré termíny |
| `index.html` | Hotová stránka. Neupravovat ručně, při sestavení se přepíše |
| `photos/`, `public/` | Fotografie, ikony, písma a video |

Na doménu (Cloudflare) patří `index.html`, `style.css`, `stage.js`, `robots.txt`, `sitemap.xml`, `photos/` a `public/`.

## Práce na počítači

Stačí Python 3.10 nebo novější, nic dalšího se neinstaluje (na Windows navíc `pip install tzdata`).

```sh
python3 build.py             # sestaví stránku
python3 -m http.server 3000  # náhled na http://localhost:3000/
python3 -m unittest -v       # zkontroluje data i stránku
```
