# Struktura tabulek (ukázková data)

## Plán – listy „Sprinteři“, „Skokani“ (jeden list = jedna skupina)

- Týdny vždy **Po–Ne**. Nad týdnem řádek `N. cyklus · týden M: cíl`.
- Hlavička: `Datum | Den | Část tréninku | <podskupiny / atleti…> | Poznámka`.
- Každý den má řádky:
  - `SKUPINY` – zaměření dne (např. RYCHLOST, DÁLKA); prázdné = appka odvodí z textu,
  - `Rozcvičení`, `Hlavní část`, `Závěr` – volný text.
- **Sloučené buňky** přes více sloupců = ti atleti dělají totéž. `—` = atlet ten den nechodí.
- Plán je volný text (nikdo nepíše kódy). Tipy, jak psát, aby šel spočítat objem: list **„Jak psát plán“** (intenzita, pauza, letmo/z bloků, snožmo/jednonož, překážky, posilovna, vytrvalost).

## Deník atleta (původní Apps Script – list na atleta)

| Sl. | Obsah |
|---|---|
| A | Datum |
| B | Zaměření |
| C | Trénink (od trenéra) |
| D | Aktivita: SPLNĚNO / SPLNĚNO ČÁSTEČNĚ / NESPLNĚNO / VOLNO / ZÁVOD / SAMA SPLNĚNO |
| E | Minuty |
| F | Náročnost 1–10 |
| G | Zatížení = E×F (vzorec) |
| H | Poznámka; první řádky mohou být `Změna: …` a `Bolest: koleno, lýtko` |
| I | Ranní stav (1 = super, 10 = špatně) |
| J | Spánek (h) |
| K | K1 = celková zpětná vazba trenéra; K2+ = vzkaz trenéra k danému dni |

## „Ke schválení“ (zápisy, které atlet poslal sám)

`A Odesláno | B Atlet | C Den | D Typ | E Trénink | F min | G náročnost | H pozn. | I Stav (ČEKÁ / SCHVÁLENO / UPRAVENO / VRÁCENO) | J pozn. trenéra | K Vyřízeno | L ID`

Pravidlo: trénink dává trenér, atlet jen navrhuje. Po schválení se zapíše do deníku (C jen když je prázdné, jinak do poznámky „Navíc:/Změna:“).

## „Zpětná vazba“ (nápady od atletů)

`Kdy | Atlet | Typ | Text | Odpověď trenéra`

## „Seznam testů“

`A Test | B Jednotka | C Lepší je (nižší/vyšší) | D Jak měřit | E Skupina | F Atlet | G Moje skupina | H V deníku atleta (Ano = atlet může zapsat sám)`

## „Záznamy testů“

`A Datum | B Atlet | C Test | D Výsledek | E Jednotka | F Poznámka` (desetinná čárka)

## „Nastavení“

`A Skupina | B Co atlet uvidí předem (nic / zaměření / celý trénink) | C Atleti vidí ostatní (ano / ne)`

Odtrénované dny vidí atlet vždy celé, volno vždy.

## „Cíle“ (v deníku)

`A Atlet | B Test (nebo „Sezóna: hala“ / „Sezóna: venku“) | C Cíl (u testu číslo, u sezóny výkon jako text, např. „7,85 s“) | D Nastaveno | E Kdo nastavil (atlet / trenér) | F Disciplína (u sezóny)`

## „Závody (z Dráhy)“ – jen ukázka, v Dráze nahradit vlastními daty

`A Datum | B Závod | C Místo | D Disciplína | E Výsledek | F Jednotka | G Umístění | H Osobák (ano) | I Atlet`
