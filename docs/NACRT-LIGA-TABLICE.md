# Načrt: vodenje lige s tablicami

> Nastalo 1. 1. 2027 po naročilu lastnika. Odločitve so iz izpraševanja istega dne (24 vprašanj).
> Stanje: **v gradnji** (L0 končan, lastnik izbral zapisnik A »List« in večer 1 »Urnik«). Pravila po izdelavi gredo v `docs/pravila/lige.md`
> (razdelek »Vodenje s tablicami«) in `docs/pravila/mize.md`.
> Predhodnik: `docs/NACRT-DIGITALNO-VODENJE.md` (turnir, V81–V87).

## 1. Dva načina

| | **Zapisnik** (način 1) | **Sodnik** (način 2) |
|---|---|---|
| Za koga | rekreativne lige, npr. Savinja: v dvorani hkrati teče več srečanj | uradnejše lige: na vsaki mizi sodi sodnik |
| Tablic na srečanje | 1, med mizama | 2, na vsaki mizi ena |
| Kdo vpisuje | igralci sami, v zapisnik kot na papirju | sodnik, kot zdaj na turnirju |
| Postava | vsaka ekipa svojo, skrito do konca vpisa obeh | organizator na strani srečanja |
| Menjave | ekipi sami na tablici | organizator |
| Kdaj izid velja | ko zapisnik potrdita obe ekipi | takoj po vsaki tekmi |

Skupno obema: **ligaški večer**, na katerem so tablice, srečanja in njihov vrstni red.

## 2. Odločitve lastnika (1. 1. 2027)

| Vprašanje | Odločitev |
|---|---|
| Na kaj je vezana tablica | Na **par miz** (par 1 = mizi 1 in 2, par 2 = mizi 3 in 4 …). |
| Koliko časa velja povezava | **Samo tisti večer.** |
| Kdaj velja izid (način 1) | **Ob potrditvi zapisnika.** Gledalci vidijo vpise prej, lestvica in rating se spremenita ob potrditvi. |
| Kdo potrdi zapisnik | **Obe ekipi s tapom** na celotnem zapisniku. |
| Postava (način 1) | **Vsaka ekipa zase, skrito**; pokažeta se, ko sta vpisani obe. |
| Igralec ni v kadru | Ekipa **pokliče organizatorja**, ta ga doda v kader; na tablici se pokaže takoj. |
| Kaj se vpisuje | **Točke vsakega niza**; če jih ekipi ne vesta več, tudi samo izid v nizih (3:1). |
| Menjave (način 1) | **Ekipi sami**, do potrditve zapisnika. |
| Kaj vsebuje postava | **Vsi posamični igralci in posebej oba igralca za dvojice**, iz celega kadra; niso nujno isti. |
| Menjava v dvojicah | Zamenja se lahko **kateri koli igralec para** (ali oba). |
| Videz | Zapisnik **A »List«**, stran večera **1 »Urnik«**. |
| Razpored po tablicah | **Turnirko predlaga** po urah, organizator popravi. |
| Prestavljena srečanja | V večer jih **doda organizator**, iz katerega koli kola ali lige; dan igranja se zabeleži sam. |
| Več lig isti večer | **Skupen večer**, tablice niso vezane na ligo. |
| Po koncu srečanja | Tablica nekaj minut kaže izid, nato **sama pokaže naslednje srečanje**. |
| Naslednja tekma (način 2) | **Prva po vrsti, katere igralci so prosti.** |
| Postava in menjave (način 2) | **Organizator na računalniku.** |
| Kdaj velja izid (način 2) | **Takoj po tekmi**, popravek vpiše organizator. |
| Kje se izbere način | **Na ligi, izjema pri srečanju** v večeru. |
| Igralca ali ekipe ni | **Vse vpiše organizator** (predaja, brez boja, odsotna ekipa). |
| Gledalci | **Vsi vidijo v živo**; postava je vidna, ko sta jo vpisali obe ekipi. |
| Brez interneta | **Za začetek in postavo je internet potreben**, vpis potem teče brez njega. |
| S čim dela organizator | Predvsem **prenosnik ali svoja tablica**, včasih telefon. |
| Strani | **Domači so vedno A/B/C**, gostje X/Y/Z. |
| Dostop | **Takoj vsi organizatorji.** |
| Vrstni red izdelave | **Oba načina hkrati** (ena objava). |

