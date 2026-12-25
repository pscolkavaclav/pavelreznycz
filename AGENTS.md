# Pravidla pro každý nový chat v tomto projektu

## Jak spolu mluvíme

Vždy piš česky a srozumitelně pro člověka bez zkušeností s IT. Platí to i pro průběžné zprávy, dotazy a chyby. Říkej „uložit verzi“ místo „commit“, „odeslat online“ místo „push“ a „začlenit do hlavní verze“ místo „merge“. Vysvětli, co se změní a co to pro uživatele znamená.

## Začátek každého nového chatu

1. Při první zprávě ještě před řešením zadání zkontroluj stav projektu a pracovní složky (`git status`, `git worktree list`). Stáhni aktuální stav z GitHubu (`git fetch origin`). Pokud systémový Git na tomto Macu nefunguje, použij Git z Codexu. Do PATH přidej na začátek `$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/git/bin` a nastav `GIT_EXEC_PATH=$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/git/libexec/git-core`. Pokud přímé odeslání nemá přihlášení, použij propojení GitHubu v Codexu.
2. Každému novému chatu založ vlastní jedinečnou větev `codex/<téma>-<jedinečné-id>` z aktuálního `origin/main` ve vlastní pracovní složce (`git worktree add --no-track -b <větev> <nová-složka> origin/main`). Pokud už má chat vlastní oddělenou složku, využij ji. Ověř, že vychází z aktuální hlavní verze, a veškerou práci dělej v ní. Nepřepínej větev ve složce sdílené s jiným chatem.
3. Chraň rozpracované změny i místní data včetně `content.sqlite3`. Nic nepřepisuj a místní databázi neposílej online. Pokud aktualizaci nebo oddělení práce nelze bezpečně zajistit, vysvětli překážku před zahájením úprav.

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
