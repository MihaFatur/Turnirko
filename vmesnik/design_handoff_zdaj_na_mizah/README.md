# Predaja: »Zdaj na mizah« kot dvorana (različica C)

Blok »Zdaj na mizah« na strani `/turnirji/:id` se preseli **pod seznam dogodkov** in postane **privzeto zaprt zavihek**. Odprt pokaže tloris dvorane z vsemi mizami in iskanje igralca. Dotik mize to mizo poveča čez cel okvir dvorane; to je semafor ene tekme.

Stanje kode, na katero se predaja opira: 26. 12. 2026 (V87, `ZdajNaMizah.tsx` s seznamom vrstic). Če se je koda od takrat spremenila, velja koda; pravila spodaj prilagodi in to povej.

## Kaj je v mapi

| Pot | Kaj je |
|---|---|
| `prototip/index.html`, `prototip/telefon.html` | Delujoč prototip, odpre se z dvojnim klikom, brez strežnika. Merilo za **obnašanje**: odpiranje, povečanje mize, iskanje, tipkovnica. |
| `prototip/prototip.js` | Pravila in izris v navadnem JS. `index.html?stanje=<ključ>` pokaže mirujoče stanje; ključi so v `STANJA`. |
| `prototip/osnova.css`, `prototip/pisave/` | Samo za prototip. **Ne prenašaj v aplikacijo.** |
| `posnetki/*.png` | Ciljni videz: namizje 1280, tablica 768, telefon 390 px. |
| `predloga/*.html` | Ista stanja kot HTML s pravim `src/slog.css`. Odpri jih, ko mapa leži v `vmesnik/`. |
| `zdaj-na-mizah.css` | Vsi novi slogi, pripravljeni za `src/slog.css`. |

Predloga in prototip sta merilo za videz, strukturo in obnašanje, ne koda za kopiranje.

## Obseg

**Zaledje**
- `dto/NapravaDto.java`: štiri nova polja v `VZivo`, nov zapis `Dvorana`
- `storitve/NapraveStoritev.java`: `vZivo`, `vZivoEkipno`, nova metoda `dvorana`
- `kontrolerji/NapraveKontroler.java`: nov klic `GET /api/v1/turnirji/{id}/dvorana`
- testi ob obstoječih

**Vmesnik**
- `src/komponente/ZdajNaMizah.tsx`: napisan na novo; po potrebi ga razdeli (`Dvorana.tsx`, `VelikaMiza.tsx`)
- novo `src/pomozno/zdajNaMizah.ts` in `zdajNaMizah.test.ts`: čiste funkcije iz razdelka 4
- `src/pomozno/vZivo.tsx`: nov `useDvorana`
- `src/api/tipi.ts`, `src/api/zahteve.ts`, `src/strani/TurnirStran.tsx`, `src/slog.css`
- `src/dev/skupinePodatki.ts` (nova polja v `TekmaVZivoDto`), `src/pomoc/vsebina/rezultati.ts`, `DESIGN.md`

**Ne spreminjaj**
- strani Mize, zaslona za igralce in naprav na mizah. Tloris za gledalce je namenoma druga komponenta kot organizatorjev: ta ima črne mize, ta blok modre.
- izida v živo v skupinah in mreži (`VZivoKontekst`, `izidVZivo`)
- pravil, kdo sme kaj. Vse tukaj je javno.

## 1. Mesto na strani

- Blok stoji **za seznamom dogodkov** in **pred `PokroviteljiTrak`**, na namizju in telefonu.
- Viden je samo v pogledu `DOGODKI`. **Danes je na namizju viden tudi v zavihku »Zanimivosti«, na telefonu pa ne.** To je napaka, popravi jo.
- Ko ni nobene tekme na mizi, bloka ni (kot zdaj).
- Zavihek je privzeto zaprt ob vsakem obisku. Stanja ne shranjuj.

## 2. Zavihek

- Naslov je `<h2>` z gumbom čez vso širino, `aria-expanded` in `aria-controls`. Vsebine ne izrisuj, dokler je zaprt.
- Povzetek je viden vedno: »12 tekem v igri, 2 poklicani«. Del, ki je 0, izpusti. Uporabi `sklonTekem` in `sklon(n, 'poklicana', 'poklicani', 'poklicane', 'poklicanih')`.
- Ob odprtju se stran pomakne tako, da je naslov na vrhu: `scrollIntoView({ block: 'start' })`. `scroll-padding-top` z `--visina-glave` že upošteva lepljivo glavo; preveri, da velja tudi za telefonsko.
- Odstrani `aria-live` s celega bloka. Vsako točko bi prebral bralnik zaslona. Edini živi del je `role="status"` ob iskanju.

