# Dráha – ukázka trenérské appky a deníku atleta

**Pro IT: začněte souborem [PODKLADY-PRO-IT.md](PODKLADY-PRO-IT.md)** (princip, na co si dát pozor).

Balíček pro vývojáře aplikace Dráha. Jsou to **funkční ukázky (prototypy)**, ne hotový produkt: ukazují, jak má fungovat práce trenéra a atleta s tréninkovým plánem a deníkem.

**Všechna data jsou smyšlená** (jména atletů, plán, deníky, testy). Nejsou tu žádná skutečná osobní data.

## Obsah

| Složka | Co to je |
|---|---|
| `trener/index.html` | Trenérská appka (jeden HTML soubor, otevřít v prohlížeči / na telefonu) |
| `atlet/index.html` | Deník atleta (ukázkový atlet Ema N., sprinteři) |
| `apps-script/Kod.gs`, `Denik.html` | Původní backend deníku v Google Apps Script – referenční API a logika |
| `tabulka/ukazkovy-plan.xlsx` | Ukázková tabulka: plán (Sprinteři, Skokani), Jak psát plán, testy, nastavení |
| `STRUKTURA-TABULKY.md` | Popis listů a sloupců (plán, deník, testy, schvalování, nastavení) |

## Trenérská appka – co umí

- **Rozcestník skupin** (Sprinteři / Skokani / Všechny skupiny). Skupiny se jen vybírají, správa skupin a členů patří do Dráhy.
- **Docházka** po trénincích, **Přehled docházky** (řazení, kopírování do Excelu).
- **Plán** – týden Po–Ne z tabulky, úprava textu se zapisuje zpět do tabulky.
- **Atleti**:
  - *Přehled* – „Co řešit“, „Na koho se podívat“, hlídání přetížení (zátěž 7 dní vs. průměr 4 týdnů + příznaky: horší ranní stav, bolest, málo spánku).
  - *Deníky* – týden / měsíc / vlastní období, úprava dne, vzkaz atletovi k danému dni.
  - *Statistiky* – objem podle intenzity (akcelerace, max. rychlost, rychlostní vytrvalost, tempo, vytrvalost), překážky, odrazy (snožmo / jednonož), posilování; období týden / měsíc / rok (sezóna 1. 8.–31. 7.) / vlastní; srovnání s obdobím nebo jiným atletem.
  - *Testy* – zápis výsledků, nejlepší a průměr, grafy.
  - *Od atletů* – schvalování zápisů, které atlet poslal sám, a nápady.
- **Třídění objemu přes AI**: plán je volný text, AI ho roztřídí do kategorií. U nejistých zápisů (např. „6x100 m“ bez intenzity) se **zeptá trenéra**, odpověď si pamatuje. Pravidlový parser je jen záložní odhad.
- **Nastavení**: vzhled (světlý/tmavý), větší písmo, co atleti uvidí předem (nic / zaměření / celý trénink) a zda vidí ostatní ze skupiny.

## Deník atleta – co umí

- Trénink dne od trenéra (podle nastavení viditelnosti), zápis „Jak to proběhlo“ (Splněno / Částečně – co jsem změnil / Nesplněno / Šel jsem svoje → ke schválení trenérovi), minuty, náročnost, ranní stav, spánek, bolest (tlačítka), poznámka, den volna jedním ťukem.
- Vzkazy od trenéra, Můj přehled (statistiky bez žebříčků – záměrně žádné srovnávání atletů), testy a cíle, záložka Skupina (jen trénink a aktivita, bez poznámek/spánku).

## Jak to v ukázce funguje technicky (a co je potřeba nahradit)