## 3. Potek večera

### 3.1 Organizator pred začetkom

1. Na strani lige klikne **Vodenje s tablicami**. Turnirko odpre večer za današnji dan ali ga ustvari
   in vanj da srečanja vseh njegovih lig s terminom na ta dan.
2. Vpiše, koliko parov miz ima. Turnirko razdeli srečanja: prva ura v prvo vrsto, druga ura v drugo.
   Ista ekipa nikoli nima dveh srečanj hkrati.
3. Po potrebi prestavi srečanje, doda prestavljeno (iskanje po ekipi) ali pri posameznem srečanju
   zamenja način.
4. Vsako tablico poveže s kodo QR svojega para miz, isti zaslon `/naprava` kot na turnirju.

### 3.2 Zapisnik (način 1)

1. Tablica pokaže srečanje. **Domači** izberejo vse posamične igralce in posebej oba za dvojice (kdor
   igra samo dvojice, je v postavi samo tam), tapnejo »Zakrij«, nato **gostje**.
   Ko sta vpisani obe: »Pokaži postavi in začni«. Popravek pred razkritjem se začne s praznim vnosom,
   da nihče ne vidi prejšnjega.
2. Odpre se zapisnik, postavljen kot ležeči papirnati list: vrstica na tekmo, igralca, pet polj za nize,
   rezultat, stanje dvoboja. Dve tekmi sta lahko odprti hkrati, vrstni red vpisa je prost.
3. Tap na niz odpre tipkovnico (ista kot na Listku). Nemogoč niz (11:10) tablica zavrne, zmagovalca in
   stanje izračuna sama. »Vpiši samo izid« je v meniju vrstice.
4. Tap na ime pri tekmi = **menjava** za to tekmo (kader svoje ekipe). Pri dvojicah ekipa najprej
   izbere, kdo od para gre ven, nato, kdo igra namesto njega; zamenja lahko tudi oba.
5. **Pokliči organizatorja**: nov igralec, predaja ali brez boja, drugo. Ostale tekme se medtem
   vpisujejo naprej.
6. Ko so vse tekme vpisane ali odločene, se odpre pregled z gumboma **Domači potrjujemo** in
   **Gostje potrjujemo**. Vsaka sprememba po prvi potrditvi obe potrditvi izbriše.
7. Izid velja, tablica nekaj minut kaže izid, nato naslednje srečanje. Gumb »Naprej« čakanje preskoči.

### 3.3 Sodnik (način 2)

1. Dokler organizator ne vpiše postave, tablici kažeta »Čakam na postavo«. Izbire postave na tablici
   v tem načinu ni.
2. Vsaka tablica ponudi prvo tekmo po vrsti, katere igralci ne igrajo na drugi mizi. Če take ni:
   »Počakaj, Novak še igra na mizi 2«.
3. Sodnik sodi kot na turnirju: Listek ali štetje točk, servis, time-out, kartoni, odmor, klic
   organizatorja. Izid velja takoj.
4. Srečanje se konča samo, ko je odločeno ali odigrano. Potrditve ekip ni.

### 3.4 Organizator med večerom

Stran večera kaže za vsak par miz: srečanje, stanje (postava 1 od 2, 2 : 1, čaka na potrditev), stanje
in baterijo tablice. Klic ekipe pride z rdečim okencem in piskom. Dejanja:

- **Dodaj v kader** iz klica, z iskanjem igralca;
- **Predaja / brez boja** za posamezno tekmo (na tablici se vrstica izpolni in zaklene);
- **Ekipe ni**: celo srečanje brez boja (nova funkcija, glej 4.5);
- **Potrdi namesto ekip**, kadar ekipi odideta brez potrditve;
- **Prevzemi zapisnik**, kadar tablica odpove: vpisano se prenese na stran srečanja in organizator
  nadaljuje tam. Lahko pa poveže drugo tablico in ekipi nadaljujeta, kjer sta ostali.

## 4. Zasnova

### 4.1 Kaj že obstaja in kaj je novo

