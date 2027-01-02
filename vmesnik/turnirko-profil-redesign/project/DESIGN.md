# DESIGN.md — Turnirko

Zavezujoč oblikovalski sistem za vmesnik Turnirka. Velja za **vsako** novo stran,
komponento in popravek. Če predlog nasprotuje temu dokumentu, se popravi predlog,
ne dokument.

Značaj: **športni zapisnik, tiskan na papir.** Rezultati so veliki, vse drugo je
tipografija in črte. Nič ne lebdi, nič ne sveti, nič se ne blešči.

---

## 1. Pisave

Tri družine, nič več. Naložene iz Google Fonts v `index.html`.

| Vloga       | Družina                 | Teže                | Uporaba |
|-------------|-------------------------|---------------------|---------|
| **Display** | `Bricolage Grotesque`   | 200, 400, 600, 800  | `h1`–`h3`, rezultati, velike številke |
| **Body**    | `Karla`                 | 200, 300, 400, 600, 700 | odstavki, imena igralcev, gumbi, polja |
| **Mono**    | `IBM Plex Mono`         | 400, 500, 600       | oznake, ELO, datumi, tabelarične številke, značke |

```css
--pisava-display: 'Bricolage Grotesque', sans-serif;
--pisava-telo: Karla, sans-serif;
--pisava-mono: 'IBM Plex Mono', monospace;
```

### Nikoli ne uporabi

**Inter, Roboto, Open Sans, Arial, Helvetica, system-ui, -apple-system, Lato,
Montserrat, Poppins, Nunito, Segoe UI, sans-serif brez določene družine.**
Tudi ne kot »varnostno rezervo« v `font-family` — rezerva je `sans-serif` ali
`monospace`, brez vmesnih generičnih imen.

### Pravila tipografije

- **Teža je binarna: 200 ali 800.** 400 in 600 obstajata samo za telo besedila
  in gumbe. Naslov nikoli ni 600 — je 800, njegov nadnaslov je 200.
- **Skoki v velikosti so ~3×, ne 1,5×.** Nadnaslov 44–48 px (teža 200) stoji nad
  naslovom 80–104 px (teža 800). Meta vrstica je 12 px mono. Vmesnih stopenj
  (24, 28, 32 px za isti element) ne dodajaj.
- `letter-spacing: -0.03em` do `-0.05em` na vsem, kar je ≥ 40 px display.
  `letter-spacing: 0.08em`–`0.14em` in `text-transform: uppercase` na vsem
  12 px mono.
- Vse številke, ki se berejo v stolpcu: `font-variant-numeric: tabular-nums`.
- Odstavki: `line-height: 1.5`–`1.6`, `max-width: 46ch`–`74ch`, `text-wrap: pretty`.
- `line-height: 0.88` na dvovrstičnih naslovih, `0.82`–`0.85` na velikih številkah.

### Tipografska lestvica

```css
--tip-mono:      12px / 500 / 0.1em      /* oznake, značke, meta */
--tip-drobno:    14px / 300              /* pripis pod vrstico */
--tip-telo:      17px / 300              /* odstavek */
--tip-vrstica:   18px / 400 ali 600      /* ime v tabeli */
--tip-uvod:      20px / 300              /* podnaslov strani */
--tip-h3:        24px / 800              /* naslov skupine, modalno okno */
--tip-h2:        40px / 800              /* naslov sekcije */
--tip-h1-nad:    44–48px / 200           /* nadnaslov */
--tip-h1:        80–104px / 800          /* naslov strani */
--tip-rezultat:  96–112px / 800          /* ELO, izid srečanja */
```

Najmanjša velikost besedila v vmesniku je **12 px** (samo mono oznake), za
običajno besedilo **14 px**. Zadetkovna površina na dotik nikoli pod **44 px**.

---

## 2. Barve

**Ena dominantna + en poudarek.** Vse kot CSS spremenljivke v `slog.css`.

```css
:root {
  /* dominantna — modra: povezave, palice, primarni gumb, ELO blok, graf */
  --barva-glavna:        #0088CE;
  --barva-glavna-tekst:  #0071AB;  /* isti ton, berljiv na papirju */
  --barva-glavna-mehko:  #EAF3F9;  /* podlaga označene vrstice */

  /* poudarek — zelena: napredovanje, zmage, značke, poudarjene črte */
  --barva-poudarek:      #7BB900;
  --barva-poudarek-tekst:#4E7A00;  /* zelena za besedilo (na papirju) */
  --barva-poudarek-mehko:#EAF4D6;

  /* semantično negativno — edini tretji ton, samo za izgube/napake/brisanje */
  --barva-negativna:     #B23A1E;
  --barva-negativna-mehko:#F8E5DF;

  /* papir in črnilo */
  --barva-papir:         #FBF9F5;  /* podlaga vsebine */
  --barva-namizje:       #DCD8D1;  /* okoli vsebine (platno, ozadje okna) */
  --barva-crnilo:        #14110F;  /* besedilo, 3px črte */
  --barva-crnilo-2:      #332E29;  /* odstavki */
  --barva-crnilo-3:      #5B534D;  /* meta, oznake, drugotno */
  --barva-crnilo-4:      #6E655E;  /* onemogočeno, izgubljena stran dvoboja (AA 5.2:1) */
  --barva-crta:          #DED7CE;  /* hairline med vrsticami */
  --barva-polnilo:       #EDE7DF;  /* prazen del palice, žig izida */
  --barva-bela:          #FFFFFF;  /* polja za vnos, kartice mreže */
}
```

### Paleta koledarja — edina izjema

Koledar (sklop na domači strani in stran `/koledar`) barvo uporablja drugače kot
ves preostali vmesnik: tam ne pomeni **stanja**, ampak **vrsto tekmovanja**.
Razlog je vsebinski, ne okrasni — v isti soboti se igra pet lig in dva turnirja
in vprašanje »kaj od tega je turnir« z eno samo barvo nima odgovora, ker so
takrat vsi dnevi enaki.

```css
/* dva pomenska tona; samo koledar, nikjer drugje */
--barva-ton-1: #0071AB;  /* hišna modra  — turnir       */
--barva-ton-2: #5A8A00;  /* hišna zelena — ligaško kolo */
```

Pogoji izjeme — vsi veljajo, sicer izjema pade:

1. **Samo koledar.** Nove ploskve drugod se še naprej slikajo z modro, zeleno in
   rjasto; ton ni na voljo kot »tretja barva znamke«.
2. **Ton je vedno le ploskev** — pas čez dneve v mreži, levi rob vrstice,
   ploskev v ključu. Nikoli podlaga pod besedilom, zato je merilo kontrasta 3:1
   proti papirju (oba sta nad 3,7:1) in ne 4,5:1.
3. **Barva ni nikoli edini nosilec podatka** (WCAG 1.4.1): pod vsako mrežo stoji
   ključ (Turnir · Ligaško kolo · Odigrano), seznam ob mreži pa vsako
   tekmovanje izpiše z imenom.
4. **Tona sta dva in pomenita vrsto, ne identitete.** Prej jih je bilo šest in
   so se dodeljevali po vrstnem redu pojavitve — barva je bila last POGLEDA in
   ne lige, zato je pod mrežo morala stati legenda z imeni. Ta je rasla s
   pogledom (en mesec uvožene zgodovine ima tudi šestnajst tekmovanj) in je
   zavzela več prostora kot mreža sama. Katero tekmovanje je katero, odslej
   pove seznam ob mreži; mreža pove, kdaj se igra in kaj je to.
5. **Vijolične in indigo tudi tu ni.**
6. Tona sta hišna modra in zelena, da koledar ostane isti vmesnik.

Dodeljevanje tonov ni v CSS, ampak v `vmesnik/src/pomozno/koledar.ts`
(`tonVnosa`): `TURNIR` → ton 1, `LIGA` → ton 2. Ker je ton pomen in ne
identiteta, ga ni treba nikjer razlagati z imeni — ključ pod mrežo je stalen in
ne raste s številom tekmovanj.

**Odigrano zbledi, ne spremeni barve.** Trak tekmovanja, ki je mimo, ima
`opacity: 0.32`, njegova vrstica v seznamu `0.62`. To ni tretji ton: motnost
pove »to je isto, samo že za nami«, prihajajoče pa izstopi brez nove barve.

### Tema: vedno svetla

Od septembra 2026 (odločitev lastnika) **temne teme ni**: zapisnik je papir
tudi na telefonu v temnem načinu. `:root` in `index.html` nosita
`color-scheme: only light`, ki brskalniku prepove tudi samodejno temnjenje
strani. Temnih vrednosti spremenljivk ne dodajaj nazaj.
**Vsaka barva besedila mora biti izrecna** — nikoli `color: inherit` na elementu,
ki stoji na drugačni podlagi kot koren.

### Prepovedano pri barvah

- **Vijolična in indigo v vseh odtenkih.** Prepovedan je tudi njun gradient
  na belem — najpogostejši znak generičnega vmesnika.
- Kakršenkoli **agresiven gradient** kot podlaga (`linear-gradient` čez ploskev,
  žareči robovi, mavrica). Gradient je dovoljen samo v grafu kot 8 % polnilo
  pod črto ali kot dvobarvna palica deleža (zelena/rjasta, brez prehoda).
- **Tretja barva v znamki.** `--barva-negativna` je semantična, ne dekorativna;
  ne uporabljaj je za poudarke, ki niso poraz, napaka ali brisanje.
- Barvanje »zaradi živosti«. Barva pomeni: modra = dejanje/podatek, zelena =
  uspeh/napredovanje, rjasta = izguba/nevarnost. Nič drugega. Edina izjema so
  toni koledarja (razdelek »Paleta koledarja«) in ta velja samo tam.
- Emoji kot ikone (🥇, 🎲, 🖨). Namesto njih beseda ali mesto v tipografiji.

---

## 3. Prostor in ritem

**8 px ritem. Vsaka mera je večkratnik 8.**

```
4 (samo hairline zamiki)  8  16  24  32  40  48  56  64
```

- Odmik vsebine strani: `40px` levo/desno, `48px` zgoraj.
- Presledek med sekcijami: `56px`. Znotraj sekcije: `24px` do naslova, `16px`
  do prve vrstice.
- Vrstica v tabeli/seznamu: `14px`–`20px` navpičnega odmika (edina izjema od
  8 px, ker gre za optično poravnavo besedila v vrstici).
- **Vsak klikljiv element je vsaj 44 × 44 px.** Gumbi v vrstici (Uredi, Izbriši,
  ↑, ↓, Odjavi) so `44px` visoki — `padding: 12px 16px` ali kvadrat `44×44`.
  Potrditvena polja so `28px` znotraj vrstice z `min-height: 44px`.
  Nikoli `padding: 6px` na dejanju.
