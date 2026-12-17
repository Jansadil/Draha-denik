# Dráha – Trénink

Modul **Trénink** aplikace Dráha: plán, docházka a deník pro **trenéra** a **atleta** (a později i rodiče).

Tento repozitář obsahuje dvě funkční ukázky. Nejde o hotový produkt. Ukázky předvádějí, jak má práce s tréninkem v Dráze fungovat. **Všechna data jsou smyšlená.**

| Ukázka | Vyzkoušet | Soubor |
|---|---|---|
| Trenér | [otevřít](https://claude.ai/artifact/9RhPk3UPi6p7HbeMuxARTA) | `trener/index.html` |
| Atlet (Ema N., sprinteři) | [otevřít](https://claude.ai/artifact/QBwMoNGGAVbxNm8SMLJNMC) | `atlet/index.html` |

Oba soubory jde otevřít i přímo v prohlížeči. Nejlépe v mobilním zobrazení, bez připojení běží na vestavěných ukázkových datech.

---

## 1. Jak to má fungovat

**Trénink dává trenér, atlet ho jen potvrzuje a doplňuje.**

### Rozcestník skupin
Trenér začíná výběrem svých skupin: Sprinteři, Skokani nebo Všechny skupiny dohromady. Všechno další se týká vybrané skupiny. Skupiny a jejich členy spravuje Dráha, Trénink si je jen přebírá.

<img src="obrazky/t0-rozcesti.jpg" width="200"> <img src="obrazky/t2-plan.jpg" width="200"> <img src="obrazky/t3-prehled.jpg" width="200"> <img src="obrazky/t5-schvaleni.jpg" width="200">

### Trenér
- **Docházka:** po tréninku se jen potvrdí. Předvyplní se podle plánu a podle toho, kdo kdy chodí.
- **Plán:** týden Po–Ne, části dne barevně podle skupin. Trenér píše volný text a úpravy se ukládají zpět do plánu.
- **Atleti:**
  - *Přehled*: co je potřeba vyřešit a na koho se podívat (únava, bolest, nevyplněný deník).
  - *Deníky*: deníky atletů po týdnech nebo měsících, včetně vzkazu ke dni.
  - *Statistiky*: objem tréninku podle intenzity.
  - *Testy*: výsledky, osobáky a grafy.
  - *Od atletů*: schvalování zápisů, nápady a reakce na zprávy.
- **Karta atleta:** cíle (hala, venku, testy), testy s grafy a závody.
- **Nastavení:**
  - co atleti uvidí předem (nic / zaměření / celý trénink);
  - tréninkové dny skupiny a jednotlivých atletů;
  - světlý nebo tmavý vzhled.

### Atlet
- **Deník:** vidí trénink dne a ťukne, jak proběhl (splněno / částečně / nesplněno / volno / závod). Doplní minuty, náročnost 1–10, ranní stav, spánek, bolest a poznámku. Když trénoval něco jiného, pošle to trenérovi ke schválení.
- **Zprávy od trenéra:** otevírají se pod zvonečkem. Na každou zprávu jde reagovat ✓, ❤️ nebo 👍.
- **Přehled:** Moje cíle (🏟️ hala, ☀️ venku, 🎯 testy s kroužkem pokroku), Moje závody a vlastní statistiky.
- **Testy, Skupina, Nápady:** výsledky testů, co trénuje skupina (bez osobních údajů ostatních) a návrhy pro trenéra.
- Atleti se mezi sebou nesrovnávají. Žebříčky tu záměrně nejsou.

<img src="obrazky/a1-denik.jpg" width="220"> <img src="obrazky/a2-zpravy.jpg" width="220"> <img src="obrazky/a3-cile.jpg" width="220">

### Rodič (doplní se)
Rodič uvidí deník a docházku svého dítěte a zprávy od trenéra. Přístup bude jednoduchý, přes účet v Dráze.

---

## 2. Propojení s aplikací Dráha

Trénink musí s Dráhou fungovat jako jeden celek:
- **jedno přihlášení** a role trenér / atlet / rodič;
- **skupiny a členové** z Dráhy;
- **závody a kalendář:** přihlášky a výsledky se přebírají do karty atleta, do „Moje závody“ a do přehledu trenéra;
- **karta atleta** v Dráze (osobáky, výška, hmotnost, prohlídka) a karta v Tréninku jsou jedna věc;
- **komunikace trenér – atlet – rodič:** vzkazy, reakce a schvalování na jednom místě.

---

## 3. Datový model

Plán se má dál psát tam, kde se trenérům píše nejlépe. Ideálně v **Google Tabulkách**. Tabulka ale musí mít pevnou strukturu, aby trenér psal volně a AI z ní spolehlivě převedla trénink do Dráhy. Ukázková struktura (podrobně v `STRUKTURA-TABULKY.md` a `tabulka/ukazkovy-plan.xlsx`):

- **Plán:** jeden list = jedna skupina. Týden je vždy Po–Ne a nad ním je řádek „cyklus · týden: cíl“. Každý den má části Zaměření / Rozcvičení / Hlavní část / Závěr. Sloupce jsou podskupiny nebo atleti. Sloučená buňka znamená, že víc atletů dělá totéž, a „—“ znamená, že atlet nechodí.
- **Deník:** jeden řádek na atleta a den (aktivita, minuty, náročnost, ranní stav, spánek, poznámka, vzkaz trenéra).
- **Ke schválení, Testy, Cíle, Reakce, Nastavení:** samostatné listy.
- List **„Jak psát plán“** obsahuje krátké tipy pro trenéry (intenzita, pauza, letmo / z bloků, snožmo / jednonož…).

---

## 4. Co je potřeba dodělat (limity ukázky)

1. **Statistiky, které chce svaz.** Doplnit ukazatele a přehledy podle požadavků ČAS.
2. **Jak AI spočítá statistiky z plánu.** Stejný zápis může znamenat různý trénink. „6×100 m“ s pauzou 8 minut je maximální rychlost nebo rychlostní vytrvalost, ale s pauzou 1 minuta jde o lehké výběhy. AI musí brát v úvahu intenzitu, délku pauzy a kontext dne a u nejistých zápisů se trenéra zeptat. **Nelze chtít po trenérech, aby každé cvičení vyplňovali sami.** Tak to dělal tréninkový deník ČAS a nefungovalo to. Tuhle část je potřeba dovyvinout.
3. **Zatížení** (minuty × náročnost) **a přetížení** (posledních 7 dní proti průměru 4 týdnů, varování jen spolu s horším ranním stavem, bolestí nebo málo spánku). Je potřeba ověřit, jestli jsou tyhle výpočty u mládeže validní.
4. **Přístup rodiče.**
5. **Propojení s Dráhou** (kapitola 2). V ukázce jsou závody, skupiny a přihlášení jen simulované.

**K zamyšlení: role trenérů.** U skupiny může být víc trenérů, třeba hlavní trenér s asistentem, nebo hlavní trenér přizve dalšího trenéra. Kdo co vidí a smí upravovat (plán, docházka, schvalování, vzkazy), by se mělo nastavovat v Dráze v části **Skupiny**.

---

## 5. Na co si dát pozor

- **Plán je volný text.** Nikdo nebude psát kódy. Ukázka musí zvládnout sloučené buňky, „—“ i prázdné zaměření.
- **Datum v plánu je bez roku** („14.12.“). Rok se odvozuje ze sezóny (1. 8.–31. 7.), takže pozor na přelom roku.
- **Desetinná čárka:** 7,5 h spánku, 12,61 s, 1:05,3.
- **U testů musí být jasné, jestli je lepší vyšší, nebo nižší hodnota.** Jinak vyjdou osobáky a cíle obráceně.
- **Zápis atleta nesmí přepsat trénink od trenéra.** Připíše se do poznámky jako „Navíc:“ nebo „Změna:“.
- **Viditelnost:** atlet nevidí budoucí trénink nad rámec toho, co trenér nastavil.
- **Soukromí:** ostatní ze skupiny nevidí poznámky, spánek ani zdraví. Atleti jsou často nezletilí a údaje o bolesti a zraněních jsou citlivé (GDPR, souhlasy rodičů).
- **Telefon je hlavní zařízení:** rychlé načtení, světlý i tmavý režim, větší písmo, ovládání jedním ťuknutím.

---

## Obsah repozitáře

| Soubor | Co to je |
|---|---|
| `trener/index.html` | ukázka pro trenéra |
| `atlet/index.html` | ukázka deníku atleta |
| `apps-script/Kod.gs`, `Denik.html` | původní deník v Google Apps Script. Ukazuje, jaká data a operace aplikace potřebuje (načtení týdne, uložení dne, statistiky, testy, cíle, schvalování, reakce, závody). |
| `tabulka/ukazkovy-plan.xlsx` | ukázková tabulka plánu, testů a nastavení |
| `STRUKTURA-TABULKY.md` | listy a sloupce tabulek |
| `obrazky/` | snímky obrazovek |

V ukázce se data ukládají v prohlížeči a tabulka se čte přes prostředí Claude. V Dráze to nahradí vlastní databáze a přihlášení.