- **Napojení na Google Tabulky** jde v ukázce přes prostředí Claude (`window.claude.use('mcp')` → nástroje Google Sheets `get_spreadsheet`, `get_values`, `update_values`). Bez připojení appka použije vestavěnou kopii dat. **V Dráze nahradit vlastním backendem / API.**
- **AI třídění** jde přes `sample` z prostředí Claude. V Dráze nahradit voláním vlastního LLM endpointu (prompt je v kódu trenérské appky – hledej „Roztřídit“).
- **Deníky, docházka, testy, schvalování** jsou v ukázce v `localStorage` prohlížeče (klíče `demo.*`, `tr.*`). Dny v minulosti „vyplňují“ smyšlení atleti automaticky.
- **Přihlášení a skupiny** v ukázce nejsou – v Dráze řeší jedno společné přihlášení a správa skupin.
- `apps-script/Kod.gs` je skutečný kód původního deníku (Google Apps Script nad tabulkou). Hodí se jako specifikace API:
  `apiInit, apiWeek, apiSave, apiStats, apiTests, apiSetGoal, apiAddTest, apiGroup, apiFeedbackList, apiFeedback, apiProposals, apiPropose` + `onEdit` (schválení trenérem zapíše návrh do deníku). ID tabulky je nahrazeno zástupným `ID_TABULKY_S_PLANEM`.

## Cíle a závody

- **Všechny cíle jsou na jednom místě**: Přehled atleta → Moje cíle (Hala, Venku, Testy). U testů je kroužek pokroku; v záložce Testy je cíl jen zobrazený a ťuknutí vede do Moje cíle. Trenér je vidí na kartě atleta a může je upravit (atlet pak vidí „upravil trenér“). Ukládá se do listu „Cíle“.
- **Moje cíle** (nahoře v Přehledu atleta): libovolný počet řádků disciplína + výkon, rozdělené na Hala / Venku. Ukládá se do listu „Cíle“ jako řádky „Sezóna: hala“ / „Sezóna: venku“ (API `apiSetSeason`). Trenér je vidí a upraví na kartě atleta.
- **Moje závody** jsou připravené na napojení z Dráhy: `apiRaces` v `Kod.gs` vrací `{ upcoming: [{iso, name, place, events}], results: [{iso, name, event, result, unit, rank, pb}] }`. V ukázce čte list „Závody (z Dráhy)“ se smyšlenými závody. **Dráha sem dodá vlastní kalendář přihlášek a výsledky.**

## Zprávy od trenéra

- V deníku atleta je vpravo nahoře zvoneček s počtem nepřečtených zpráv. Otevře seznam všech zpráv, nejnovější nahoře (vzkaz ke dni, celková zpětná vazba, schválení zápisu). U každé zprávy jsou tlačítka ✓ Přečteno, ❤️ a 👍 a dole „Označit vše jako přečtené“.
- Reakce se ukládají do listu „Reakce“ (Kdy | Atlet | Klíč zprávy | Datum zprávy | Zpráva | Reakce, API `apiReact`). Trenér je vidí v Atleti → Od atletů → Reakce na tvoje zprávy.

## Spuštění

Stačí otevřít `trener/index.html` nebo `atlet/index.html` v prohlížeči (ideálně mobilní zobrazení). Bez prostředí Claude poběží s vestavěnými ukázkovými daty.

## Sladění trenér ↔ atlet (16. 12.)
- **Závody u trenéra:** karta atleta → Závody (Čeká ho/ji + Výsledky v sezóně), Atleti → Přehled → Nejbližší závody. Stejný zdroj jako „Moje závody“ v deníku atleta – v Dráze napojit na evidenci závodů (v ukázce smyšlená data, funkce `racesOf`).
- **Reakce na zprávy:** atlet reaguje ✓ / ❤️ / 👍 (list „Reakce“); trenér je vidí v Atleti → Od atletů → Reakce na tvoje zprávy a u vzkazu v úpravě dne.
- **Hlavička:** obě appky mají přepínač ☀/🌙. Atlet má navíc „Aa“ (větší písmo) a zvoneček se zprávami od trenéra; trenér má nové věci v odznaku u Atleti → Od atletů.