- **Skupine sorodnih elementov vedno `display: flex` ali `grid` z `gap`** —
  nikoli presledki v izvorni kodi, nikoli `margin` na vsakem otroku.
- Širina vsebinskega okvirja: `1280px`, znotraj brez dodatnega centriranja
  z avtomatičnimi robovi na vsakem elementu.

---

## 4. Komponente — uporabi obstoječe, ne izmišljaj novih

V repozitoriju **ni** shadcn/ui, Tailwinda ali knjižnice komponent. Vmesnik je
navaden CSS z BEM razredi v slovenščini v `vmesnik/src/slog.css`. **Ti razredi so
primitivi sistema.** Preden napišeš nov razred, preveri, ali obstoječi zadošča.

### Primitivi v `vmesnik/src/slog.css`

| Razred | Vloga |
|---|---|
| `.plosca` | ploskev sekcije — v novem sistemu brez sence in radija, samo `border-top: 3px` |
| `.tabela`, `.tabela-ovoj` | podatkovna tabela, ovoj za vodoravni izpis |
| `.lestvica`, `.lestvica__mesto`, `.lestvica__stevilka`, `.lestvica__rating`, `.lestvica__klub` | lestvica igralcev in ekip |
| `.gumb`, `.gumb--glavni`, `.gumb--majhen`, `.gumb--nevaren` | gumbi; `--glavni` = polna modra, privzeti = 1px obroba, `--nevaren` = rjasto besedilo |
| `.obrazec`, `.obrazec__polje`, `.obrazec__vrstica`, `.obrazec__sklop`, `.obrazec__gumbi` | obrazci |
| `.znacka`, `.znacka--sistem`, `.znacka--opozorilo` | značke; `ZnackaStatusa` za status |
| `.izbirnik`, `.izbirnik__gumb`, `.izbirnik__gumb--aktiven`, `.izbirnik__gumb--trak`, `.izbirnik__trak` | segmentirani izbirnik; `--trak` nosi v zgornjem desnem kotu diagonalen trak v modri polni z belo mono oznako (»Letno −10%« pri izbiri plačevanja Premium): pravokoten pas, zavrten za 45° in odrezan na rob gumba, brez zaobljenih robov; besedilo traku je del imena gumba |
| `.naslovna-vrstica`, `.naslovna-vrstica--tesno`, `.naslovna-vrstica__desno` | glava sekcije z dejanji |
| `.podnaslov`, `.namig`, `.obvestilo`, `.obvestilo--opozorilo`, `.opombe` | pomožno besedilo |
| `.dvostolpicno`, `.dvostolpicno--lestvica`, `.skupine`, `.kartice`, `.kartica` | postavitve |
| `.izbor`, `.izbor__crta`, `.izbor__vrstica`, `.izbor__mesto`, `.izbor__skupina`, `.izbor__gumbi` | jakostni vrstni red s črto reza |
| `.mreza`, `.dvoboj`, `.dvoboj__oznaka` | izločilna mreža |
| `.sv-drevo`, `.sv-drevo__odsek`, `.sv-drevo__tekma`, `.sv-drevo__crta`, `.sv-drevo__mesta` | drevo žreba za vsa mesta (SV regija): odseki po mestih, kartice na izmerjenih višinah, črte 1 px, uvrstitev ob koncu odseka |
| `.postava`, `.postava__stran`, `.postava__mesto`, `.postava__oznaka`, `.postava__dvojice` | postava ekipnega srečanja |
| `.srecanje__glava`, `.srecanje__izid`, `.srecanje__tabela`, `.srecanje__zmaga` | ekipno srečanje |
| `.liga__kolo`, `.liga__srecanja`, `.liga__srecanje`, `.liga__ekipe`, `.opis-mreza` | liga |
| `.podij`, `.udelezenci`, `.seznam-izbire`, `.seznam-preprost`, `.kolo-skupina` | razvrstitev, udeleženci, seznami |
| `.koledar`, `.koledar__teden`, `.koledar__celica`, `.koledar__dan`, `.koledar__trakovi`, `.koledar__trak`, `.koledar-kljuc`, `.koledar-vnos` | koledar: mreža meseca, pasovi tekmovanj, ključ tonov, vrstica tekmovanja |

### React komponente — uvozi jih, ne pisati znova

```tsx
import { Postavitev }             from '../komponente/Postavitev'
import { ModalnoOkno }            from '../komponente/ModalnoOkno'
import { PotrditvenoOkno }        from '../komponente/PotrditvenoOkno'
import { PrijavaOkno }            from '../komponente/PrijavaOkno'
import { VnosRezultataOkno }      from '../komponente/VnosRezultataOkno'
import { LigaObrazecOkno }        from '../komponente/LigaObrazecOkno'
import { SporociloNapake }        from '../komponente/SporociloNapake'
import { ZnackaStatusa }          from '../komponente/Znacka'
import { Lestvica }               from '../komponente/Lestvica'
import { Mreza }                  from '../komponente/Mreza'
import { TekmeSeznam }            from '../komponente/TekmeSeznam'
import { TekmaKartica }           from '../komponente/TekmaKartica'
import { EnaNaEna }               from '../komponente/EnaNaEna'
import { MrezaMeseca }            from '../komponente/Koledar'
import { KljucKoledarja }        from '../komponente/Koledar'
import { VrsticaKoledarja }       from '../komponente/Koledar'
import { GrafElo }                from '../komponente/GrafElo'
import { SpremembaElo }           from '../komponente/SpremembaElo'
import { UporabniskiMeni }        from '../komponente/UporabniskiMeni'
import { Listek }                 from '../komponente/Listek'
import { ZapisnikEkipnegaDvoboja } from '../komponente/ZapisnikEkipnegaDvoboja'
import { useAvtentikacija }       from '../avtentikacija/AvtentikacijaKontekst'
import { oblikujDatum, oblikujObdobje } from '../pomozno/oblikovanje'
```

Podatkovni sloj: `../api/zahteve` (`turnirjiApi`, `dogodkiApi`, `ligeApi`,
`srecanjaApi`, `igralciApi`, `klubiApi`, `statistikaApi`), tipi in oznake
(`OZNAKE_SISTEM`, `OZNAKE_SPOL_KATEGORIJA`, `OZNAKE_FORMAT`, `OZNAKE_STATUS_PRIJAVE`)
iz `../api/tipi`. Poizvedbe vedno prek `@tanstack/react-query`.

### Vzorci, ki jih nova stran ponovi

1. **Glava strani** — masthead: logotip 24 px display 800 + navigacija 15 px
   Karla + kontekst desno mono, ločeno s `1px` in nato `3px` polno črto.
   Na namizju je glava lepljiva (ostane na zaslonu med drsenjem, neprosojna
   papirna podlaga, brez sence — loči jo debela črta). Pod 1024 px stoji
   navigacija organizatorja in admina v svoji vrsti, levo pod logotipom;
   predolgo ime se konča s tropičjem, navigacija nikoli ne teče čezenj.
2. **Naslov strani** — nadnaslov 200 / naslov 800 v dveh vrsticah, levo;
   desno bodisi blok rezultata (polna modra) bodisi kolofon. Turnir odstopa (4f).
3. **Kolofon** — 4–5 vrstic `oznaka mono ↔ vrednost mono`, ločenih s hairline.
   Nadomešča pas kazalnikov; nikoli mreža kartic s številkami. Turnir ga nima (4f).
4. **Naslov sekcije** — `border-top: 3px solid var(--barva-crnilo)`,
   `padding-top: 16px`, naslov 40 px 800 levo, mono meta ali segmentirani
   izbirnik desno.
5. **Podnaslov v sekciji** — 12 px mono uppercase, `border-bottom: 1px`.
6. **Vrstica podatkov** — `grid` s stalnimi širinami stolpcev, `border-bottom: 1px`,
   označena vrstica dobi `border-left: 4px` v glavni barvi in mehko podlago.
7. **Napredek** — `6px` visoka palica: polnilo `--barva-polnilo`, izpolnjeno
   `--barva-glavna`. Brez radija.
8. **Značka statusa** — 11–12 px mono uppercase, `6px 8px`, polna podlaga.
   V teku = modra/bela, priprava = polnilo/tercialno, zaključeno = zelena mehka.
9. **Nabiralnik + kartoteka** (stran Dostopi, oktober 2026, predaja
   `design_handoff_dostopi`, različica 1b; razredi `.dostopi-…`). Dva dela z
   dvema opraviloma: **nabiralnik** zgoraj (število čakajočih je naslov strani —
   rjasta številka 112 px display 800, v mejah `--tip-rezultat`; ob njej vrstice
   zahtev z rjavim levim robom; izbrana zahteva je odprta kot karton na desni) in
   **kartoteka** spodaj (vsi računi po črki priimka, abecedno kazalo, iskanje,
   filtri, stalen karton; brez izbire karton kaže »Stanje dostopov« — palice 6 px
   po vzorcu 7). Rjasta pomeni »čaka na tvoje dejanje« in »nevarno«, ne le napako.
   Levi rob vrstice pove vlogo (igralec črta, organizator modra, admin rjasta).
   **Karton** je skupna komponenta (`DostopiKarton`): vsa dejanja so v njem, nič
   ni v vrstici seznama. **Potrditve nepovratnih dejanj so vrinjene v karton**
   (rjava mehka ploskev z gumbom in »Prekliči«), ne modalno okno — zavestna
   izjema od pravila o `PotrditvenoOkno` za ta vzorec: karton je že stalna
   ploskev ob seznamu in okno bi zakrilo račun, o katerem admin odloča. Na
   telefonu (≤ 640 px) je karton spodnji list čez stran (zastor, na vrhu 56 px
   glave telefona; `inert` na ozadje kot pri predalu »Več«), abecedno kazalo je
   navpičen trak ob desnem robu, brez animacije. Vsi kontrolniki 44 px
   (glavna krmila 48 px), brez ikon (puščici ← → in »×« sta znaka v besedilu).

---

### 4b. Stran Igralci (»Kartoteka«, oktober 2026)

Prenova po `design_handoff_igralci_prenova` (smer 1a + 1c, gostota udobno).
Razredi so `.kartoteka__*` (stran) in `.zapisnik__*` (okna), zadnji razdelek
`slog.css`; mere so prepisane iz prototipa, zato jih ne »poravnavaj« na ritem 8
(na primer vrstica podatkov ima 14 px odmika, kolofon 8 px).

- **Kolofon s števci** (`.kartoteka__kolofon`, desni stolpec 440 px): oznaka mono ↔
  vrednost mono, ločeno s črto. Števci igralcev, klubov in ratingov so
  neodvisni od filtrov. Admin ima še »Provizorični (★ pod 10 tekem)« in modro
  vrstico »Možnih duplikatov · pregled →« (število PAROV; čip v vrsti filtrov
  šteje IGRALCE v parih, razlika je namerna). Glave strani »Kartoteka /
  Igralci« **ni** (odločitev lastnika, 11. 10. 2026): kje si, pove navigacija.
