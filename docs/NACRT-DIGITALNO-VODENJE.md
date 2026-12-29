# Načrt: digitalno vodenje turnirja (naprave na mizah)

> Nastalo 29. 11. 2026 po turnirju v Celju, kjer je slikanje listkov delovalo dobro.
> Lastnik želi organizatorju ponuditi tretji način vodenja: brez tiska, sodniki
> vpisujejo na tablicah (ali svojih telefonih) ob mizi. Odločitve so iz izpraševanja
> lastnika istega dne. Pravila po izdelavi gredo v `docs/pravila/mize.md`
> (razdelek »Naprave na mizah«).

## 1. Trije načini vodenja

Organizator na strani Mize izbere, kako vodi tekme:

1. **Listki, vnos na pultu**: tiska listke, izide vpisuje sam (ali jih slika na pultu).
2. **Listki, sodniki slikajo**: obstoječe stikalo »Sodniki slikajo listke« (S2).
3. **Naprave na mizah** (novo): brez tiska. Vsaka miza ima tablico ali telefon
   sodnika, tekma pride nanjo ob klicu, sodnik vpisuje med igro, ob koncu izid velja
   takoj in miza se sprosti.

## 2. Odločitve lastnika (29. 11. 2026)

| Vprašanje | Odločitev |
|---|---|
| Na kaj je naprava vezana | **Na mizo.** Kdorkoli sodi na mizi (tudi poraženec), uporablja njeno napravo. |
| Kako se poveže | **QR na vsak turnir** s strani Mize; velja do konca turnirskega dne; organizator jo odklopi ali zamenja. |
| Kaj sodnik vpisuje | **Sodnik izbere sam**: privzeto izid niza (11:7), stikalo za štetje točk v živo. |
| Servis | Pri štetju točk naprava kaže servis; prvega serviserja izbere sodnik (žreb za mizo). |
| Konec tekme | **Velja takoj** (kot »velja takoj« pri S2); napako popravi organizator s popravkom rezultata. |
| Miza brez naprave | **Dobi listek** ob klicu (mešano po mizah). |
| Gledalci | **Nizi v živo**: blok »Zdaj na mizah« na vrhu turnirja + izid v živo pri tekmi v skupini/mreži. |
| Pult (tloris Mize) | Izid nizov na mizi, opozorilo ob kartonu, stanje naprave, tekoči časovnik. |
| Ekipna srečanja | **Najprej posamično in dvojice**; ekipna pozneje. |
| Kartoni | **Dva gumba + ITTF**: rumeni = opomin (enkrat), rdeči 1. = +1 točka nasprotniku, 2. = +2, 3. = poziv organizatorju. Barva kartona je v gumbu (izjema od DESIGN.md, potrjena). |
| Časovniki | Time-out 1 min (enkrat na igralca/par), odmor med nizoma 1 min, ogrevanje 2 min; ob izteku **zvok + vibriranje**. |
| Predaja / ni prišel | **Predaja velja takoj**; »igralec ni prišel« gre organizatorju, brez boja potrdi on. |
| Internet | V dvoranah pogosto ni Wi-Fi, **mobilni signal skoraj vedno je** → organizator prinese mobilni usmerjevalnik. **Najprej spletna različica**; lokalni strežnik na prenosniku je ločen poznejši projekt. |
| Začetek igre | **Ogrevanje = začetek** (sicer prvi vpis). |
| Strani igralcev | **Vedno enako**: igralec 1 levo, 2 desno (kot na listku). |
| Videz | Trije predlogi (`/dev/naprava-predlogi`), lastnik je izbral **C · Koraki** v vseh štirih delih: zaslon med igro, vpis niza čez cel zaslon, časovnik čez cel zaslon, štetje točk z dvema števcema. |
| Rok | Ni roka. |

### Drugi krog (7. 12. 2026): »speljeva do konca«

| Vprašanje | Odločitev |
|---|---|
| Zaklep tablice | Zelo pomembno: sodniku mora biti oteženo, da bi po pomoti zaprl aplikacijo ali šel med tekmo drugam. |
| Tablice | **Android.** |
| Kako močan zaklep | **Aplikacija + sistem**: nameščena aplikacija »Turnirko sodnik« čez cel zaslon, Nazaj/poteg/povečava ne zapustijo tekme, organizator tablico pripne s PIN-om (Turnirko ga vodi z navodili). |
| Obseg tega kroga | **Ekipna srečanja na napravi** (+ zaklep, varnostni pregled, opozorilo na pultu, ko tablica zapusti Turnirko). Telefonska stran Mize, listki ob vlečenju in lokalni strežnik ostanejo za pozneje. |