| Obstaja, uporabimo | Novo |
|---|---|
| povezava s kodo, žeton, baterija, zaklep tablice (`NapraveStoritev`) | ligaški večer in razpored po parih miz |
| Listek, štetje točk, časovniki, tipkovnica (`NapravaStran`, `NapravaListek`) | zaslon zapisnika in skrita postava |
| potek tekme srečanja (`potek_tekme_srecanja`, V82) | osnutek zapisnika |
| postava, menjave, izidi, prag zmag (`SrecanjeStoritev`) | izid celega srečanja brez boja |
| zapis celega zapisnika v eni transakciji (`ZapisZapisnikaStoritev`) | isto s tablice, po vrstnem redu konca tekem |
| zasloni gledalca »Zdaj na mizah« | blok »Zdaj se igra« na strani lige |

`NapraveStoritev` ima že 1145 vrstic in je vezana na turnir. Ligaški del gre v svojo storitev
(`NapraveLigeStoritev`), skupno ostane samo preverjanje žetona in zapis stika.

### 4.2 Shema (ena migracija, naslednja prosta je V91)

- `ligaski_vecer`: datum, ime dvorane (neobvezno), število parov miz, lastnik in klub lastnika,
  odprt ali zaključen.
- `srecanje_vecera`: večer, srečanje, par miz, vrstni red, način, začetek, konec. Srečanje je lahko
  hkrati samo v enem odprtem večeru.
- `zapisnik_srecanja` (osnutek načina 1): skriti postavi, stanje (JSON) z različico, odločitve
  organizatorja, potrditvi, naprava. Izbris srečanja izbriše osnutek.
- `liga.nacin_tablic` (`ZAPISNIK` ali `SODNIK`, privzeto `ZAPISNIK`): ureja se v vsakem stanju lige,
  ker ni pravilo tekmovanja.
- `naprava_mize`: `id_turnir` postane neobvezen, doda se `id_vecer`; natanko eden mora biti vpisan.

### 4.3 Osnutek zapisnika

- Kot pri poteku tekme: tablica drži **celotno stanje** in ga ob vsakem dotiku najprej shrani pri sebi,
  nato pošlje z naraščajočo različico.
- **Par dvojic je del vpisa postave**: `PostavaVnos` dobi neobvezna `parDomaci` in `parGost` (po dva
  igralca iz kadra). Ko sta podana, se oznaka `vDvojici` postavi samo igralcem, ki so tudi v posamičnih,
  tekma dvojic pa dobi podani par. Brez njiju velja dosedanji vpis z oznakama. Isto izbiro dobi
  organizator na strani srečanja, ker v načinu 2 postavo vpisuje on.
- **Postava se ob razkritju zapiše uradno** (`nastaviPostavoNaprave`): srečanje je v teku, tekme
  obstajajo, gledalci vidijo postavo. **Menjave in izidi ostanejo v osnutku do potrditve.**
- **Odločitve organizatorja so v svojem stolpcu**, da si tablica in organizator ne prepisujeta vpisa
  (isti vzorec kot »ni prišel«, V84).
- **Skrita postava ne gre v noben odgovor strežnika** pred razkritjem, tudi na tablico ne: ta dobi samo
  »domači so vpisali«. To varuje test.
- Dokler osnutek teče, stran srečanja neposrednega vnosa ne dovoli. Organizatorja usmeri na večer.

### 4.4 Potrditev in rating

- Ob potrditvi se v **eni transakciji** zapišejo menjave in izidi. Če se karkoli zavrne, ne velja nič in
  tablica pove razlog. Ponovljeno pošiljanje je varno.
- Izidi se zapišejo **po času konca tekme**, ne po zaporedni številki. Na dveh mizah se lahko 7. tekma
  konča pred 6.; pri ligi s pragom zmag bi zapis po številkah odigrano tekmo zavrnil.
- **Preračun ratinga ne sme teči med potrditvijo.** Kadar ima kdo od igralcev že poznejšo obračunano
  tekmo, Turnirko preračuna rating za nazaj v isti transakciji, kar na produkciji traja minute, tablica pa
  bi medtem čakala. Zapis gre zato po poti brez preračuna (`vnesiRezultatPaketno`), preračun se sproži po
  potrditvi v ozadju. Enako pri načinu 2 ob koncu srečanja.

### 4.5 Kar je treba v obstoječi kodi dopolniti

