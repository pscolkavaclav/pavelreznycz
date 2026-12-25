# Pavel Režný

[Veřejný web](https://pscolkavaclav.github.io/pavelreznycz/) používá přímo `index.html`, `style.css` a soubory v `photos/` a `public/_assets/`. GitHub Pages publikuje kořen větve `main`. Soubor `.nojekyll` umožňuje načítat i složky s podtržítkem.

Hlavní adresa webu je https://pavelrezny.cz/ (Cloudflare). Míří na ni kanonická adresa, náhled pro sdílení i strukturovaná data v `page.html`. Na doménu patří `index.html`, `style.css`, `stage.js`, `robots.txt`, `sitemap.xml`, `photos/` a `public/`. Zkušební verze v `redesign/` a `experiment/` mají zákaz indexování.

## Úpravy webu

Šablona je v `page.html`. Po změně šablony nebo viditelnosti položek v SQLite spusťte `python3 build.py` a publikujte aktualizovaný `index.html`. Pro náhled otevřete tento soubor v prohlížeči. Databáze je lokální, sestavení v nové kopii bez databáze použije všechny výchozí položky. Skrytí položek nezajišťuje soukromí zdrojových dat.

## Původní lokální verze

Stačí Python 3.10 nebo novější s podporou SQLite. V kořeni repozitáře spusťte

```sh
python3 server.py
```

Otevřete http://localhost:3000/. První spuštění automaticky založí `content.sqlite3`. Soubor se neukládá do Gitu. Při nasazení jej uchovejte na trvalém úložišti a zálohujte. Vestavěný HTTP server slouží pro lokální vývoj a testování.

## Správa obsahu

Změny se projeví po obnovení stránky. Příkazy spouštějte v druhém terminálu. Číslo v prvním sloupci výpisu je ID. Příklad skryje a následně obnoví jeden termín.

```sh
python3 content_db.py list
python3 content_db.py list terminy
python3 content_db.py hide 77
python3 content_db.py restore 77
```

| Filtr | Položky | Počet |
| --- | --- | ---: |
| role | Jednotlivé role | 36 |
| aktivity | Oblasti činnosti včetně jejich obrázků a textů | 6 |
| oceneni | Jednotlivá ocenění | 9 |
| tisk | Články | 19 |
| media | Mediální příspěvky | 6 |
| terminy | Jednotlivá představení | 66 |

Sloupec `items.deleted_at` uchovává čas skrytí v UTC. Hodnota NULL znamená viditelnou položku. Pole `elements` obsahuje původní prvky včetně textu, stylu a odkazů. Pole `label` je popisek pro správu. U termínů se po skrytí řádky posunou a prázdný měsíc zmizí. V ostatních sekcích zůstávají původní souřadnice a může vzniknout volné místo.

## Struktura a ověření

- `original.html` obsahuje výchozí data a předlohu stránky. Mapování v `content_db.py` odpovídá tomuto konkrétnímu exportu. Nový export vyžaduje kontrolu mapování a migraci databáze.
- `public/_assets/` obsahuje skripty, styly, písma, obrázky, video a zvuk. Externí odkazy původního webu vedou dál na externí servery.
- `server.py` sestaví stránku při načtení. Veřejně obsluhuje pouze výslednou stránku, kontrolu dostupnosti a soubory v `public/`. Skrytí položky neomezuje přímý přístup k jejím mediálním souborům.
- `python3 -m unittest -v` ověří úplnost výchozích dat, místní soubory, skrytí a obnovení na databázi v paměti.