- **Vrstica podatkov**: ime (300) pred priimkom (600), ker se ime bere prvo
  (CLAUDE.md), seznam pa teče po priimku — zato črkovni ločevalniki (Bricolage
  800/24 px) stojijo nad priimki. Mono značke: `REKR.` (zelena mehka),
  `DUPLIKAT?` (črna obroba, samo admin), `★ 2/10` (provizoričen rating, polnilo).
  Provizoričen rating je siv, brez ratinga »—«.
- **Filtri**: iskalnik, segmentiran izbirnik spola (ponovni klik = vsi), klub,
  pas (točen pas igralca), čipi (brez ratinga, provizorični, možni duplikati).
  Vsak filter ponastavi na prvo stran; paginacija je v odjemalcu (20 vrstic).
- **Meni »⋯«** (`.kartoteka__meni`, 248 px, bel, črn rob, brez sence): Uredi,
  Postavi/Popravi začetni rating (samo pri 0 tekmah), Zunanja uvrstitev,
  Arhiviraj (rjasta). Zadnje 4 vrstice strani ga odpirajo navzgor. Zapre se s
  klikom zunaj in z Escape.
- **Čistka duplikatov**: pogled namesto seznama; par = dve strani in sredina
  (črna značka ujemanja, vrstica datuma — rjasta pri enakem —, »Ni duplikat«).
  »Obdrži tega, združi« vedno vpraša (okno kot pri arhiviranju, rjast gumb):
  združitev je nepovratna, prototip tega koraka nima.
- **Okna »zapisnik«** (`ModalnoOkno zapisnik`): 680 px, papir, 3 px črna črta na
  vrhu, naslov h3, mono »ZAPRI ×«; sklopi obrazca z mono naslovom in črno črto.
  Opozorilo o podobnih igralcih je 2 px črn okvir na polnilu.