1. **Zaseden igralec na drugi mizi.** `naslednjaIgra` zdaj drugi mizi ponudi kar naslednjo tekmo, tudi če
   njen igralec še igra na prvi (po dvojicah na mizi 1 bi miza 2 dobila A-X z istima igralcema).
   Popravek v vmesniku in na strežniku, velja tudi za ekipna srečanja na turnirju.
2. **Srečanje brez boja.** Uvožene lige ga poznajo (`srecanje.brez_boja`), organizator lige iz Turnirka
   pa ga ne more vpisati, ker vsaka tekma zahteva postavo obeh ekip. Nova pot vpiše 5 : 0 (oziroma prag
   zmag) in odbitek lige; razveljavitev zapisnika jo mora znati vrniti.
3. **Menjava med igro (način 2).** `zamenjajIgralce` mora zavrniti tekmo, ki je na tablici že začeta.
4. **Dan igranja.** Srečanje, odigrano po svojem terminu, bi rating štel na stari datum. Ob začetku na
   tablici se zato prestavi na dan večera: v kolo, ki ga ima liga ta dan, sicer organizator kolo izbere ob
   dodajanju. Gre po obstoječem pravilu prestavitev (V47), da se datum izvirnega kola ne premakne.
5. **Odprtje ekipnih zaslonov naprave.** Zdaj so vezani na tekmo turnirja (`idTekme`), ligaško srečanje
   je nima. Ključ postane srečanje.

### 4.6 Pravica tablice

Tablica brez prijave sme pisati samo, ko velja vse: žeton velja, večer je odprt, srečanje je **zdaj na
vrsti na njenem paru miz**, liga ni uvožena. Veljajo obstoječe omejitve po naslovu IP. Žeton velja do
poldneva naslednjega dne: nova srečanja se po koncu večera ne začnejo več, neposlan zapisnik pa lahko še
odide. Izjemo od »gost sme samo GET« je treba dopisati v `PRODUCT.md`.

### 4.7 Poti

| Pot | Kdo | Kaj |
|---|---|---|
| `GET/POST /api/v1/veceri`, `GET/PUT /api/v1/veceri/{id}` | organizator | večer, število parov, zaključek |
| `POST /api/v1/veceri/{id}/{srecanja,predlog,zakljuci}`, `GET …/kandidati` | organizator | dodajanje srečanj, samodejni razpored, zaključek |
| `GET/PUT/DELETE /api/v1/veceri/{id}/srecanja/{s}` | organizator | par miz, vrstni red, način, odstranitev |
| `POST/DELETE /api/v1/veceri/{id}/mize/{miza}/naprava` | organizator | koda povezave, odklop |
| `POST /api/v1/veceri/{id}/srecanja/{s}/dejanje` | organizator | predaja, brez boja, preklic, potrditev, prevzem, opravljen klic |
| `PUT /api/v1/lige/{id}/nacin-tablic` | organizator | privzeti način lige |
| `POST /api/v1/srecanja/{id}/brez-boja` | organizator | odsotna ekipa |
| `POST /api/v1/naprava/{stanje,potek,konec}` | tablica | obstoječe, razširjene na ligo |
| `POST /api/v1/naprava/postava-ekipe`, `/zapisnik`, `/zapisnik/{zacni,potrdi}`, `/klic` | tablica | način 1 |
| `GET /api/v1/lige/{id}/v-zivo` | javno | srečanja v teku, kratko predpomnjeno kot pri turnirju |

## 5. Koraki izdelave

Oba načina gresta v produkcijo skupaj, gradita pa se po korakih, ki so vsak zase preverljivi.

- [x] **L0 Videz.** Izbrano: zapisnik A »List«, večer 1 »Urnik« (1. 1. 2027). Dva do trije predlogi zaslona zapisnika (ležeča tablica, pokončna, telefon) in strani
      večera (prenosnik, tablica, telefon). Izbere lastnik. Merilo: pet vrstic Savinje brez drsenja na
      ležeči tablici 10", deset vrstic SNTL še berljivih.
