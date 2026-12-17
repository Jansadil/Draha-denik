# Dráha – trenér a deník atleta: podklady pro IT

Repozitář: **https://github.com/Jansadil/Draha---denik** (soukromý, větev `main`). Přístup přidává vlastník přes *Settings → Collaborators* podle GitHub uživatelského jména, e-mail není potřeba.

Všechna data v repozitáři jsou **smyšlená**. Nejsou tu skutečná jména, tabulky ani přístupové údaje.

---

## 1. Jak to má fungovat a na jakém principu

### Hlavní myšlenka
**Trénink dává trenér, atlet ho jen potvrzuje a doplňuje.** Trenér píše plán do tabulky jako volný text. Každý atlet si v deníku vidí svůj trénink, ťukne, jak proběhl, a doplní minuty, náročnost (1–10), ranní stav, spánek a případnou bolest. Trenér pak vidí všechny deníky pohromadě, statistiky a varování.

### Dvě aplikace nad jedněmi daty
| | Trenér (`trener/index.html`) | Atlet (`atlet/index.html`) |
|---|---|---|
| Kdo | trenér skupiny | každý atlet zvlášť |
| Hlavní části | Docházka · Plán · Atleti (Přehled, Deníky, Statistiky, Testy, Od atletů) · Přehled docházky · Nastavení | Deník · Přehled (Moje cíle, Moje závody, statistiky) · Testy · Skupina · Nápady |
| Zapisuje | plán, docházku, schválení, vzkazy, výsledky testů, úpravy cílů | svůj den, návrh vlastního tréninku, cíle, výsledky testů, nápady, reakce na zprávy |

### Datový model (zdroj pravdy)
V ukázce je to Google Tabulka, v Dráze to má být vlastní databáze. Podrobně v `STRUKTURA-TABULKY.md`.
- **Plán:** jeden list na skupinu. Týdny Po–Ne, každý den má části Zaměření / Rozcvičení / Hlavní část / Závěr. Sloupce jsou podskupiny nebo atleti a **sloučená buňka znamená, že více lidí dělá totéž**. `—` znamená, že atlet nechodí.
- **Deník:** jeden řádek na atleta a den: datum, zaměření, trénink, aktivita, minuty, náročnost, zatížení (= min × náročnost), poznámka, ranní stav, spánek a vzkaz trenéra.
- **Ke schválení:** vlastní zápisy atletů. Stav je ČEKÁ, SCHVÁLENO, UPRAVENO nebo VRÁCENO. Teprve schválením se zápis propíše do deníku.
- **Testy:** dva listy. *Seznam testů* drží název, jednotku a jestli je lepší nižší nebo vyšší hodnota. *Záznamy testů* drží datum, atleta, test a výsledek.
- **Cíle:** sezónní cíle Hala a Venku (disciplína + výkon) a cíle v testech. Zadává je atlet a trenér je může upravit.
- **Závody:** budou se brát z Dráhy, kalendáře přihlášek a výsledků. **Reakce:** atlet na zprávu reaguje ✓, ❤️ nebo 👍. **Zpětná vazba / Nápady:** atlet napíše a trenér odpoví. **Nastavení:** po skupinách určuje, co atlet uvidí předem (nic / zaměření / celý trénink) a jestli vidí ostatní ve skupině.

### Klíčové výpočty
- **Zatížení** = minuty × náročnost (sRPE).
- **Přetížení:** zátěž za posledních 7 dní se srovná s průměrem za 4 týdny (ACWR). Varování se ukáže jen tehdy, když k tomu je i příznak, tedy horší ranní stav, bolest nebo málo spánku. Hranice se řídí počtem vyplněných dní.
- **Objem podle intenzity:** AI roztřídí volný text plánu na akcelerace, max. rychlost, rychlostní vytrvalost, tempo, vytrvalost, překážky, odrazy (snožmo / jednonož) a posilování. Bere přitom v úvahu i délku pauzy. Kde si AI není jistá, **zeptá se trenéra** a jeho odpověď si zapamatuje jako vzor. Pravidlový parser slouží jen jako záložní odhad.
- **Pokrok k cíli** (kroužek): u testů se počítá od prvního měření k cíli, u Haly a Venku od osobáku ze závodů.
- **Sezóna** trvá od 1. 8. do 31. 7.