## 3. Podatki

Današnji `GET /turnirji/{id}/v-zivo` ne zadošča. Manjkajo druga miza ekipnega srečanja, priimki in vse, kar ni tekma tega turnirja.

**`VZivo` dobi štiri polja** (samo dodana, obstoječa ostanejo):

| Polje | Vir | Zakaj |
|---|---|---|
| `Integer miza2` | `Tekma.getMiza2()` | Srečanje na dveh mizah. Brez tega je druga miza videti prosta. |
| `String priimek1`, `priimek2` | `Prijava.prikazaniPriimek()` | Na mizi je samo priimek. Pri dvojicah je oblika »Kokalj/Logar«, pri ekipi ime ekipe. |
| `Integer minutOdKlica` | razlika med zdaj in `poklicanaOb` | Računa strežnik: teče v UTC, brskalnik ure klica ne more zanesljivo prebrati. `null`, če klica ni. |

**Nov klic `GET /api/v1/turnirji/{id}/dvorana`**, javen kot `v-zivo`:

```java
/* Mize dvorane za gledalce (javno): brez imen in podatkov drugih turnirjev. */
public record Dvorana(Integer steviloMiz, List<Integer> izklopljeneMize, List<Integer> zasedeneDrugje) {}
```

- `steviloMiz` in `izklopljeneMize` beri z **glavnega** turnirja skupnih miz (`idGlavnegaZaMize()`), ne z odprtega.
- `zasedeneDrugje`: mize (`miza` in `miza2`) tekem v igri na **drugih** turnirjih istih miz (V78). Vrni samo številke.
- Obstoj turnirja preveri enako kot `vZivo` (404). Ne kliči `lastnistvo.preveriTurnirPoId`, ker gledalec ni prijavljen.
- Predpomnilnik in `Cache-Control` naj bosta kot pri `v-zivo` (`vrniKratko("dvorana:" + id, …)`).
- **Poti ne daj pod `/mize/**`**; `VarnostneNastavitve` jo tam zapre. Pot `/turnirji/{id}/dvorana` ujame splošno pravilo za javne `GET`. Dopolni `NapraveDostopTest`.

**Vmesnik:** `useDvorana(idTurnirja, odprt)` sprašuje samo, dokler je zavihek odprt, na `OSVEZEVANJE_V_ZIVO_MS`. `useVZivo` ostane, kakršen je. Če `dvorana` še ni naložena, vrne napako ali ima `steviloMiz === null`, pokaži samo mize, na katerih so tekme.

## 4. Stanja (čiste funkcije v `pomozno/zdajNaMizah.ts`)

**Tekma.** Prvo pravilo, ki velja, odloči.

| # | Pogoj | Vrsta | Ob številki mize | Barva |
|---|---|---|---|---|
| 1 | `!igraSe` in `minutOdKlica !== null && minutOdKlica < 5` | `POKLICANA` | na mizo! | zelena |
| 2 | `!igraSe` | `BREZ_IZIDA` | brez izida | modra |
| 3 | `dobljene1 !== null` | `EKIPNO` | ekipno 2 : 1 | modra |
| 4 | `tocke !== null` | `TOCKE` | nizi 2 : 1 | modra |
| 5 | sicer | `NIZI` | nizi 1 : 1 | modra |

Pravilo 2 je pomembno: tekma, ki se vodi **na papirnatem listku**, nikoli ne dobi `igraSe`. Brez meje bi bila vso tekmo zelena in bi igralca klicala na mizo, na kateri že igra. Meja je konstanta `MEJA_POKLICANE_MIN = 5`. V povzetku zavihka štej `BREZ_IZIDA` med tekme v igri.

**Prazna miza.** Po vrsti: `izklopljeneMize` → »ni v uporabi« (črtkan obris); `zasedeneDrugje` → »drug turnir« (polna siva); sicer »prosta« (tanek obris). Nobena ni gumb.