- [x] **L1 Večer.** Migracija, večer, predlog razporeda, stran večera, povezava tablic, način na ligi.
- [x] **L2 Zapisnik.** Skrita postava, zapisnik, menjave, delo brez povezave, potrditev, zapis.
- [x] **L3 Sodnik.** Ligaško srečanje na dveh tablicah, zaseden igralec (tudi za turnir), menjava.
- [x] **L4 Dejanja organizatorja.** Klici, kader, predaja, srečanje brez boja, potrditev namesto ekip,
      prevzem, zamenjava tablice.
- [x] **L5 Gledalci.** »Zdaj se igra« na strani lige, zapisnik srečanja v živo z oznako »še ni potrjeno«.
- [x] **L6 Zaključek.** Varnostni pregled poti tablice, pravila, članek pomoči, `PRODUCT.md`.
- [ ] **L7 Preizkus.** Generalka na testnem okolju z vsaj dvema tablicama in izklopom interneta sredi
      srečanja, nato produkcija. Prvi pravi večer v ligi Savinja, s papirnatimi zapisniki v rezervi.

## 6. Kaj mora biti preverjeno

- Domenski testi: predlog razporeda (ura, ista ekipa, več lig), potrditev (vrstni red konca, prag zmag,
  neodločeno, ponovitev, zavrnitev brez delnega zapisa), izid pod pragom in brez njega, srečanje brez boja
  z odbitkom in razveljavitvijo, zaseden igralec, dan igranja in rating.
- Varnost: skrita postava ni v nobenem odgovoru; tablica ne piše v srečanje drugega para, drugega večera,
  zaključenega večera ali uvožene lige; organizator ne more dodati srečanja tuje lige.
- Leno nalaganje: novi DTO-ji v `LenoNalaganjeTest`.
- V brskalniku: cel večer z dvema parom miz in dvema ligama, izpad povezave med vpisom in med potrditvijo,
  osvežitev strani, zamenjava tablice, klic in odgovor, gledalec na telefonu.

## 7. Privzetki, ki jih lastnik ni izrecno potrdil

1. V načinu 1 **ni kartonov in time-outov** (kot na papirnatem zapisniku).
2. Zaslon izida po potrditvi ostane **5 minut**.
3. Dan prestavljenega srečanja se zapiše **ob začetku na tablici**, ne že ob dodajanju v večer. Če
   srečanje odpade, se razpored lige ne spremeni.
4. Pri ligi s pragom zmag se tekma, ki ob odločitvi še teče na drugi mizi, **prekine in ne šteje**.
5. Ekipa z enim igralcem premalo pokliče organizatorja. Ta izbere igralca iz kadra in njegove tekme
   vpiše brez boja, kot zdaj.
6. Zapisnik deluje tudi na telefonu, narejen pa je za tablico. Tisk papirnatega zapisnika ostane.

## 8. Zunaj tega načrta

Podpis s prstom, samostojen začetek srečanja brez organizatorja, vpis novega igralca na tablici, delo
celega večera brez interneta, žreb strani A/X, zaslon TV za ligo, izobraževalni video.

## 9. Dnevnik

- 1. 1. 2027: pregled kode, izpraševanje lastnika, načrt.
- 1. 1. 2027: L0, predlogi zaslonov kot delujoč prototip v `Desktop\Turnirko\liga-tablice-predlogi`
  (`predlogi.html` in posnetki): zapisnik A »List«, B »Dve mizi«, C »Tekma za tekmo«; večer 1 »Urnik«,
  2 »Dvorana«; postava, potrditev in izid so skupni. Priporočeno A + 1.
- 1. 1. 2027: **lastnik izbral A in 1** z dopolnitvama: v postavi se dvojice vpišejo posebej (niso nujno
  isti igralci kot v posamičnih), pri menjavi dvojic se zamenja kateri koli igralec para. Prototip
  popravljen, gradnja začeta.
- 2. 1. 2027: zgrajeni koraki L1–L6 (V91), ni commitano. V brskalniku na začasni bazi preizkušeno: cel
  zapisnik na ležeči in pokončni tablici ter telefonu, izpad povezave med vpisom, menjava v dvojicah in
  posamično, klic, predaja, prevzem, zamenjava tablice, naslednje srečanje, zaključek večera, način s
  sodnikoma do uradnega izida, gledalec na telefonu in namizju. Na pravi tablici še ni preizkušeno (L7).