## 3. Zasnova

### 3.1 Naprava mize (`naprava_mize`, V81)

- Organizator na strani Mize za mizo N zahteva **kodo povezave** (8 znakov, 15 min,
  enkratna). Vmesnik jo pokaže kot QR z naslovom `/n/<koda>` in kot besedilo za ročni
  vpis.
- Naprava kodo zamenja za **žeton naprave** (32 naključnih bajtov; v bazi samo
  SHA-256). Žeton živi v `localStorage` naprave. Velja do konca zadnjega dne turnirja
  (`datum_konca`, sicer `datum_zacetka`) ali do odklopa.
- **Ena naprava na mizo**: nova povezava iste mize prejšnjo odklopi (dve napravi, ki
  pišeta isto tekmo, bi si prepisovali stanje).
- Naprava je vezana na turnir, s strani katerega je bila povezana, in mizo. Skupina
  skupnih miz (V78) se izračuna ob vsaki zahtevi, zato povezava/razdružitev turnirjev
  ne pokvari naprave.

### 3.2 Potek tekme (`potek_tekme`, V81)

- Naprava drži **celotno stanje tekme** (nizi, točke trenutnega niza, servis,
  time-outi, kartoni, časovnik, ni prišel) in ga ob vsaki spremembi pošlje **v celoti
  z zaporedno različico**. Strežnik shrani samo novejšo različico (starejše in
  ponovljene zavrže). Tako vrstni red pošiljanja ni pomemben, ponovitev je varna in
  brez povezave se po vrnitvi pošlje samo zadnje stanje.
- Vsak dotik je najprej zapisan v `localStorage` (sinhrono: preživi izpad baterije
  takoj po dotiku), nato poslan. Neposlano je vidno v glavi naprave.
- Strežnik stanje preveri (obseg, oblika) in ga zapiše znova (v bazo ne gre poljuben
  JSON). Časovnik prevede v čas strežnika z zamikom ure naprave ob prejemu.
- Druga naprava (zamenjava ob izpadu) dobi stanje s strežnika in nadaljuje z višjo
  različico.

### 3.3 Konec tekme

- `konec` pošlje končni izid (odigrano z nizi ali predaja). Strežnik ga vpiše po poti
  sodnika (`TekmaStoritev.vnesiRezultatSodnika`: iste preverbe in posledice kot ročni
  vnos), miza se sprosti (`Tekma.setStatus`), pult dobi »miza prosta« in predlog.
- Ponovljen `konec` (izgubljen odgovor) z istim izidom vrne uspeh.
- »Ni prišel« je polje stanja; pult ga pokaže, organizator vpiše brez boja.

### 3.4 Pravica naprave (izjema od »gost sme samo GET«)

Naprava sme pisati samo, ko velja vse:

- žeton velja (ni potekel, ni odklopljen);
- turnir (glavni skupnih miz) ima vklopljene naprave na mizah in ni uvožen;
- tekma je **zdaj v igri na mizi naprave** v skupini skupnih miz, posamična ali
  dvojice (ne ekipna);
- omejitve hitrosti po naslovu IP (koda povezave, napačni žetoni).

### 3.5 Poti

| Pot | Kdo | Kaj |
|---|---|---|
| `POST /api/v1/turnirji/{id}/mize/{miza}/naprava` | organizator | nova koda povezave |
| `DELETE /api/v1/turnirji/{id}/mize/{miza}/naprava` | organizator | odklop |
| `POST /api/v1/naprava/povezi` | naprava | koda → žeton |
| `POST /api/v1/naprava/stanje` | naprava | miza, tekma na njej, potek s strežnika |
| `POST /api/v1/naprava/potek` | naprava | novo stanje tekme (različica) |
| `POST /api/v1/naprava/konec` | naprava | končni izid |
| `GET /api/v1/turnirji/{id}/v-zivo` | javno | tekme v igri z nizi in točkami |