- Primarni gumb je `.gumb--glavni` (polnilo #0071AB z obrobo #0088CE, razdelek 2),
  ne čisti #0088CE iz prototipa; odtenek zdrži belo besedilo.
- **Telefon (≤ 640 px)**: enovrstični seznam (ime, »klub · letnik · pas«, rating
  in ★, »⋯«), čipi se drsijo vodoravno, filtri spol/klub/pas so za čipom
  »Filtri«. Masthead in spodnjo vrstico nosi aplikacija; »+ Nov igralec« je
  lepljiv nad spodnjo vrstico.

### 4c. Logotip tekmovanja (oktober 2026)

Liga in turnir imata lahko naložen logotip (`LogotipTekmovanja`, okno
`LogotipOkno`, razdelek »Logotip tekmovanja« na koncu `slog.css`). To ni ikona
namesto besede (točka 9): ime tekmovanja stoji vedno tik ob njem, zato je slika
`alt=""`.

- **Kje**: levo od naslova strani lige in turnirja (namizje ob 80 px naslovu,
  telefon ob imenu v glavi), Turnirkov ekipni zapisnik (24 mm, desno), žreb
  mreže (16 mm, desno v glavi) in listki skupin (v višini glave, pred znamko
  Turnirka). **Ne** na uradnem obrazcu NTZS, sodniških listkih, seznamih lig in
  turnirjev ali v koledarju — večina tekmovanj logotipa nima in seznam bi bil
  lisast.
- **Velikost je po enaki ploščini, ne po višini** (`meraLogotipa`): širok
  napis in kvadraten grb na strani tehtata enako. Logotip ne dobi okvirja,
  sence ne podlage; belo ozadje okno ob nalaganju ponudi odstraniti, ker bel
  pravokotnik na papirju izstopa.
- **Okno pokaže dva predogleda**: na papirju strani in v sivinah na belem
  (tako ga natisne črno-beli tiskalnik). Ploščice knjižnice so bele z
  `--barva-crta`, izbrana ima 2 px modro obrobo.
- Logotip **ne nosi barve vmesnika**: barve so samo v sliki, glava in gumbi
  ostanejo hišni (razdelek 2).

### 4d. Profilna slika igralca in pokrovitelji (oktober 2026)

**Profilna slika** (`SlikaIgralca`, okno `ProfilnaSlikaOkno`, razdelek »Profilna
slika igralca« v `slog.css`) je kvadrat z 1 px črto črnila in radijem 0, kot
fotografija na licenci. Stoji na treh mestih in nikjer drugje: glava profila
(portret 300 px, razdelek 4e), 1 na 1 (portret 240 px, telefon pol zaslona; razdelek 5m), stopničke dogodka (240–320 px na
namizju, 116–148 px na telefonu; razdelek 5h) in sklop »Moji igralci« na domači
strani (portret 240 px, v zavihku 36 px; razdelek 5g).
Lestvica, seznami, mreža in tisk je ne nosijo — pri nekaj odstotkih igralcev bi
bil vsak seznam lisast.

- **Kjer stoji več igralcev hkrati (1 na 1, stopničke), okvir dobijo vsi**, kakor
  hitro ga ima eden: igralec brez slike ima v istem okvirju obris glave in ramen
  (črta `--barva-crnilo-3`, brez polnila), da se imena ne zamaknejo.
- Slika je okras (`alt=""`), ime stoji ob njej. Brez medalj, okvirjev v barvi
  mesta in brez filtrov: odličje na stopničkah nosi ploskev v barvi mesta in
  velika številka (razdelek 5h; do novembra 2026 črta ob robu in številka).
- Okno izreza: kvadrat 280 px, premik z vlečenjem ali puščicami, povečava z
  drsnikom; brez krožnega izreza (radij 0).

**Pokrovitelji** (`PokroviteljiTrak`, `PokroviteljiOkno`, `PokroviteljiTisk`)
so **kolofon in ne oglas**: trak na dnu strani lige in turnirja, pod vsebino, ločen
z 1 px črto, brez gibanja, brez ozadja in okvirjev, oznaka »Pokrovitelji« v mono
pisavi. Velikost je po enaki ploščini kot logotip (glavni 80 × 80, ostali
56 × 56 px). Na tisku so v nogi Turnirkovega ekipnega zapisnika in žreba mreže
(največ 12 mm visoko, slika v barvi — logotip je znamka); ne na uradnem obrazcu
NTZS, sodniških listkih in listkih skupin.

### 4e. Glava profila igralca (november 2026)

Glavo `/igralci/:id` (od »← Lestvica« do vrstice številk) riše čista prikazna
komponenta `komponente/ProfilGlava`, razredi `.profil-glava__*` v `slog.css`
(zadnji razdelek). Vir: predaja `design_handoff_profil_glava`, možnost 1a. Tri
vrstice: **kdo je** (portret, ime, klub, uvrstitev), **kolikšen je** (modra
ploskev ratinga + primerjava) in **kaj je odigral** (štiri številke). Mere so
prepisane iz makete in se **ne poravnavajo na ritem 8 px** (20, 14, 12, 10, 6 px
so namerni).

- **Dejanja** zgoraj desno: eno glavno (44 px, `--barva-glavna-polna`) + meni »⋯«
  (44 × 44, črna obroba; meni je `.kartoteka__meni`). Moj profil: »Sezonski
  zapisnik →« (samo ob `imaSirokoSpremljanje`), meni »Uredi/Dodaj sliko«. Tuj
  profil: »Spremljaj« (obrobni »Spremljaš«, ko že spremljaš), meni »Sezonski
  zapisnik za tisk →«. Prazen meni = brez gumba »⋯«.
- **Portret** 300 px + 1 px obroba, višina se raztegne na srednji stolpec
  (najmanj 400 px), `object-fit: cover` z `50% 18%`. Brez slike elementa ni
  (brez silhuete) in priimek zraste na 144 px.
- **Priimek** 112 px (s sliko) oz. 144 px, a največ `100cqw / (znakov × 0,47)`.
  Ime je nadnaslov 56 px / teža 200.
- **Uvrstitev**: tri črte `--barva-crnilo` nad blokom, palica »Boljši od N %«
  (polnilo `--barva-glavna`), mladinski pas v drugi vrstici (32 px, 1 px črta).
- **Ploskev ratinga** 372 px, številka 128 px; noga samo z zasebnimi podatki.
  Primerjava pod njo je obstoječi `.kolofon`.
- **Vrstica številk**: grid `1.15fr 1.25fr 1fr 1fr`, 3 px črta nad njo, stolpec
  uspešnosti z 4 px modro črto. Palici sta okras (`aria-hidden`).
- **Odzivnost**: ≤ 1100 ploskev ratinga pod portret in ime (cela širina); ≤ 768
  številke 2 × 2; ≤ 640 postavitev telefona (portret 150 px, ime 32 px, ploskev
  ratinga pred uvrstitvijo — `.profil-glava__oseba` je tam `display: contents`).
- Preverjanje: razvojna pot `/dev/profil-glava?stanje=moj|gost&meni=1`
  (`dev/ProfilGlavaPosnetki`), fiksni podatki iz predaje; posnetki 1280 in 390 px.

### 4f. Glava turnirja (december 2026)

Odločitev lastnika: glava turnirja **nima desnega stolpca in kolofona**. Pod imenom je ena vrstica: levo dejanja, desno napredek (palica 6 px, vzorec 7).

- **En glavni gumb, ki se menja po fazi** (`pomozno/glavaTurnirja.ts`): prazen ali neizžreban turnir → »+ Nov dogodek«, izžreban → »Odpri mize«, vse odigrano → »Zaključi turnir«.
- Ob njem so največ trije navadni gumbi. **Novo orodje gre v predal »Uredi turnir«**, ne v vrstico. Izjema je prepis v Stupo, dokler kaj čaka.
- Predal (`PredalTurnirja`, `ModalnoOkno predal`) je na namizju 460 px ob desnem robu, na telefonu spodnji list. Za razliko od predala pomoči je modalen.
- Kar je zaklenjeno, ostane vidno in pove razlog.

## 5. Prepovedano

Trdo prepovedano; nič od tega ne sme priti v vmesnik.

1. **Tri zaobljene kartice v vrsti.** Nobene mreže enakih kartic s
   `border-radius` in senco — ne za kazalnike, ne za dogodke, ne za povzetke.
   Podatke nosijo vrstice s črtami in stolpci, ločeni z `border-left: 1px`.
2. **Sence z motnostjo okoli 0.1 na vsem.** `box-shadow` je prepovedan kot
   dekoracija. Edina dovoljena uporaba: `box-shadow: 0 6px 0 -4px` kot podčrtaj
   aktivne navigacijske postavke (polna barva, brez zabrisa).
3. **Vse centrirano.** Naslovi strani so levo poravnani. `text-align: center`
   je dovoljen le v treh primerih: rezultat med dvema ekipama, številka v
   ozkem stolpcu, vsebina listka za tisk.
4. **Zaobljeni vogali.** `border-radius` je `0` povsod. Brez izjem — tudi
   gumbi, polja, značke in modalna okna so pravokotni.
   *Izjema: dvorana in povečana miza »Zdaj na mizah«, razdelek 5n.*
5. **Vijolični ali indigo gradient na belem** (in gradienti kot podlaga nasploh).
6. **Generične pisave** iz seznama v razdelku 1.
7. **Pilulasti gumbi in značke** (`border-radius: 999px`).
8. **Emoji** v vmesniku.
9. **Ikone, ki nadomeščajo besedo.** Edina ikona v vsebini vmesnika je logotip.
   Namesto ikone uporabi besedo ali mono oznako.
   *Edina odobrena izjema: spodnja navigacijska vrstica na telefonu*
   (`.spodnja-vrstica`, ≤ 640 px). Tam so postavke ikone z drobno oznako pod
   njo (»Domača stran«, »Turnirji«, »Lige«, »Lestvica«, »Več«; Karla 600
   11 px, ne mono — mono verzalke v stolpec pri petih postavkah ne gredo).
   Samo pet mono besed je pri 390 px zaseglo cel stolpec, ikona pa je v pasu,
   ki ga palec bere v pol sekunde, hitrejša od branja; oznaka pove, kam vodi.
   Ikone so iz zbirke Lucide, 22 px, poteza 1.75,
   `currentColor`. Nikjer drugje — v glavi, gumbih, menijih, predalu »Več« —
   ikon ni.
   *Druga izjema (ilustracija, ne ikona): maskota »Igralec Premium«, razdelek 5b
   (tudi lik ob palici paketa v organizatorskem pregledu);
   tretja: risbe v oglasu »Igralec Premium«, razdelek 5c; četrta: isti lik s
   tablo na strani »Kako deluje« (`/o-ratingu`), razdelek 5d.*
   *Peta izjema (ikona): okrogel gumb »?« pomoči za organizatorje, razdelek 5j.
   Šesta: lupa in puščica na strani Lestvica, razdelek 5m. Sedma: lupa, puščice in križec
   v »Zdaj na mizah«, razdelek 5n.*
10. **`color: inherit` na obarvani podlagi** — barvo besedila zapiši izrecno.
11. **Novi razredi za obstoječ vzorec.** Najprej poglej razdelek 4.
12. **Animacije stanja »zaradi lepšega«.** Dovoljen je samo `transition` barve
    ali obrobe do `120ms`, in premik podčrtaja navigacije.
    *Izjema, vezana na točko 9:* v spodnji vrstici na telefonu modra poteza
    **zdrsne** s prejšnjega stolpca na novega — `transform` 160 ms
    `cubic-bezier(.2,.8,.2,1)`, z njo ploskev in barva postavke (160 ms `ease`)
    in dvig aktivne ikone za 2 px. Daljši čas je tu premik podčrtaja, ki ga
    točka že dovoljuje; viden je samo zato, ker je pot dolga cel stolpec.
    *Druga izjema: maskota »Igralec Premium«, razdelek 5b. Tretja: celozaslonski
    oglas »Igralec Premium«, razdelek 5c. Četrta: animirani grafi in lik na
    strani »Kako deluje«, razdelek 5d. Peta: uvodna animacija ob prvem
    nalaganju, razdelek 5e. Šesta: izkaznica »Moji igralci«, razdelek 5g.
    Sedma: stopničke končne razvrstitve, razdelek 5h. Osma: povečana miza in puščica
    zavihka »Zdaj na mizah«, razdelek 5n.*

### 5b. Izjema: maskota »Igralec Premium«

Odločitev lastnika, 23. 9. 2026; razširitev na telefon 26. 9. 2026. Ob
naključnih trenutkih se v glavi pojavi risan lik in izgine
(`komponente/Maskota.tsx`, lik v `komponente/MaskotaPrizori.tsx`, prizori v
`pomozno/prizoriMaskote.ts`, napisi v `pomozno/napisiMaskote.ts`, umestitev v
`pomozno/umestitevMaskote.ts`, izbira v `pomozno/vrecaMaskote.ts`, urnik v
`pomozno/urnikMaskote.ts`). Vsak nastop je kombinacija **prizora** (kaj se
dogaja; trenutno pet na namizju, štirje na telefonu) in **napisa** (kaj piše
tabla oz. zastavica; trenutno pet), oba izbrana z vrečo, da se vsak pokaže
enako pogosto. Prizori: `tabla`
(lik stoji na črti pod vrstico in drži znak nad glavo), `kukaj` (pokuka izza
črte, se ozre, znak odloži na črto in se potopi; znak nato izza črte povlečeta
navzdol dve roki), `zogica` (na namizju žogico pošlje v oznako uporabnika »Gost ·
prijava«, ki se ob zadetku spremeni v znak; na telefonu jo pošlje iz glave in
razgrne znak), `letalo` (izza logotipa vleče zastavico) in `lestev` (samo
namizje: z vrha strani se spusti vrvna lestev, tabla prekrije povezavo
»Lestvica«, lik pleza do sredine lestve in pokaže palec).
To je edina ilustracija in edina animacija »zaradi lepšega« v vmesniku. Isti
lik nastopi (odločitev lastnika, 24. 9. 2026) še na **enem** mestu: na koraku
»Paket« registracije skoči z vrha tabele »Kaj dobiš« in po vrsticah navzdol
pokaže vse funkcije, ki jih doda Premium (`komponente/MaskotaTabela.tsx`,
`pomozno/prizorTabela.ts`, pogoj 8). Gost, ki klikne maskoto v glavi, pristane
prav tam, z izbranim Igralcem Premium za eno leto. Izjema velja samo za lik in
samo, če veljajo **vsi** pogoji hkrati:

1. **Namizje in telefon, samo v glavi** (poleg tabele iz pogoja 8), z eno
   dodatno izjemo: `lestev` (samo namizje) sega pod črto glave v prazen
   zgornji rob vsebine (največ 192 px od zgornjega roba strani). Sicer lik ne
   sega pod črto glave: platno je čez celo glavo, lik stoji na tanki črti
   pod vrstico in se »potopi« za njo. Prizori se vežejo na izmerjene elemente
   (logotip, navigacija, »Domov«, oznaka uporabnika, črta) in se ne pokažejo,
   če se ne prilegajo (preozko okno, predolg napis). Na telefonu je glava
   visoka 56 px, zato je lik manjši (merilo 0,75 proti 0,92), napis na tabli pa
   večji, da ostane ~12 px; **oznaka uporabnika (»Gost · prijava« oz. ime)
   med nastopom izgine** in se ob koncu vrne (`visibility`, da skrita ne ujame
   klika), ker lik stoji v njenem prostoru. Tam, kjer glava oznake ne kaže
   (podstran s puščico nazaj) ali jo stran zapolni z dejanji, maskote ni.
2. **Samo gost in igralec brez Premium.** Nikoli organizator, admin, igralec s
   Premium, stran `/narocnina`, odprto okno ali predal.
3. **Vsak nastop traja največ 5 s** (WCAG 2.2.2: krajše gibanje ne potrebuje
   gumba za ustavitev). Prvi nastop 10–25 s po nalaganju strani, nato po 60–80 s
   od konca prejšnjega, največ 3 na nalaganje strani (osvežitev zaporedje
   začne znova). Prizor in napis vleče **vreča** (vsak enkrat na krog, krog teče
   prek nalaganj strani), ne kocka: kdor vidi le nekaj nastopov, ne sme dobiti
   občutka, da je en prizor pogostejši od drugih. Nikoli ob skritem zavihku,
   odprtem oknu ali meniju ali kadar se prizor glavi ne prilega. **Tudi ob
   `prefers-reduced-motion`** (odločitev lastnika, 28. 9. 2026): Windows jo
   sporoči, kadar so v sistemu izklopljeni »Učinki animacije«, kar je pogosto
   privzetek šibkejšega prenosnika, šolskega računalnika ali oddaljenega
   namizja in ne gledalčeva izbira — maskote tam ni bilo nikoli. Pogoj 5 s
   (WCAG 2.2.2) zato velja brez izjeme.
4. **Animirata se samo `transform` in `opacity`** (poleg njiju `visibility` pri
   oznaki uporabnika in znaku, da nevidna ne ujame klika); glava se ob nastopu
   ne premakne (platno je absolutno postavljeno, ne zavzame mesta v mreži).
5. **Barve so samo hišne** (črnilo, modra polna, zelena, bela) — lik je barvit,
   a paleta ostane ista. Brez senc, gradientov, emojijev in vijolične. Črtni
   deli lika so okrogli (risba, ne vmesnik), zato zanje ne velja radij 0.
   **Napisi so kratki in šaljivi** (odločitev lastnika; edino mesto v vmesniku,
   kjer zapisniški ton popusti), a vsak omenja Premium, napis pa je vedno
   berljiv (najmanj ~12 px na zaslonu, tabla se prilagodi njegovi širini). Če
   napis nosi ceno, je to `{cena}`, ki jo izračuna koda iz
   `CENA_PREMIUM_MESECNO` (gledalec do 21 let 3,99 €, sicer 4,99 €; gost, ki
   starosti ne pove, višjo) — nikoli vtipkana številka, ker bi se ob spremembi
   cenika razšla z ceno na strani naročnine.
6. **Lik je dekorativen**: `aria-hidden`, brez fokusa. Dostopna pot do istega
   cilja ostane uporabniški meni (»Naročnina«); gostu tabla odpre registracijo
   na koraku »Paket« (ne prijave), prijavljenemu igralcu `/narocnina`.
7. **Drugih ilustracij in animacij ni.** Novi prizori in napisi istega lika so
   v okviru izjeme (nov zapis v `PRIZORI` oz. `NAPISI`); nov lik ali drugo
   mesto pojavljanja (razen tabele iz pogoja 8) je nova odločitev.
8. **Lik v tabeli paketov**: samo igralec na koraku »Paket« in samo namizje
   (nad 640 px); en nastop na odprto okno, prvič ko se korak pokaže (ne po
   urniku iz pogoja 3), pod 5 s; tudi ob `prefers-reduced-motion` (pogoj 3). Prizor se
   izmeri iz tabele in se ne pokaže, če se ne prilega (prelomljena vrstica,
   preozko okno). Platno je čez tabelo, a ne ujame nobenega klika in ne
   spremeni postavitve; animira se samo `transform` in `opacity`. Edina dodatna
   oblika je okvir okoli celice Premium: pravokotna obroba 2 px v modri polni.

**Nova izjema v 5b: lik ob palici paketa (organizatorski pregled).** Odločitev
lastnika, 29. 9. 2026 (predaja `design_handoff_organizatorski_pregled`). Na
strani »Moj profil« organizatorja stoji lik ob palici porabe paketa
(`komponente/MaskotaPrizori.tsx`, `LikNaPalici`; gostitelj in gibanje
`LikKvote` v `strani/OrganizatorskiPregledStran.tsx`). Za razliko od lika v
glavi ni prizor animatorja, ampak stalna poza z enim namenom: povedati, koliko
prostora v paketu je še ostalo.
- **Poza `tabla`** (kvota ni polna): lik stoji na sredini praznega dela
  palice in z iztegnjenima rokama drži tablo »3 prosta mesta«.
- **Poza `sedi`** (kvota polna): lik sedi na desnem koncu palice, noge visijo
  čez rob, glava in tabla sta nagnjeni; tabla pove »Polno — nadgradi« (pri
  najvišjem paketu »Polno do 1. 7.«) in vodi na `/narocnina`.
- **Ena palica naenkrat**: prva polna, sicer palica lig. Lik ne nosi podatka
  sam - isto pove opomba pod palico (»Še 3 lige v tej sezoni«) in oznaka
  »Polno«, zato ga ob `prefers-reduced-motion` ni treba skrivati.
- **Gibanje** (ni v posnetkih): vstop 0,5 s, zadržanje ~4 s, izhod 0,5 s; skupaj
  5 s, enkrat na obisk strani. Tabla izstopi navzdol »za palico« (ovoj odreže vse
  pod robom palice), sedeči lik vstran; ob koncu je element `visibility:
  hidden`. Ob `prefers-reduced-motion` je lik nepremičen in stalen.
- **Merilo** 1,4 na namizju in 1,05 na telefonu; črte lika so v enotah lika (se
  večajo z njim), ne v pikslih kot pri nogah prizorov v glavi.
- Ostane pravilo 5b, da je lik risba iz hišnih barv (črnilo, modra, zelena,
  bela); nikoli ne nosi tretjega tona in ne ujame klika, razen table pri
  sedečem liku.

### 5c. Izjema: celozaslonski oglas »Igralec Premium«

Odločitev lastnika, 29. 9. 2026 (predaja `design_handoff_premium_popup`). Ko
igralec brez Premium klikne zaklenjeno funkcijo, se čez celo stran pokaže oglas
(`komponente/PremiumOglas.tsx`, ponudnik `PremiumOglasKontekst.tsx`, risbe
`PremiumOglasPrizori.tsx`, gibanje `pomozno/animacijaOglasa.ts`, besedila in
cene `pomozno/premiumOglas.ts`, slogi v razdelku »Oglas Igralec Premium« v
`slog.css`). Tri različice iste ponudbe — 1a Zavesa, 1b Ključavnica, 1c Končni
izid —, vsaka za namizje in telefon (pod 768 px); ob vsakem odprtju se z
`Math.random()` izbere ena, vsaka z verjetnostjo 1/3. Ton je glasnejši kot
drugje (»Zavesa gor.«, »KLIK!«, žig »Premium zmaga«), lik nastopi tudi na
telefonu, nalepka in žig sta zasukana, zavesa in ključavnica se gibljeta do
4,7 s. Izjema velja samo za ta oglas in samo, če veljajo **vsi** pogoji hkrati:

1. **Sproži ga samo klik na zaklenjeno funkcijo** (zasebna statistika; spremljanje
   lig je od 23. 10. 2026 brezplačno, glej 5f); nikoli sam od sebe, po urniku ali ob nalaganju strani.
   Vidita ga samo gost in igralec brez Premium; organizator in admin ne.
2. **Zapre ga gledalec**: »Ne zdaj ×« se pojavi po 2 s, prej ne deluje ne gumb
   ne Escape. Oglas je pravi modal: `role="dialog"`, `aria-modal`, fokus ob
   odprtju na glavnem gumbu, ozadje `inert`.
3. **Barve, pisave in oblike so hišne**: samo spremenljivke iz razdelka 2, tri
   pisne družine, radij 0, brez senc. Gradient je samo vzorec prog zavese;
   `filter: blur` je samo na izmišljenih vrednostih predogleda, ki so zato
   `aria-hidden`. Ikon ni; lik, ključavnica in konfeti so risba (črtni deli lika
   so okrogli kot pri maskoti).
4. **Cene niso vtipkane**: gredo iz `CENA_PREMIUM_MESECNO` in
   `CENA_PREMIUM_LETNO`. Cenovni pas (»Mlajši od 21?«) izbere stikalo samo pri
   gostu; prijavljenemu ga določa račun (Stripe računa po njem), zato stikala
   nima. **Socialni dokaz je pravo število** (`GET /premium/dokaz`); brez
   števila ali pod mejo vrstice ni, imen igralcev s Premium pa oglas nikoli ne
   pokaže (kvadratki so brez črk — predaja jih ima z začetnicami samo kot primer).
5. **Pri `prefers-reduced-motion: reduce` je takoj končno stanje.** To je
   namerno drugače kot pri maskoti v glavi (5b, pogoj 3): tam je lik kratka
   dekoracija, tu je oglas čez cel zaslon.
6. **Drugih oglasov ni.** Nova različica, nov sprožilec ali kaj podobnega na
   drugem mestu je nova odločitev. (Poziv k računu in »To si ti?« sta taka
   odločitev, razdelek 5f.)

### 5d. Izjema: razlaga ratinga (`/o-ratingu`)

Odločitev lastnika, 9. 10. 2026 (predaja `design_handoff_razlaga_ratinga`, smer
»1a Zapisnik«). Stran »Kako deluje Turnirko rating« je ena zgodba v desetih
korakih in ima tri stvari, ki jih drugje v vmesniku ni; izjema velja samo za to
stran (`strani/RazlagaRatingaStran.tsx`, `komponente/RazlagaKoraki.tsx`, slogi v
razdelku »Javna razlaga ratinga« v `slog.css`):

1. **Maskota na treh mestih** — korak 02 (»Zmaga je zmaga.«), 07 (»Prvi dan
   skače.«) in 10 (»Vprašaj.«). Isti lik in ista tabla kot v 5b (`Lik` +
   `Tabla`, ovoj `LikSTablo` v `MaskotaPrizori.tsx`), a **statična poza**:
   roki dvignjeni, tabla nad glavo (leva roka `rotate(150)`, podlaket
   `rotate(20)`, desna zrcalno). Lik stoji na 1 px črti črnila in ima **en
   nastop ob prvem prikazu sekcije**: dvig izza črte (`translateY(105%) → 0`,
   620 ms `cubic-bezier(.2,.8,.2,1)`), tabla se v 520 ms z zamikom 260 ms
   poravna iz −10°. Lik je `aria-hidden`; pri `prefers-reduced-motion: reduce`
   je takoj v končnem stanju (kot oglas 5c, drugače kot maskota v glavi).
2. **Animirani grafi ob prvem prikazu in vlečenje krivulje** — 60 stolpcev
   napovedi, 61 stolpcev K in palice teže zrastejo v 600–700 ms (`transform` oz.
   višina/širina, nikoli barva), ko sekcija prvič pride v okno; krivulja v koraku
   01 je drsnik (`role="slider"`: miška, dotik, puščici levo/desno za 10 točk).
   Ostali prehodi: barve in obrobe 120 ms, plošča lestvic, razmerje možnosti in
   trak napredka na telefonu 200 ms.
3. **Vse ostalo velja brez izjeme**: radij 0, brez senc, brez gradientov, tri
   pisne družine, samo spremenljivke iz razdelka 2, zadetna površina na dotik
   ≥ 44 px, ikon ni.

Merilo ujemanja z maketo je prototip `*.dc.html` v istem brezglavem Chromu (ob
postrežbi prek HTTP, ker se `dc-import` prek `file://` ne naloži), ne PNG iz
predaje; podrobnosti in pasti so v `CLAUDE.md`.

### 5e. Izjema: uvodna animacija

Odločitev lastnika, 22. 10. 2026 (predaja `design_handoff_uvodna_animacija`,
različica »1a · Poteze«, tempo »Srednje«; `komponente/UvodnaAnimacija.tsx`,
stanje v `pomozno/uvod.ts`, slogi v razdelku »Uvodna animacija« v `slog.css`).
Ob prvem nalaganju aplikacije v zavihku (enkrat na sejo, `sessionStorage`)
papir čez celo okno pokaže znak Turnirka: poteze se naložijo od leve proti
desni, prižge se zelena, izpiše se »Turnirko«, logotip odleti na svoje mesto v
glavi, črti glave se narišeta, vsebina se dvigne. Trajanje je stalno: logo
pristane ob 1,7 s, konec je pod 3 s (WCAG 2.2.2). Animirata se samo
`transform` in `opacity`; barve, pisave in oblike so hišne (radij 0, brez senc
in gradientov). Predvaja se tudi ob `prefers-reduced-motion` (odločitev
lastnika, kot pri 5b). Uvod je `aria-hidden`, ne prevzame fokusa in ne zakasni
nalaganja podatkov. Drugih uvodnih ali prehodnih animacij ni.

### 5f. Poziv k računu in »To si ti?«

Odločitev lastnika, 23. 10. 2026. Gostje gledajo izide in odidejo, računa pa si
ne ustvarijo, ker ga za ogled ne potrebujejo; brezplačen račun zato dobi prvi
mesec Premium brez plačila (preizkus, zaledje `PreizkusPremiumStoritev`). To
gostu povesta dve mesti, ki nista oglas Premium iz 5c (ta ostane sprožen samo s
klikom na zaklenjeno funkcijo):

1. **Poziv** (`komponente/PozivRacuna.tsx`, pravila v `pomozno/pozivRacuna.ts`):
   navadno `ModalnoOkno` brez gibanja in brez risbe — naslov, en odstavek,
   kolofon (Račun 0 € · Premium prvi mesec brez plačila · Kartica ni potrebna),
   »Ustvari račun« (glavni), »Ne zdaj« in »Že imaš račun? Prijava«. Na telefonu
   (≤ 640 px) je spodnji list čez širino zaslona (`ModalnoOkno spodaj`, 3 px
   črta na vrhu), da zgornji del strani ostane viden.
   - Samo gost, **po 30 s na strani in šele ob naslednjem prehodu na drugo
     stran**, ko se ta izriše (~0,7 s). Okno nikoli ne ujame klika: kar je gost
     kliknil, se izvede.
   - Izhod je vedno mogoč (»Ne zdaj«, ✕, Escape, klik ob okno). Vsak izid
     začne premor: po prvem 7 dni, potem 30 dni; največ enkrat na sejo. Po
     pozivu maskota (5b) do konca seje ne nastopi.
   - Nikoli na straneh nakupa, registracije, pogojev, upravnih straneh in
     straneh za tisk, ne med uvodom (5e) in ne čez drugo okno, predal ali meni.
   - Poskus: okno dobi polovica gostov (`DELEZ_Z_OKNOM` v
     `pomozno/statistika.ts`), druga polovica je primerjava. Ko je odločeno,
     delež postane 1 ali 0.
2. **»To si ti?«** na profilu igralca: samo gost, obvestilo z modrim levim
   robom pod grafom ratinga, »Ustvari račun« odpre kratko registracijo z že
   vpisanim imenom in klubom, »Prijava« prijavo. Vrstica je ista na vsakem
   profilu — gost ne izve, ali ima igralec račun.

Obe poti odpreta **kratko registracijo** (brez korakov »Vloga« in »Paket«).
Besedilo ostane zapisniško: brez vzklikov, številka pove (0 €, prvi mesec), in
nikoli ne obljubi, kar brezplačen račun po preizkusu ne da.

3. **»Spremljaj« za gosta** (stran lige, »Sledi ligi →« na domači strani):
   od 23. 10. 2026 je spremljanje lig brezplačno, zato gost gumb vidi; klik
   odpre kratko registracijo, ki na prvem koraku pove ligo (»Liga Savinja D:
   po vsakem kolu ti pošljemo izide in lestvico«), po prijavi pa račun ligo
   spremlja sam. Oglas 5c za spremljanje lig ni več (kontekst »lige« je odšel).

**Obvestilo po kolu po e-pošti** (zaledje `ObvestilaPoKoluStoritev`,
predloga `posta/SporociloKola`) je razlog, da se gost vrne: po vsakem
odigranem kolu dobi izide, lestvico in — če je igral — svoje tekme s
spremembo ratinga. E-pošta sledi temu dokumentu, kolikor odjemalci pošte
dopuščajo: papir `#fbf9f5`, črte namesto kartic (3 px črna pod glavo, 1 px
med vrsticami), mono oznake z velikimi črkami, radij 0, brez senc in slik,
ena modra ploskev (`#0071ab`, »Odpri ligo →«), zelena/rjasta samo za zmago/
poraz in spremembo ratinga, svetlomodra podlaga za vrstico prejemnikove
ekipe. Pisave so sklad z zamenjavami (odjemalci jih ne nalagajo). Vrstica o
Premium je ena poved z navadno povezavo — ne oglas. Nastavitev je okno
»Obvestila« v meniju računa (isti kvadratek kot spremljanje), odjava
`/odjava-obvestil` pa je gumb in ne samodejna (pregledovalniki pošte
povezave odprejo sami).

### 5g. Izjema: izkaznica »Moji igralci« (november 2026)

Sklop »Moji igralci« na domači strani (`MojiIgralciIzkaznica`, razdelek »Moji
igralci (izkaznica)« v `slog.css`) je ena velika izkaznica naenkrat; igralci so
zavihki. Predaja: `design_handoff_moji_igralci`. Štiri odločitve lastnika, ki
so izjeme od drugih razdelkov:

1. **Profilna slika stoji tudi na domači strani** (4d: prej tri mesta):
   portret 240 px (na telefonu 88 px), v zavihku 36 px. Igralec brez slike ima
   v istem okvirju obris glave in ramen.
2. **Gibanje (točka 12):** rating se naštevilči (od vrednosti − 96, 900 ms,
   številčni izpis) in vrstice izkaznice se dvignejo ob vstopu (420 ms,
   zamik 45 ms na vrstico, največ 12). Animirata se samo `transform` in
   `opacity`; ob `prefers-reduced-motion: reduce` je takoj končno stanje.
   Sproži se ob prvem prikazu vsebine, menjavi zavihka in prehodu
   nalaganje/napaka → vsebina.
3. **Črtkana obroba** (`2px dashed #14110f`) za »vstopnico« (naslednji termin) in
   prazno izkaznico.
4. **`container-type: inline-size` in `cqw` v `clamp()`** namesto media
   queryjev: sklop se prilagaja širini svojega vsebnika (isti izrazi pri 1200 in
   350 px).

Izmerjena odstopanja od zapisa v predaji, da se sklop ujema z maketo:
Bricolage ima v sklopu `font-variation-settings: 'opsz' 14` (maketa nalaga
statično pisavo brez optične osi; avtomatsko merilo bi velike številke zožilo
za 11 %), priimek v zavihku je Karla 700 (maketa Karle 800 ne nalaga) in gumb
»Poišči igralca« je visok 74 px (maketa ima `min-height` 48 px na škatli
`content-box`).

### 5h. Izjema: končna razvrstitev — stopničke (november 2026)

Razdelek »Končna razvrstitev« zaključenega dogodka (`komponente/KoncnaRazvrstitev`,
razredi `.stopnice__*`, `.nivoji__*`, `.koncna-razvrstitev__*` v zadnjem razdelku
`slog.css`) je po predaji `design_handoff_koncna_razvrstitev` (možnost 1b, tisk 1c)
**drznejši od vsega ostalega v sistemu**. Lastnik je prenovo zahteval 4. 11. 2026;
izjema velja samo za ta razdelek in njegov tisk. Mere so prepisane iz makete in se ne
poravnavajo na ritem 8 px (10, 14, 20, 28, 84, 128 px so namerni).

**Kaj je prikazano:** samo mesta 1.–3. (ali 1., 2. in dve »3.–4.«) kot prave stopnice,
vsi ostali za črnim trakom »Še 44 igralcev · Pokaži vse ↓«, ki se razgrne po nivojih
(5.–8., 9.–16. …). **Rating, sprememba ratinga in razlika nizov so izpuščeni**; bilanca
(`9 – 0`) samo pri krožnem sistemu, ker po njej določa vrstni red.

Pet izjem, vsaka z mejo:

1. **Velikost slike** (4d: prej 72/44 px): 240–320 px na namizju, 116–148 px na telefonu.
   Ostane: radij 0, obroba 1 px črnila, brez medalj in okvirjev v barvi mesta, `alt=""`.
   Slika je `SlikaIgralca` z `velikost="VELIKA"` (480 px na strežniku); okvir dobijo vsi
   na stopničkah, kakor hitro ga ima eden, če slike nima nihče, jih ni.
2. **Ploskve v barvi mesta**: odličje ni več črta ob robu, ampak polna ploskev bloka.
   Zmagovalec `--barva-poudarek` + črnilo, drugi `--barva-glavna-polna` + bela (NE
   `--barva-glavna`: bela nanjo pade pod AA; kontrast 5,3 : 1), tretji črnilo + papir.
   Barve ostanejo pomensko iste.
3. **Tipografija**: številke mest 84–220 px presegajo `--tip-rezultat`. Veljajo samo na
   stopnicah (1.: 220, 2.: 180, 3.: 128, deljeno 100 oz. 84 px; na telefonu 52–24 px).
4. **Gibanje** (točka 12): vstop stopnic 520 ms (`transform`, `opacity`, zamik 90 ms po
   vrsti) in razgrnitev 420 ms (`grid-template-rows`) + 300 ms (`opacity`). Nič drugega.
   Ob `prefers-reduced-motion: reduce` je takoj končno stanje. Začetno stanje je vidno;
   skrije ga šele `useLayoutEffect`, časovnik 60 ms ga spusti (ne `requestAnimationFrame`).
5. **Postavitev po širini vsebnika, ne okna**: `container-type: inline-size` in
   `@container (max-width: 899px)` — namizne stopnice (2. – 1. – 3. od leve) nad 900 px,
   pod njim palice 1., 2., 3. od zgoraj navzdol, vsaka krajša od prejšnje. Glava razdelka
   sledi strani (na telefonu je razvrstitev zavihek brez zgornje črte).

Zaprt seznam je skrit pred tipkovnico in bralnikom (`visibility: hidden` po koncu prehoda),
gumb ima `aria-expanded` in `aria-controls`. Gumb »Natisni razvrstitev« vodi na
`/dogodki/:id/razvrstitev-tisk` (razdelek 6): natisne se vsa razvrstitev, ne glede na to,
ali je seznam na zaslonu razgrnjen. **SV regija** dobi nove stopničke, seznam ostalih po
nivojih (`RazvrstitevPoNivojih`) pa ostane, kot je bil.

Preverjanje: razvojna pot `/dev/koncna-razvrstitev?primer=izlocilni|krozni|ekipni&stanje=zaprto|odprto&naprava=namizje|telefon&prikaz=tisk`
(`dev/KoncnaRazvrstitevPosnetki`, podatki iz predaje). Merilo je prototip
`Koncna razvrstitev.dc.html` v istem brezglavem Chromu: mere in lege vseh besedil so se
ujemale na 0,00 px, piksli do 0,04 % (pri tisku mora biti list brez zaslonskega obrisa,
ta spremeni zglajevanje črk).

### 5i. Pogled »Udeleženci« — nosilci, palice, spustni meni (november 2026)

Zavihek »Udeleženci« dogodka (in seznam prijavljenih, ki ga gost vidi v pripravi;
`komponente/UdelezenciPogled`, `komponente/MeniIzbire`, razredi `.udelezenci__*` in
`.meni-izbire__*` na koncu `slog.css`, pravila v `pomozno/udelezenci`) je po predaji
`design_handoff_udelezenci` (varianta 1a) razporejen po **jakostnih mestih**: četverica
nosilcev kot kartice, nato skupine 5–8, 9–16 in od 17 naprej, v vsaki vrstici palica
ratinga. Isti pogled velja za posameznike, pare (rating `2184 / 2165`, palica povprečje) in
ekipe (podnapis »Kader: …«) ter za vse tri faze (priprava, v teku, zaključen). Lastnik je
prenovo zahteval 5. 11. 2026; mere in teže so prepisane iz makete in se ne poravnavajo na
ritem 8 px (10, 14, 20, 26 px itd. so namerni).

Izjeme, vsaka z mejo:

1. **Filter kluba je spustni meni, ne vrsta gumbov** (odločitev lastnika; razdelek 4,
   »segmentirani izbirnik«, tu ne velja). Meni je lasten (ne `<select>`): plošča ima ob
   postavki število, izbrana postavka modro črto 4 px in `--barva-glavna-mehko`. Odpre se
   samo en meni, zapre z izbiro, klikom zunaj in Escape; `aria-haspopup="listbox"`,
   `role="listbox"`/`option`, puščici in Enter.
2. **Tipografija zunaj lestvice**: ime na kartici 32 px (par 22, ekipa 26; telefon 24, 15, 19),
   rating 48 px (par 26; telefon 30, 15), imena v vrstici 17 px, oznake 10–12 px.
3. **Palica ratinga** je podatek in ne dekoracija: 6 px, polnilo `--barva-glavna`, širina
   `(rating − 1400) / 8` odstotkov (`PALICA_NAJNIZJI_RATING`, `PALICA_RATINGOV_NA_ODSTOTEK`).
   Meji sta iz makete in sta ena sama konstanta; pod 1400 je palica prazna.
4. **Zbledeli** udeleženci (`opacity: 0.62`): izpadli in odstopili v teku turnirja. Edino mesto
   v sistemu, kjer prosojnost pomeni stanje; ime ostane pri 5,0 : 1, sekundarno besedilo (klub, ocena) pade pod 4,5 : 1 - namerno, izpadel ni več v igri.
5. **Značka stanja** je mono besedilo brez podlage: »V igri« in »Končal 1.–4.« v
   `--barva-poudarek-tekst`, vse drugo `--barva-crnilo-3`.

Kdo je »v igri« med turnirjem, strežnik ne hrani; vmesnik ga izpelje iz tekem izločilne
mreže (`stanjaMedTurnirjem`) in ga **ne izpiše** pri krožnem sistemu, formatu TOP in SV regiji,
kjer izpada ni. Vrstice s tremi stolpci so ena struktura za namizje in telefon (640 px), razen
besedila v polju za iskanje.

Preverjanje: stran `/dogodki/:id` z lažnim zaledjem. Merilo je prototip
`Udelezenci prenova.dc.html` v istem brezglavem Chromu: besedila in škatle se ujemajo na
0,5 px, piksli 0 % v vseh stanjih iz predaje (priprava, v teku, zaključen; posamezniki,
dvojice, ekipe; odprt meni, filter kluba; namizje 1280 in telefon 388 px). Ciljni posnetki iz
predaje niso ponovljivi na piksel (črta 3 px je v njih široka 2 px, vrstice 1–2 px drugje).

### 5j. Izjema: gumb »?« in pomoč za organizatorje (november 2026)

Odločitev lastnika (16. 11. 2026): ob funkcijah organizatorja stoji okrogel
gumb »?« (Lucide `circle-help`, 18 px v polju 22 px, poteza 1.75,
`currentColor`: mirno `--barva-crnilo-3`, ob prehodu in odprt modra). Zadetkovna
površina je 44 px prek `::after`, zato gumb ne premakne postavitve. To je edina
ikona ob besedilu v vsebini; ne uporabljaj je za nič drugega.

- **Vidita ga samo organizator in admin** z vklopljenimi namigi (stikalo v
  meniju z imenom). Gledalec ga nikoli ne vidi — zaslon uporabnika št. 1 ostane
  nespremenjen.
- **Oblaček, predal in stran so oglati** po ostalih pravilih: 1 px obroba, 3 px
  črta na vrhu (predal: na levem robu), brez sence in radija. Oblaček stoji pod
  gumbom, nad njim ali ob njem, kjer je cel; če v okno ne gre, drsi samo sredina,
  glava in »Preberi več« pa stojita za črto 1 px. Na telefonu je spodnji list;
  predal je na namizju 460 px ob desnem robu in NI
  modalen (stran pod njim ostane uporabna), na telefonu pokrije zaslon.
- **Gumb ne sme stati v `<label>`** (bil bi krmilo, ki ga oznaka poimenuje).
  Polje obrazca z gumbom zgradi `pomoc/OznakaZNamigom` (`<div class="obrazec__polje">`
  + `<label htmlFor>`); v naslovu sekcije gre gumb v `<h2>` za besedilo.
- **Narisani prikazi** (`.sh-*`, `pomoc/sheme/`) so makete in sheme v hišnih
  barvah, ne posnetki zaslona: modra = dejanje, zelena = napredovanje, rjasta =
  izguba. Poudarek škatle je 3 px notranja črta na levem robu (`box-shadow: inset`
  zato, da ne premakne vsebine — to ni senca). Pod 360 px širine prikaza (poizvedba
  vsebnika) gredo vrstice s puščico v stolpec.

### 5k. Izjema: delovna ploskev žreba (november 2026)

Odločitev lastnika (23. 11. 2026, predaja `design_handoff_skupine_mreza_listki`): tri
orodja organizatorja so prenovljena kot **delovne ploskve**, ki pokažejo ves žreb oz. stanje
tiska naenkrat, z manj besedila in brez dolgih seznamov izbirnikov. Zasloni so v kodi
`RocniSkupineOkno` (»Popravi skupine« / »Ročni vpis skupin«, varianta 1a), `RocnaMrezaOkno`
(»Popravi mrežo« / »Ročna mreža«, 1b) in `ListkiPloskev` (stran »Listki za tiskanje«, 1b; isti
pogled za ekipne zapisnike), razredi `.rocne-skupine__*`, `.rocna-mreza__*`, `.listki-ploskev__*`,
`.listki-tabela__*`, `.listki-ploscica*` v razdelku 17 `slog.css`.

- **Okno skupin** je zelo široko (`ModalnoOkno zeloSiroko`: 1180 px, na višino zaslona, zastor
  odmaknjen 40 / 32 px); glava, orodna vrstica in noga stojijo, drsi samo telo. Skupine so v štirih
  stolpcih; prvi klik izbere igralca, drugi zamenja, prosto mesto sprejme izbranega (»+ Premakni
  sem«). Na telefonu je celozaslonski list z lepljivo nogo.
- **Mreža in listki** sta čez cel zaslon (`ModalnoOkno celZaslon` oz. stran zunaj `Postavitve`) in
  imata **črno glavo** 72 px (telefon 64): edini zaslon v vmesniku s črno glavo. Besedilo na njej je
  `--barva-na-crni-glavi` #cfc7bd, onemogočen glavni gumb `--barva-crnilo-2` z besedilom
  `--barva-na-crni-onemogocen` #8a8078, črta v stranskem stolpcu `--barva-crta-stranska` #c9c1b6
  (na `--barva-polnilo` bi bila `--barva-crta` rjava). Desni stolpec je `--barva-polnilo`, od
  vsebine ločen s črto 3 px.
- **Vlečenje z miško** (mreža): mesto na mesto zamenja, na odlagališče naredi mesto prazno, nad
  četrtino preklopi pogled vanjo. To je izjema od pravila »nič ne lebdi«; vir, ki ga vlečeš, ima
  motnost .35, cilj 2 px modro obrobo. **Vlečenje nikoli ni edina pot**: Enter ali preslednica
  mesto izbere, drugo mesto ga zamenja; na telefonu tap odpre spodnji list z iskanjem.
- **Šrafura** `repeating-linear-gradient(135deg, …)` je edini gradient razen 8 % polnila grafa:
  rumenkasta za prosto mesto mreže (prosti prehod) in modra za listke, ki čakajo na potrditev tiska.
  Pomen nosi tudi besedilo (»prosto«, »Je natisnjenih …?«), šrafura je samo podlaga.
- **Tipografija zunaj lestvice**: 104 px številka listkov za tisk (Bricolage 800, `-.05em`,
  vrstica .85), 11–13 px mono oznake, 13–15 px imena v ploščicah; mere so iz prototipa.
- **Stanje listka** nosi barva ploščice: bela = še ni natisnjen, `--barva-glavna-polna` = za tisk,
  `--barva-polnilo` = natisnjen. Legenda na glavi to pove z besedo (barva ni edini nosilec).
- Pod **1000 px** (tablica, telefon) dobita mreža in listki postavitev telefona (zavihki,
  spodnji list), ker stolpcev prototipa tablica ne obdrži (`useKompakten`); skupine so do 640 px
  v štirih, nato 3, 2 in 1 stolpcu. Prototip tablice ne pozna, mere zanjo so izpeljane.

Preverjanje: razvojna pot `/dev/prenova-zreba?zaslon=skupine|mreza|listki&naprava=namizje|telefon&stanje=…`
(`dev/PrenovaZrebaPosnetki`, podatki iz predaje; stanja se pripravijo s pravimi kliki in
vlečenjem). Merilo je prototip `Posnetki.dc.html` v istem brezglavem Chromu: vseh 20 stanj
(namizje 1280 × 900, telefon 390 × 844) se ujema na 0,00–0,23 % pikslov; edina izjema je izbran
igralec v skupinah (0,63 %): prototip tam črke izriše s podpikslovnim glajenjem, razmiki so enaki.
Prototip nima vrstične višine: besedilo brez nje je `normal`, ne 1,5 iz telesa, zato imata
ploskvi `line-height: normal`; škatle z izrecno širino v prototipu so `content-box`
(okno skupin 1180 + 2 px, desni stolpci 340/300 + 3 px, tekma 2. kola 270 + 2 px).

### 5l. Izjema: Skupine — ploščice in matrika (december 2026)

Odločitev lastnika (8. 12. 2026, predaja `design_handoff_skupine_matrika`, varianta 1b): zavihek
Skupine turnirja s skupinskim sistemom ni več seznam lestvic, ampak **ploščice** (mini lestvica
vsake skupine) in **ena odprta skupina** pod vrsto, v kateri je ploščica. Odprta skupina ima dva
pogleda: **Matrika** (križna tabela, privzeto) in **Po kolih**. Na telefonu so ploščice vodoraven
trak, matrika ima stolpce s številkami mest. Komponente `SkupinePregled`, `KrogOkno`,
`ModalnoOkno krog`, logika v `pomozno/skupine.ts`; razredi `.skupine-pogled*`, `.ploscica-skupine*`,
`.ploskev-skupine*`, `.izbirnik-pogleda*`, `.matrika*`, `.matrika-tel*`, `.kola-skupine*`,
`.skupine-trak*`, `.krog-okno*` v zadnjem razdelku `slog.css`. Sistem SV regija in krožni sistem
ostaneta pri lestvici z gumbom »Kako je bil izračunan krog?«.

Izjeme, ki jih je lastnik izrecno izbral:

1. **Ploščice v mreži po tri** (5.1 prepoveduje vrsto enakih kartic): ploščica je podatek
   (mini lestvica, stanje, palica napredka), ne okras. Brez radija in sence. Stolpcev je 3, 2 ali 1
   po širini (`steviloStolpcev`), zareza ploskve kaže na odprto ploščico.
2. **Polne črne ploskve**: izbrana ploščica, glava okna kroga in diagonala matrike.
3. **Barvne podlage celic** (mehka zelena = zmaga, rjasta = poraz, modra = v igri) kot nosilec
   izida. Izid je vedno izpisan, legenda je pod tabelo, zato barva ni edini nosilec.
4. **Oklepaj kroga**: 3 px modra črta ob mestih izenačenih; je gumb (namizje) oz. mesto je gumb
   (telefon) in odpre okno kroga **za ta krog**: končna mesta, merila po vrsti, dokaz (tekme med
   izenačenimi) in »Zakaj ne šteje cela skupina?«. Okno ima 640 px, črno glavo, na telefonu je
   spodnji list do 90 % višine.

Odstopanja od prototipa (po izbiri lastnika ali predaje):

- **Rating v matriki je poravnan desno** v svojem stolpcu 72 px (tudi glava), da stoji bližje
  celicam; prototip ga ima levo takoj za imenom. Lastnik, 8. 12. 2026.
- **Po kolih** barva izid po zmagovalcu (zmaga zelena, poraz rjasta), kot pravi README predaje;
  prototip barva po vrstici.
- Matrika, ki ne gre v širino (5 igralcev pri 900 px), se drsi vodoravno v sebi, stran ne.

Preverjanje: razvojna pot `/dev/skupine?stanje=…&naprava=namizje|telefon` (`dev/SkupinePosnetki`,
podatki iz `skupine-podatki.js` predaje, okno se odpre s pravim klikom na oklepaj). Merilo je
prototip `Posnetki 1b.dc.html` v istem brezglavem Chromu; z izvzeto glavo strani in stolpcem
ratinga se vseh 12 stanj ujema na 0,00–0,05 % pikslov (največ Po kolih zaradi barv po
zmagovalcu). Ostanek so oblike črk iz različnih virov pisav (Google Fonts proti fontsource).

### 5m. Izjema: stran Lestvica (december 2026)

Odločitev lastnika (predaja `design_handoff_lestvica_2026_12`): kategorije so ves čas vidne v
enem traku, spol je spustni meni, okna »Filtriraj« ni. Izjeme veljajo **samo za `/lestvica`**:

1. **`h1` na namizju je 64 px / 800** in brez nadnaslova (na telefonu 36 px, kot drugi seznami).
2. **Glava tabele je Karla 14 px / 400**, navadna pisava namesto mono verzalk.
3. **Lupa in puščica sta ikoni**: lupa v iskalniku (namizje) in na gumbu 44 × 44 px (telefon, z
   `aria-label`), puščica ob spolu.
4. **Izbrana kategorija** je na namizju polna črna ploskev, na telefonu modro besedilo s 4 px modro
   črto. Pri 360 px je gumb širok okoli 42 px (pod 44), visok pa 52 px, da je vseh osem v eni vrsti.
5. **Moja vrstica** ima samo mehko modro podlago in krepko ime, brez črte ob robu, in je lepljiva.

Novih barv ni. Merilo je prototip iz predaje v istem brezglavem Chromu: lege, velikosti in barve
besedil se od naslova navzdol ujemajo na 0,00 px (1280, 800 in 390 px; pri 800 px ob enakem
stranskem robu, ker ima aplikacija do 900 px rob 24 px in ne 40, da je vsebina poravnana z glavo).

### 5m. Izjema: vrv »1 na 1« (december 2026)

Predaja `design_handoff_ena_na_ena` (22. 12. 2026): stran `/dvoboj` in sklop »Ena na ena« na
domači strani. Komponente `EnaNaEna`, `VrvDvoboja`, izračun v `pomozno/vrvDvoboja.ts` (s testom),
razredi `.enanaena*` in `.vrv*`. Izjema velja samo tu:

1. **Barva je oznaka IGRALCA** (levi modra, desni zelena) in ne zmage ali poraza; rjaste,
   `profil__zmaga` in `profil__poraz` v tem sklopu ni.
2. **Barvni številki izida v 208 px** (telefon 132 px, dvomestni izid 104 px), dvopičje točno na osi.
3. **Barvni ploskvi ob vrvi**: računalnik `--barva-glavna-svetla` in `--barva-poudarek-srednje`,
   telefon svetlejši `--barva-prvi-mehko` in `--barva-drugi-mehko`, ker po njiju teče besedilo.

4. **Portreta ob izidu** (odločitev lastnika, 22. 12. 2026; v predaji ju ni): slika 240 px nad
   imenom, izid na sredini njene višine; na telefonu čez cel stolpec, v sklopu domače strani 280 px
   ob imenu, pod 1101 px nad njim, na telefonu pokončna 4 : 5. Namesto črnega okvirja ima pas v barvi igralca, debel kot vrv. Kadar ima sliko le eden,
   dobi drugi obris glave v svoji barvi; brez obeh slik okvirjev ni in veljajo mere predaje.

5. **Sredinska poravnava** (odločitev lastnika, 22. 12. 2026, mimo predaje): gumb za naslednji par
   je na strani pod izidom, v sklopu domače strani pod vrvjo; napoved je na sredini dna strani.
   Ploščica izida v sklopu je povezava na stran para (ob prehodu podčrtana).

Drugih izjem ni: brez zaobljenih robov, senc in animacij. Pod 1101 px velja telefonska oblika vrvi.

### 5n. Izjema: Zdaj na mizah (december 2026)

Odločitev lastnika (predaja `design_handoff_zdaj_na_mizah`). Velja samo za ta blok na strani turnirja:

1. **Risba mize**: modra ploskev, bela črta, mreža. Okvir dvorane ima polmer 12 px, mize in gumbi na povečani mizi 4 px, žogica servisa je krog.
2. **Gibanje**: samo povečanje (380 ms) in pomanjšanje (240 ms) mize ter zasuk puščice zavihka (200 ms). **Nova točka se nikoli ne animira.**
3. **Ikone**: lupa, puščica zavihka, puščici in križec na povečani mizi, vse z `aria-label` ali ob besedi.
4. **Sredinska poravnava** na mizi, ker igralca stojita vsak na svoji strani mreže.
5. **Povzetek ob naslovu je Karla 17 px**, ne mono verzalke.

Zelena miza pomeni poklicano tekmo, modra tekmo v igri. Organizatorjeve mize na strani Mize ostanejo črne.

### 5o. Izjema: izobraževalni videi (december 2026)

Naročilo lastnika (29. 12. 2026): videi z YouTuba na strani Pomoč, v njenih člankih in v povabilu na
nadzorni plošči. Pravila vsebine so v `docs/pravila/pomoc.md`.

1. **Naslovnica je narisana** (`.video-naslovnica`), ne sličica z YouTuba: naslovna kartica, s katero se
   film začne. Razmerje 16 : 9, rob 1 px, pod znamko črta 3 px, naslov v display 800 do 80 px. Mere
   so v `cqw`, zato je enaka na vsaki širini; pod 560 px ostanejo naslov, dolžina in gumb.
2. **Predvajanje je beseda »Predvajaj«** na modrem gumbu, brez ikone in brez trikotnika čez sliko.
   Klikljiva je vsa naslovnica.
3. **Naslovnica je samo za uvod.** Kratki videi so vrstice s tanko črto (številka display 300 v modri, naslov,
   opis, dolžina, »Predvajaj«), ne mreža kartic; video se odpre pod vrstico. V članku stoji ena vrstica z
   modrim levim robom 4 px, kot »Naslednje« na nadzorni plošči.
4. **Okvir YouTuba** ima rob 1 px in zasede mesto naslovnice, zato se ob kliku nič ne premakne. Njegovih
   barv, ikon in zaobljenih gumbov ne določamo mi; okoli njega zato ne dodajaj svojih.

---

### 5p. Ligaški večer in zapisnik na tablici (januar 2027)

Lastnik je 1. 1. 2027 izbral zapisnik A »List« in večer 1 »Urnik« (`docs/NACRT-LIGA-TABLICE.md`).

- **Zapisnik (`.zp-*`) je ležeči papirnati list**: vrstica na tekmo, pet okenc za nize, rezultat, stanje
  dvoboja. Mreža s tankimi črtami, pred stolpcem »Nizi« debela navpičnica. Zmagovalec krepko, poraženec
  siv. Spodnji pas kaže navodilo, med vpisom pa tipke; višina lista se ob tem ne spremeni.
- Pokončno in na telefonu sta igralca drug pod drugim, glave nizov so samo številke.
- Zastor med postavama je edina črna ploskev: pove, da tablica zamenja roke.
- **Večer (`.vecer*`) je urnik**: par miz je vrsta, zaporedno srečanje stolpec. Leva črta kartice pove
  stanje (siva čaka, modra teče, zelena končano, rjasta kliče).
- »Zdaj se igra« (`.zdaj-liga*`) na strani lige je seznam s črtami brez kartic in brez zelene; zelena
  vrstica s pozivom je bila za dvorano zavrnjena.

## 6. Tisk (listki, zapisnik NTZS)

Tisk je **črno-bel** in nosi isto tipografijo: display 800 za imena, mono za
oznake in številke. Brez podlag, brez sivin pod 10 %, samo `1px` in `2px` črne
črte. Polja za vpis rezultata so prazni pravokotniki `40px` višine, mreža
`repeat(5, 1fr)` z `4px` vrzeljo. Vsak listek ima glavo (miza, faza), dve
vrstici igralcev z klubom v mono in nogo z opombo o številu nizov in podpisu.

**Listki za tiskanje** (razdelek 5k): na zaslonu je samo delovna ploskev (tabela skupina × kolo,
ploščica = listek, desni stolpec s številom za tisk in sličicami listov A4). **Velikega predogleda
listkov ni več**: listi A4 se izrišejo samo za tisk (`@media print`), zato na zaslonu ni ničesar,
kar bi bilo videti kot natis. Sam listek, hrbtna stran in rezi so nespremenjeni.

**Izpis rezultatov** (`/dogodki/:id/izpis`; končna razvrstitev, skupinski in izločilni del, po
izbiri v enem dokumentu) ima na vsakem listu A4 isto glavo: znak in napis Turnirko, vrsta lista
v mono, črta 0,8 mm, ime turnirja v display 800, kategorija in sistem ter datum in kraj v mono,
desno logotip turnirja; v nogi pokrovitelji in »List 2 od 4«. Rob je odmik lista, `@page` nima
robov. Mreža in žrebi SV regije so ležeči, ostalo pokončno.

**Končna razvrstitev** (razdelek 5h; tudi `/dogodki/:id/razvrstitev-tisk`): vrh 1.–3. v vrsticah čez
celo širino, ostali v dveh stolpcih (oznaka nivoja v prvi vrstici nivoja in vsakega stolpca), ki se
polnita po vrsti, levi do dna lista, nato desni. Gostota sledi številu: 12 pt do ~55 igralcev na
listu, nato 10,5 pt in 9,5 pt, da gre seznam na en list ali največ na dva.

---

## 7. Jezik

Vse slovensko: vsebina, imena razredov, imena spremenljivk (`--barva-…`,
`.plosca`, `.gumb--glavni`), imena komponent in datotek. Brez šumnikov v
identifikatorjih (`sifranti`, ne `šifranti`), s šumniki v vsem, kar uporabnik
vidi. Sklanjaj pravilno (»3 ekipe«, »2 ekipi«, »10 ekip«) — za to že obstaja
vzorec v `DomacaStran.tsx`.

Ton: kratek, zapisniški, brez marketinga. »Igra 12 od 14 prijavljenih«, ne
»Odlična novica! Pripravili smo …«.

Vmesnik tika in ne predpostavlja spola: »Vrstni red je urejen ročno«, ne »Vrstni
red si uredil ročno«.