### Jak to běží v ukázce (a co v Dráze nahradit)
| V ukázce | V Dráze |
|---|---|
| Google Sheets přes prostředí Claude (`window.claude.use('mcp')` → `get_values` / `update_values`) | vlastní backend a API |
| AI třídění přes `sample` z prostředí Claude | volání vlastního LLM endpointu (prompt najdete v kódu trenéra pod heslem „Roztřídit“) |
| deníky, docházka a nastavení v `localStorage` (`demo.*`, `tr.*`) | databáze |
| bez přihlášení, skupina se jen vybírá | jedno přihlášení Dráhy, správa skupin a členů v Dráze |
| `apps-script/Kod.gs` = skutečný backend původního deníku (Google Apps Script) | **slouží jako specifikace API**: `apiInit, apiWeek, apiSave, apiStats, apiTests, apiSetGoal, apiSetSeason, apiAddTest, apiGroup, apiRaces, apiReact, apiFeedback*, apiProposals, apiPropose` |

Obě HTML jdou otevřít rovnou v prohlížeči (nejlépe v mobilním zobrazení) a běží na vestavěných smyšlených datech.

---

## 2. Na co si dát pozor, aby to fungovalo

1. **Plán je volný text.** Trenéři nebudou psát kódy. Parser musí zvládat sloučené buňky, `—` a prázdné zaměření, které se dopočítá z textu.
2. **Tréninkový týden je vždy Po–Ne.** Datum v plánu má tvar `14.12.` a rok se odvozuje ze sezóny, takže je potřeba pohlídat přelom roku.
3. **Česká čísla používají desetinnou čárku** (spánek 7,5, čas 12,61 s, formát 1:05,3). Musí se správně načíst i zobrazit.
4. **U testů je potřeba vědět, jestli je lepší nižší, nebo vyšší hodnota.** Bez toho budou osobáky, cíle i kroužky obráceně.
5. **Schvalování nesmí přepsat trénink od trenéra.** Když už v deníku trénink je, zápis atleta se přidá do poznámky jako „Navíc:“ nebo „Změna:“.
6. **Viditelnost:** atlet nesmí vidět budoucí trénink nad rámec nastavení skupiny. Odtrénované dny a volno vidí vždy.
7. **Soukromí ve skupině:** v záložce Skupina atleti vidí jen trénink a aktivitu, ne poznámky, spánek ani ranní stav. **Žádné žebříčky ani srovnávání atletů** v deníku atleta (to je záměr).
8. **Přetížení musí sedět s realitou.** Při málo vyplněných dnech nevarovat a vždy ukázat důvod.
9. **AI třídění:** výsledky ukládat do cache podle hashe textu (stejný text = stejný výsledek), u nejistých zápisů se ptát trenéra a mít ukázku „Z čeho to počítám“ pro kontrolu.
10. **Osobní údaje:** atleti jsou často nezletilí. Zdravotní poznámky (bolest, zranění) a ranní stav jsou citlivá data, proto přístupová práva hlídat podle rolí trenér / atlet / rodič a mít souhlasy (GDPR).
11. **Výkon:** v původním deníku pomohlo poslat data rovnou se stránkou a přehledy krátce cachovat (statistiky 5 min, testy 10 min, skupina 2 min).
12. **Telefon jako hlavní zařízení:** tmavý i světlý režim, větší písmo a ovládání jedním ťuknutím.

---

## 3. Co je v repozitáři

| Soubor | Co to je |
|---|---|
| `trener/index.html` | trenérská appka (ukázka) |
| `atlet/index.html` | deník atleta (ukázka, atletka Ema N.) |
| `apps-script/Kod.gs`, `Denik.html` | původní backend a frontend deníku (Apps Script) |
| `tabulka/ukazkovy-plan.xlsx` | ukázková tabulka plánu, testů a nastavení |
| `STRUKTURA-TABULKY.md` | listy a sloupce |
| `README.md` | přehled funkcí |
