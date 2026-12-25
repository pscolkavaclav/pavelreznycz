# Pravidla pro každý nový chat v tomto projektu

## Jak spolu mluvíme

Vždy piš česky a srozumitelně pro člověka bez zkušeností s IT. Platí to i pro průběžné zprávy, dotazy a chyby. Říkej „uložit verzi“ místo „commit“, „odeslat online“ místo „push“ a „začlenit do hlavní verze“ místo „merge“. Vysvětli, co se změní a co to pro uživatele znamená.

## Začátek každého nového chatu

1. Při první zprávě ještě před řešením zadání zkontroluj stav projektu a pracovní složky (`git status`, `git worktree list`). Stáhni aktuální stav z GitHubu (`git fetch origin`). Pokud systémový Git na tomto Macu nefunguje, použij Git z Codexu. Do PATH přidej na začátek `$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/git/bin` a nastav `GIT_EXEC_PATH=$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/git/libexec/git-core`. Pokud přímé odeslání nemá přihlášení, použij propojení GitHubu v Codexu.
2. Každému novému chatu založ vlastní jedinečnou větev `codex/<téma>-<jedinečné-id>` z aktuálního `origin/main` ve vlastní pracovní složce (`git worktree add --no-track -b <větev> <nová-složka> origin/main`). Pokud už má chat vlastní oddělenou složku, využij ji. Ověř, že vychází z aktuální hlavní verze, a veškerou práci dělej v ní. Nepřepínej větev ve složce sdílené s jiným chatem.
3. Chraň rozpracované změny i místní data včetně `content.sqlite3`. Nic nepřepisuj a místní databázi neposílej online. Pokud aktualizaci nebo oddělení práce nelze bezpečně zajistit, vysvětli překážku před zahájením úprav.

## Úpravy termínů představení

Když chce uživatel termín přidat, změnit nebo odstranit, upravuj **jen `data/terminy.json`**. Soubor `index.html` nikdy neupravuj ručně, vytváří ho `build.py`. Každý termín je jeden řádek:

```json
{"datum": "2027-04-05T19:00", "nazev": "Rebecca", "misto": "Nová scéna DJKT", "stav": "Vstupenky", "odkaz": "https://…"}
```

- `datum` je začátek v českém čase ve tvaru `RRRR-MM-DDTHH:MM`. Když uživatel neřekne rok, vezmi nejbližší budoucí a v odpovědi ho uveď.
- `nazev` piš přesně stejně jako u ostatních termínů téhož představení.
- `misto` musí existovat v `data/mista.json`. Nové místo tam nejdřív přidej s ověřenou adresou. Když místo neznáš, dej `null`.
- `stav` je text vpravo: `Vstupenky` (žluté tlačítko), `Vyprodáno`, `Zadáno` (uzavřené představení), `Zrušeno` nebo vlastní text.
- `odkaz` je adresa konkrétního termínu, nebo `null`. Bez odkazu se zobrazí jen text ze `stav`.

Postup:

1. **Přidání:** nejdřív ověř, že termín se stejným datem a časem v souboru ještě není. Chybí-li datum, čas nebo název, zeptej se. Nic si nedomýšlej, hlavně ne odkaz a místo. Na pořadí řádků nezáleží.
2. **Změna:** najdi termín podle data a názvu a uprav jen požadované údaje. Odpovídá-li zadání víc termínů, zeptej se, který to je.
3. **Odstranění:** smaž celý řádek. Zrušené představení, o kterém mají diváci vědět, nemaž, ale nastav mu `"stav": "Zrušeno"` a `"odkaz": null`.
4. **Kontrola:** spusť `python3 build.py` a `python3 -m unittest`. Zkontroluj, že se v `git diff` změnily jen požadované termíny a případně termíny přesunuté do archivu. Ulož `data/` i `index.html` společně.
5. **Shrnutí:** uživateli vypiš den, datum, čas a název každého změněného termínu.

O proběhlé termíny se nestarej, neoznačuj je a nemaž. Štítek „Proběhlo“ i přesun do `data/archiv/<rok>.json` po týdnu jsou automatické. Archiv upravuj, jen když si o to uživatel výslovně řekne.

## SEO a AI SEO

Web mají správně najít a pochopit vyhledávače i AI asistenti. Při každé úpravě obsahu zkontroluj, čeho z toho se týká, i když to uživatel nezmíní:

- **Titulek a popis:** `<title>`, `description` a údaje pro sdílení (`og:`) jsou v `sablona.html`. Při podstatné změně obsahu je uprav, aby mu odpovídaly.
- **Údaje o Pavlovi:** blok `Person` v `sablona.html` se negeneruje z dat. Při změně ocenění, vzdělání, angažmá, profese nebo profilů na sítích uprav viditelný obsah i tento blok, aby si neodporovaly. Do bloku patří jen to, co je na webu vidět.
- **Termíny:** události `TheaterEvent` vytváří `build.py` z `data/terminy.json` a `data/mista.json`. Ručně je nepiš. Termín bez místa se do nich nedostane, proto místo doplň, kdykoliv je ověřené.
- **Struktura:** na stránce je jediný `h1`, sekce mají `h2` a karty `h3`. Důležité informace musí být jako text přímo v HTML, ne jen v obrázku nebo načtené až skriptem.
- **Srozumitelná fakta:** uváděj celá jména, roli, představení, divadlo a rok tak, aby údaj dával smysl i samostatně a AI ho mohla správně citovat. Nic si nedomýšlej.
- **Popisy fotografií:** každá obsahová fotografie má český popis, kdo a v jaké roli nebo situaci na ní je. V datech je to `popis_fotky`, v šabloně `alt`. U rolí se popis bez `popis_fotky` vytvoří z názvu role.
- **Adresy a přístup:** všude používej `https://pavelrezny.cz/`. Případnou novou stránku přidej do `sitemap.xml` a odkaž na ni z webu. Neblokuj vyhledávače ani AI v `robots.txt` a nepřidávej `noindex`, pokud si to uživatel výslovně nepřeje.
- **Žádné triky:** nepoužívej skrytý text, nepřirozené opakování klíčových slov ani smyšlené údaje.

Po úpravě spusť `python3 build.py` a `python3 -m unittest`.

## Obrázky

Nové fotografie ukládej do `photos/` jako WebP (kvalita kolem 85, delší strana nejvýš 1600 bodů). Jediná výjimka je `photos/pavel-rezny.jpg`, náhled pro sdílení na sociálních sítích, který musí zůstat v JPG. Nepoužité obrázky maž, kontroluje to i test.

## Automatické ukládání

Po každé dokončené ucelené úpravě zkontroluj výsledek a automaticky vytvoř místní commit se stručným českým popisem. Zahrň pouze vlastní změny k zadání. Nečekej na souhlas s místním uložením. Nevytvářej prázdné commity. Při dalších připomínkách pokračuj ve stejné větvi až do uzavření práce.

## Automatické řešení konfliktů

Při každém střetu změn mezi větvemi vyřeš konflikt samostatně. Na řešení se uživatele nikdy neptej a nevyžaduj další potvrzení. Porovnej obě verze se společným základem, zachovej slučitelné úpravy z obou stran a rozpory rozhodni podle aktuálního zadání a účelu změn. Nepřebírej slepě celou jednu verzi. U generovaných souborů nejprve sjednoť zdroje a výstupy znovu sestav.

Zkontroluj výsledek, ověř, že nezůstaly nevyřešené konflikty, spusť příslušné testy, oprav případné chyby a ulož výsledek. Pokračuj v původním úkolu. Pokud se mezitím hlavní verze změnila, postup zopakuj. Pokud ani po opravách nelze bezpečně ověřit výsledek, zachovej obě verze, nic nepublikuj ani nemaž a stručně oznam překážku bez dotazu.

## Dokončení práce

Po dokončení vždy stručně shrň výsledek a sám se zeptej „Vyhovuje ti výsledek? Mám změny poslat online a práci uzavřít?“ Pokud nejsou žádné změny k odeslání, zeptej se jen na spokojenost a uzavření. Dokud uživatel nesouhlasí, nic neodesílej ani nemaž. Pouhé zavření okna nebo mlčení není souhlas.

Souhlas s uzavřením práce nebo pokyn jako „pošli online“ či „pošli ven“ znamená provést následující kroky bez dalšího potvrzení. Pokud už uživatel tento pokyn dal, neptej se znovu.

1. Ověř, že jsou všechny požadované změny uložené a zkontrolované. Znovu stáhni aktuální stav z GitHubu a ověř slučitelnost s hlavní verzí.
2. Odešli pracovní větev na GitHub a začleň ji do `main` podle pravidel projektu. Samotné odeslání větve nestačí.
3. Ověř přímo na GitHubu, že hlavní verze obsahuje výsledek. Až poté automaticky smaž vzdálenou i místní pracovní větev tohoto chatu a odstraň jeho dočasnou pracovní složku, pokud v ní nezůstala neuložená práce ani místní data. U prázdné větve po schválení uzavření stačí ověřit, že neobsahuje žádné vlastní změny, a uklidit ji.
4. Nikdy nemaž hlavní větev, původní složku projektu ani práci jiného chatu. Konflikty vyřeš podle pravidel výše. Dokud není začlenění ověřené, zachovej pracovní větev. Stručně oznam, co je online, co bylo uklizeno a co případně zbývá.