Stran Mize (`GET …/mize`) dobi pri vsaki mizi stanje naprave in pri tekmi v igri potek.

## 4. Faze

- [x] **D1 zaledje**: V81, NapraveStoritev, kontroler, varnost, Mize DTO, javni `v-zivo`, testi.
- [x] **D2 stran naprave** (`/n/:koda`, `/naprava`): predlog C, `localStorage` + pošiljanje, Wake Lock, pisk.
- [x] **D3 pult**: izbira načina vodenja, povezava naprav (QR), stanje naprave, izid in časovnik na tlorisu, opozorila (kartoni, ni prišel), listek ob klicu na mizo brez naprave.
- [x] **D4 gledalec**: »Zdaj na mizah« in izid v živo pri tekmi.
- [x] **D5** pravila, pomoč, varnostni pregled poti naprave (V81 in V82).
- [x] **D6 zaklep tablice** (V82): manifest aplikacije sodnika, past za Nazaj, brez osvežitve in povečave, poročanje prikaza in odhoda z zaslona, »Priprava tablice«, opozorila na tlorisu.
- [x] **D7 ekipna srečanja na napravi** (V82): postava, tekme srečanja po vrsti, dve mizi, kartoni srečanja, pult in gledalci.
- [x] **D8 preizkus sojenja** (27. 12. 2026, brez migracije): izmišljena tekma na tablici pred prvo tekmo mize; pravila v `docs/pravila/mize.md`.
- [ ] Preverba na pravih tablicah (Android, pripenjanje, mobilni usmerjevalnik) na testu.
- [ ] Pozneje: telefonska stran Mize s potekom; listek ob vlečenju in »Pokliči vse« za mize brez naprave; lokalni strežnik v dvorani brez interneta.

## 5. Dnevnik

- 29. 11. 2026: izpraševanje lastnika, trije predlogi (`vmesnik/src/dev/NapravaPredlogi.tsx`), izbran C.
- 29. 11. 2026 zvečer: D1–D4 zgrajeni lokalno (V81, NapraveStoritev + 13 testov, NapravaStran, OknoNaprav, PotekNaMizi, ZdajNaMizah, VZivoKontekst; logika naprave 10 testov vitest). Preverjeno na lokalnem zaledju (pg18, baza turnirko_naprave): povezava s kodo, klic na mizo, cela tekma z vpisom nizov, rdečim kartonom in potrditvijo, štetje točk s servisom, tekma brez povezave + osvežitev strani + samodejno pošiljanje ob vrnitvi strežnika, tloris organizatorja, okno naprav s QR, gledalec (Zdaj na mizah, mreža). Razvojna stran predlogov odstranjena (posnetki v `Desktop\Turnirko\naprava-predlogi`). Ni commitano.
- 30. 11. 2026: vsi testi zaledja (1616 + 3 nove varnostne poti, NapraveDostopTest) in vmesnika (423) zeleni, gradnja vmesnika uspe. Commit na vejo `test` in objava na testno okolje (naslednji korak: preizkus s pravimi tablicami in mobilnim usmerjevalnikom).
- 7. 12. 2026: drugi krog po odločitvah lastnika (Android, aplikacija + pripenjanje, ekipna srečanja). V82 (`naprava_mize.prikaz`, `skrita_ob`, `potek_tekme_srecanja`), `NapraveStoritev` za ekipno srečanje (postava, potek in konec tekme srečanja, dve mizi), `pomozno/zaklepNaprave.ts`, `/manifest-naprava.json`, zasloni `SrecanjeZaslon`, `PostavaZaslon`, `PripravaTablice`, `EkipnoNaMizi` na tlorisu, ekipno v »Zdaj na mizah« in mreži. Testi: `NapraveEkipnoTest` (4), `NapraveDostopTest` (postava, prikaz), vitest (3 nove). Preverjeno lokalno (baza `turnirko_naprave2`): postava z dvojicami, štiri tekme srečanja do 3 : 1, opomin iz 2. tekme pred 4., pult v živo, »Turnirko ni na zaslonu«, past za Nazaj, sprostitev mize, posamična tekma po predelavi. Zaledje 1620 testov, vmesnik 426. Commit na vejo `test` in objava na testno okolje.