**Ekipno srečanje.** Zasede `miza` in `miza2`. Vsaka miza pokaže svojo tekmo iz `igre` (po `igre[].miza`). Če je na njej ni, pokaže imeni ekip brez točk. Obe mizi odpreta isto povečano mizo »Mizi 11 in 12«.

**Priimki.** `priimek1.replace('/', '/<wbr>')`: na mizi se dvojica prelomi samo za poševnico. Na povečani mizi je »Kokalj / Logar« s presledki. Osebno ime nad priimkom pokaži samo pri posameznikih: `ime1` brez končnega `priimek1`.

**Iskanje.** Uporabi `besedeIskanja` in `ustrezaBesedam` iz `pomozno/iskanje.ts`, ne nove funkcije. Išči po `ime1`, `ime2` in imenih v `igre`. Mize brez zadetka zbledijo na 0,2. Odgovor v `role="status"`:
- 1 do 3 zadetki: »Luka Vrhovnik – Jan Zupan: miza 1«
- več: »5 zadetkov«
- nič: »Tega igralca zdaj ni na nobeni mizi.«

Tipkanje zapre povečano mizo.

## 5. Dvorana

- Mize so po številkah, 1 do `steviloMiz`: 5 v vrsti, do 1100 px 4, do 767 px 3. **To ni prava razporeditev dvorane**, ker je aplikacija ne pozna.
- Vsa struktura je ena za vse širine; telefon preoblikuje CSS. `useTelefon` je potreben samo za izhodišče povečanja (razdelek 6).
- Gumb mize ima `aria-label` s celim stanjem: »Miza 1, Luka Vrhovnik proti Jan Zupan, nizi 2 proti 1, točke 6 proti 4«.
- **Nova točka se samo zamenja.** Brez utripanja, žogice in poskakovanja; to je izrecna odločitev lastnika.

## 6. Povečana miza

- Leži **znotraj** okvirja dvorane (`position: absolute; inset: 0`), ne čez zaslon. To ni modalno okno: brez zastora in `ModalnoOkno`. Skrita dvorana dobi `visibility: hidden`, zato ni v vrstnem redu tabulatorja.
- **Odpiranje:** `clip-path` od pravokotnika tapnjene mize do celega okvirja, 380 ms `cubic-bezier(.2,.8,.2,1)`. Zapiranje nazaj, 240 ms `ease-in`. Funkcija `izrez` je v prototipu. Lego izmeri **po** tem, ko okvir dobi `.dvorana--odprta`, ker se pri malo mizah poviša. Na telefonu je izhodišče cel gumb, drugje `.dvorana__miza`.
- Ob `prefers-reduced-motion: reduce` ni gibanja. Pravilo v `slog.css` ustavi samo CSS, zato to v JS preveri posebej.
- **Fokus:** ob odprtju na »Vse mize«, ob zaprtju nazaj na tapnjeno mizo (pri srečanju na tisto od dveh, ki je bila tapnjena).
- **Tipke** v povečani mizi: `Escape` zapre, `←` in `→` gresta na sosednjo tekmo po številki mize, v krogu. Premik zamenja celo vsebino, tudi naslov in povezavo, brez animacije.
- Če je vrh okvirja ob odprtju nad vidnim delom, ga pomakni v pogled. Sicer kdor tapne spodnjo mizo, ne vidi gumbov.
- Kategorija in del sta `<Link to={/dogodki/${idDogodka}}>`.
- **Tekma se konča med gledanjem:** povečana miza se zapre, v `role="status"` piše »Tekma je končana.«, fokus gre v iskalno polje.

| Vrsta | Velika številka | Listek na mreži |
|---|---|---|
| `TOCKE` | točke niza, spodaj »servira« z žogico | nizi in izidi končanih nizov; v prvem nizu »Igra se prvi niz.« |
| `NIZI` | dobljeni nizi | izidi končanih nizov; brez njih »Igra se prvi niz.« |
| `EKIPNO` | dobljene tekme | tekme, ki se zdaj igrajo; brez njih »Zdaj se ne igra nobena tekma srečanja.« |
| `POKLICANA` | brez, imeni na sredini | »Poklicana pred 3 min« ali »Poklicana pravkar«; »Izida v živo še ni.« |
| `BREZ_IZIDA` | brez, imeni na sredini | »Poklicana pred 18 min«; »Ni izida v živo.« |

Razred `velika-miza__priimek--dolg` dobijo dvojice in imena, daljša od 11 znakov.

## 7. Slogi

V `src/slog.css` **odstrani vsa stara pravila `.zdaj-na-mizah*`** (razdelek »Gledalec: tekme v živo«, njegov `@media` in poznejši `.zdaj-na-mizah__izid--ekipno`). Pravila `.tekma__nizi--v-zivo` in `.tekma__tocke-v-zivo` v istem razdelku **ostanejo**. Nato dodaj `zdaj-na-mizah.css` na konec. Novih barv ni.

## 8. Dopolnitev DESIGN.md

Za razdelek 5m dodaj, v točkah 4, 9 in 12 razdelka 5 pa sklic nanj:

> ### 5n. Izjema: Zdaj na mizah (december 2026)
>
> Odločitev lastnika (predaja `design_handoff_zdaj_na_mizah`). Velja samo za ta blok na strani turnirja:
>
> 1. **Risba mize**: modra ploskev, bela črta, mreža. Okvir dvorane ima polmer 12 px, mize in gumbi na povečani mizi 4 px, žogica servisa je krog.
> 2. **Gibanje**: samo povečanje (380 ms) in pomanjšanje (240 ms) mize ter zasuk puščice zavihka (200 ms). **Nova točka se nikoli ne animira.**
> 3. **Ikone**: lupa, puščica zavihka, puščici in križec na povečani mizi, vse z `aria-label` ali ob besedi.
> 4. **Sredinska poravnava** na mizi, ker igralca stojita vsak na svoji strani mreže.
> 5. **Povzetek ob naslovu je Karla 17 px**, ne mono verzalke.
>
> Zelena miza pomeni poklicano tekmo, modra tekmo v igri. Organizatorjeve mize na strani Mize ostanejo črne.

## 9. Pomoč

V `rezultati.ts` popravi stavek »Gledalci na strani turnirja vidijo blok **Zdaj na mizah** …«: blok je zdaj pod dogodki in ga gledalec odpre. Dodaj, da je tekma na papirnatem listku na dvorani vidna, a brez izida.

## 10. Preverjanje

1. **Testi `zdajNaMizah.ts`:** vseh pet pravil; meja 4 in 5 minut; `minutOdKlica === null`; povzetek za 1, 2, 3, 5 in 101; srečanje na dveh mizah; srečanje brez tekme na drugi mizi; priimek dvojice.
2. **Testi zaledja:** gost dobi `dvorana` brez prijave; neobstoječ turnir vrne 404; pri skupnih mizah je miza drugega turnirja v `zasedeneDrugje`, lastna pa ne; `miza2` je v obeh odgovorih.
3. **Test `TurnirStran`:** v »Zanimivostih« bloka ni, ne na namizju ne na telefonu.
4. **Razvojna pot** `/dev/zdaj-na-mizah?stanje=…` po zgledu `dev/GlavaTurnirjaPosnetki`, s ključi iz `STANJA`. Primerjaj s posnetki pri istih širinah. Višina posnetkov je cela stran.
5. **Ročno:** samo s tipkovnico skozi cel potek; `prefers-reduced-motion`; telefon, tap na mizo 20; tekma, ki se konča med gledanjem.
6. `npm run lint`, `npm test`, `npm run build` in testi zaledja.

**Posnetki niso merilo za** glavo strani, seznam dogodkov, navigacijo in vsebino. Imena in izidi so izmišljeni.

## Merila za sprejem

- Ob obisku strani je zavihek zaprt in stoji pod dogodki.
- Ob novi točki se na strani nič ne premakne in ne utripne.
- Povečana miza natanko prekrije okvir dvorane, na nobeni širini ne sega čez.
- Nobena miza ni »prosta«, če na njej igra drug turnir ali je izklopljena.
- Pri 390 px ni vodoravnega drsenja, vsi gumbi so visoki vsaj 44 px.
- Stari razredi in neuporabljeni uvozi so odstranjeni.

## Odprto vprašanje za lastnika (ne izvajaj sam)

Zaprt zavihek pod dogodki pomeni, da igralec, ki mora k mizi, klica na tej strani ne vidi. Predlagana je bila tanka zelena vrstica »Pojdite na mizo« nad dogodki, vidna samo, ko je kdo poklican. Lastnik o njej še ni odločil.
