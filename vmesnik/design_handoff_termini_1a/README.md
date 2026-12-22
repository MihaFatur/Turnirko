# Predaja: prenova okna »Termini kol« (različica 1a)

Izbrana je različica **1a · eno okno**. Zamenja oba zavihka okna (»Datumi kol« in »Srečanja po kolih«) z enim seznamom kol.
Pripravljeno ob pregledu veje `test`, commit `13dd126` (22. 12. 2026). Če se je koda od takrat spremenila, velja koda.

## 0. Kako brati to mapo

| Datoteka | Kaj je |
|---|---|
| `README.md` | Specifikacija. **Ob neskladju s prototipom velja README** (razdelek 4 našteje znana neskladja). |
| `TerminiOkno1a.dc.html` | Delujoč prototip: videz, besedila, obnašanje. Odpri v brskalniku (potrebuje internet za React in pisave). Primer z dvema urama kola: v `data-props` privzeto vrednost `primer` zamenjaj z `vec`; telefon: `telefon` na `true`. |
| `support.js` | Samo pogon prototipa. **Ne kopiraj v aplikacijo.** |
| `posnetki/` | 01–08 namizje, 09–11 telefon (390 px). Polja za datum in uro so v angleški obliki samo zaradi brskalnika, s katerim so posneti. |

Prototip je referenca, ne koda za kopiranje: slogi v vrsticah in `{{ }}` ne gredo v aplikacijo.

Pred delom preberi: `CLAUDE.md`, `docs/pravila/lige.md` (termini, ure kola, prestavitev), `docs/pravila/vmesnik.md`, `docs/pravila/pomoc.md`, `vmesnik/turnirko-profil-redesign/project/DESIGN.md`.

## 1. Obseg

Spremeni se:
- `vmesnik/src/komponente/TerminiOkno.tsx`: stanje, shranjevanje, sestava okna
- `vmesnik/src/komponente/SrecanjaPoKolih.tsx`: nadomestijo ga nove komponente; ko ni več uporabljen, ga odstrani
- `vmesnik/src/pomozno/srecanjaPoKolih.ts`, `terminiKola.ts` in njuni testi
- `vmesnik/src/slog.css`: samo razdelka »Termini kol«
- `vmesnik/src/pomoc/vsebina/liga.ts`: članka `termini-kol` in `prestavitve`
- `vmesnik/src/dev/PosnetkiOkna.tsx`: primer za `/dev/posnetki?okno=termini`
- zaledje: shranjevanje dodanih kol (razdelek 5)
- `docs/pravila/lige.md`: opis okna in dodanih kol

Ne spreminjaj: žreba, lestvice, ratinga, končnice, obrazca nove lige (`TerminiPolja` uporablja razrede `.termini__obrazec*` in `.termini__predogled*`; pred brisanjem vsakega razreda preveri rabo z iskanjem).

Predlog delitve: `TerminiOkno` (stanje, noga), `KoloTerminov` (eno kolo), `UrejevalnikSrecanja`, `UrejevalnikKola` (tudi novo kolo), `DatumiVsehKol`, `SeznamSprememb`. Čista logika gre v `pomozno/` in dobi teste.

## 2. Zgradba in obnašanje

Lupina: `ModalnoOkno` s `siroko` (720 px), naslov »Termini kol«, podnaslov »{liga} · {sezona}«.

### 2.1 Razpored (privzeti pogled) — posnetka 01, 09
1. Uvod: »Ob srečanju klikni **Prestavi**, če se ne bo igralo na dan svojega kola. Datum celega kola spremeniš z **Datum kola**. Nič ni shranjeno, dokler ne klikneš **Shrani**.« Na telefonu samo prvi stavek. Ob uvodu ostane gumb pomoči `Namig` (danes je ob zavihkih).
2. Orodna vrstica: nativni `<select>` »Pokaži ekipo« (»Vse ekipe« + ekipe po `ekipeVnosov`), preklop »Samo prestavljena (n)« z `aria-pressed`, desno »Datumi vseh kol …«.
3. Ob izbrani ekipi mono povzetek: »{ekipa} · {n} srečanj · prestavljenih {m}«.
4. Zložena vrstica odigranih kol z gumbom Pokaži/Skrij.
5. Seznam kol po številki, na koncu »Termin še ni znan« (številka »?«), če kaj čaka.
6. »+ Dodaj kolo«.

Kolo ima levo veliko številko, desno pa vrstico: »sobota, 24. 10.«, ura, oznake, »Datum kola« (na telefonu »Datum«).
Oznake: `naslednje` (modra), `odigrano` (siva), dan, ki odstopa od običajnega (rjava, npr. »petek«), `razmik N dni`, ki odstopa (rjava), `dodano kolo` (obris), `neshranjeno` (svetlo modra). Pri spremenjenem datumu je pred novim prečrtan stari.

Vrstica srečanja: ura · »Domači – Gost« · oznake (`odigrano`, `iz N. kola`, `neshranjeno`) · gumb »Prestavi«, pri prestavljenem »Uredi«, pri odprtem »Zapri«. Pod imenom lasten dan (»Igra se četrtek, 12. 11.«) in razlog.
Srečanje, ki je kolo zapustilo, pusti v kolu iz žreba bledo vrstico »Ptuj – Velenje → 6. kolo« z gumbom »Pokaži«, ki zdrsne do njega. To velja **samo v tem oknu**; javni razpored ga še naprej kaže samo v kolu igranja.

Filter ne sme skriti srečanja, ki se ureja ali je bilo pravkar prestavljeno.

### 2.2 Prestavi srečanje — posnetki 02, 03, 10
Urejevalnik se odpre tik pod vrstico. Odprt je največ en urejevalnik naenkrat.
1. »Kam prestaviš {srečanje}?« in »po žrebu N. kolo« (+ » · zdaj v M. kolu« oz. » · zdaj brez termina«).
2. Mreža ploščic: številka, »sob 14. 11.«, stanje. Stanja: `zdaj tu`, `žreb · prosto`, `žreb`, `prosto`, `{ekipa} igra`, `obe igrata`, `odigrano`. Zadnja ploščica »?« samo pri `smeCakati`.
3. Po izbiri kola: Dan (privzeto dan kola), Ura (predlog), opozorilo o zasedenosti z gumbom »Uporabi {ura}«, Razlog (največ 200 znakov, števec, »Razlog je javen na strani lige. Brez osebnih podatkov.«).
4. Gumb pove izid: »Prestavi v 6. kolo«, »Vrni v 5. kolo«, »Pusti brez termina«, »Potrdi«. Brez izbire je onemogočen: »Izberi kolo«.
5. Po potrditvi urejevalnik izgine in okno zdrsne do srečanja na novem mestu.

Potrditev spremeni samo stanje okna. Na strežnik gre šele »Shrani«.

### 2.3 Datum kola — posnetek 04
»Kdaj se igra N. kolo?«: Datum, Ura (oziroma »1. krog«, »2. krog« pri ligi z urami). Pod datumom dan, rjavo ob odstopanju: »nedelja · druga kola: sobota«.
Če se je datum spremenil in obstajajo poznejša kola z datumom: potrditveno polje »Zamakni tudi 6.–10. kolo za +1 dan«, **privzeto izklopljeno** (pravilo: prestavljeno kolo naslednjih ne premakne samo). Gumb »Potrdi« oziroma »Potrdi 6 kol«.

### 2.4 Dodaj kolo — posnetki 05, 06, 11
»Kdaj se igra novo, 11. kolo?« s pojasnilom »Kolo se doda med ostala, zaenkrat brez srečanj. Srečanja vanj prestaviš s »Prestavi«.«
Predlog datuma: zadnje kolo z datumom + običajni razmik (`liga.razmikDni`, sicer 7). Datum je obvezen, ura neobvezna. Številka je najvišja + 1. Po potrditvi je kolo v seznamu in med ploščicami za prestavitev, z oznakama `dodano kolo` in `neshranjeno`.

### 2.5 Datumi vseh kol — posnetek 08
Zamenja pogled v istem oknu, »← Nazaj na razpored« vrne nazaj. Polja: Začni pri (privzeto naslednje kolo), Datum N. kola, Ura/krogi, razmik 7 dni / 14 dni / Drugo (1–365, obstoječi `StevilskoPolje`).
Predogled »Kolo · Zdaj · Novo«; nespremenjena vrstica piše »enako«. Kola pred izbranim in prestavljena srečanja ostanejo. »Uporabi za N kol« doda spremembe k ostalim in vrne razpored.

### 2.6 Noga in seznam sprememb — posnetek 07
Noga je lepljiva na dnu. Levo »Ni neshranjenih sprememb« ali podčrtan gumb »3 spremembe niso shranjene · preglej«, ki odpre »Kaj boš shranil«: naslov, staro → novo, »Razveljavi«. Desno »Prekliči« in »Shrani (n)«.

## 3. Slog

Uporabi obstoječe spremenljivke in razrede, novih barv ne uvajaj.

| Prototip | Aplikacija |
|---|---|
| `#0071ab` / `#0088ce` / `#eaf3f9` / `#c9dcea` | `--barva-glavna-polna` ali `-tekst` / `--barva-glavna` / `-mehko` / `-crta` |
| `#4a7500` / `#7bb900` / `#eaf4d6` | `--barva-poudarek-tekst` / `--barva-poudarek` / `-mehko` |
| `#8c2b14` / `#b23a1e` / `#f8e5df` | `--barva-negativna-tekst` / `--barva-negativna` / `-mehko` |
| `#14110f` / `#332e29` / `#5b534d` / `#6e655e` | `--barva-crnilo` / `-2` / `-3` / `-4` |
| `#fbf9f5` / `#ded7ce` / `#ede7df` / `#f3efe9` | `--barva-papir` / `--barva-crta` / `--barva-polnilo` / `--barva-vrstica-hover` |

Gumbi: `.gumb`, `.gumb--glavni`, `.gumb--majhen`, `.izbirnik__gumb--polje`. Pisave: `--pisava-display`, `--pisava-telo`, `--pisava-mono`.
Mere: številka kola 40 px / 800 (telefon 30), stolpec številke 56 px (telefon 36), stolpec ure 52 px (telefon 44), vrstica srečanja najmanj 52 px, polje 48 px, gumb najmanj 44 px, ploščica najmanj 68 px v mreži `repeat(auto-fill, minmax(100px, 1fr))`, aktivna črta levo 4 px.
Telefon je `@media (max-width: 640px)`, ne lastnost komponente: okno čez cel zaslon, dolga imena ekip se prelomijo, vodoravnega drsenja ni.

## 4. Kje prototip ne velja

Prototip ima poenostavljen model in nekaj napak. V aplikaciji naredi tako:

1. **Odigrana srečanja se smejo prestaviti** (odločitev lastnika v `lige.md`). Prototip jim gumb skrije; v aplikaciji ga imajo. Ploščice »?« nimajo.
2. **Datum odigranega kola ostane popravljiv**, kot danes. Prototip gumb skrije.
3. **Izbira kola, v katerem srečanje že je po žrebu.** Prototip napiše »Srečanje se vrne …«, čeprav se nič ne vrača, in ponudi lasten dan. Lastnega dne neprestavljenemu srečanju ne ponudi: datum kola se bere iz najzgodnejšega neprestavljenega srečanja (`terminKola`, `PotekLige`), zato bi se premaknilo celo kolo. Pri ligi brez ur je ploščica takrat onemogočena; pri ligi z urami ponudi samo Uro (popravek ure posameznega srečanja obstaja že danes in mora ostati).
4. **Vrnitev v kolo iz žreba** povrne dan in uro kola ter zbriše razlog (danes `vrni`). Polj Dan in Razlog takrat ni.
5. **»Ni prekrivanja« je premočna trditev.** Prototip primerja samo enako uro, zato ob 18.15 poleg srečanja ob 18.00 trdi, da prekrivanja ni. Besedila:
   - enaka ura: »Ob 18:00 bi {ekipa} igrala dve srečanji hkrati.« (rjasto; strežnik to zavrne, zato je potrditev onemogočena)
   - manj kot 90 min razlike: »Med srečanjema je samo 15 min.« (rjavo, dovoljeno)
   - sicer samo naštej, kdaj ekipi igrata
   Primerjaj srečanja **istega dne**, tudi iz drugih kol, ne le istega kola.
6. **Predlog ure**: zadnje srečanje ene od ekip tisti dan + 90 min (poimenovana konstanta). Če bi predlog presegel 22.00, predloga ni in ura ostane prazna; prototip jo prireže na 23.30 in lahko zadene drugo srečanje. Če tisti dan ne igrata, velja ura kola.
7. **Prazen datum in prazna ura sta veljavna** (00:00 = ura ni določena, `vpisanaUra`). Prototip predvideva, da sta vedno vpisana. Povsod izpiši »brez datuma« in uro izpusti. Brisanje datuma kola mora ostati mogoče.
8. **»Zbriši vse«** v prototipu manjka. Obdrži ga v pogledu »Datumi vseh kol« kot majhen gumb »Zbriši vse datume«; tudi to je sprememba, ki jo shrani šele »Shrani«.
9. **Model ur pri ligi z urami**: prototip hrani ure pri kolu, aplikacija pri srečanju. Ohrani obstoječi model in `urediKrog` (prestavljenih ne prepiše).
10. **Zložena odigrana kola**: niso nujno zaporedna. »1.–3. kolo odigrano« samo pri zaporednih, sicer »4 kola odigrana«. Število srečanj sklanjaj.
11. **»Pokaži«** mora delovati tudi, če je ciljno kolo zloženo ali ga skriva filter: najprej ga razkrij, nato zdrsni.
12. **»Naslednje«** ne sme biti prazno kolo (brez srečanj).
13. **Dodana kola** ne štejejo v običajni dan in razmik, »Zamakni tudi …« in »Datumi vseh kol« pa jih ne spremenita. So posamezen nadomestni termin.
14. **Primerjava sprememb po številki kola in id-ju srečanja**, ne po mestu v tabeli.
15. **Sklanjanje**: `terminiKola.sklon` da »21 srečanje«; pravilno je »21 srečanj«. Napaka je v testu znana kot `it.fails`. Novo besedilo naj gre skozi `sklon` iz `pomozno/oblikovanje.ts`; če popraviš izvirnik, odstrani `.fails`.
16. **Zapiranje**: »Prekliči«, ✕, Escape in klik na zastor zaprejo okno. Če so neshranjene spremembe, prej vprašaj s `PotrditvenoOkno` (»Zavrzi spremembe?«). Escape najprej zapre odprt urejevalnik, nato vprašanje, šele nato okno. Pazi: `ModalnoOkno` posluša Escape na `window`, zato bi ga pri oknu v oknu ujeli obe.
17. **Shranjevanje**: med pošiljanjem je gumb onemogočen; ob napaki okno in vnosi ostanejo, napaka je v `SporociloNapake` nad nogo; ob uspehu `onShranjeno()` in `onZapri()` kot danes (prototip ostane odprt).
18. **Povleci in spusti** odpade; zamenja ga »Prestavi«. To je namerno.
19. **»Shrani« ob odprtem urejevalniku**: nepotrjen vnos bi se tiho izgubil. Dokler je urejevalnik odprt in spremenjen, je »Shrani« onemogočen, v nogi piše »Najprej potrdi ali prekliči odprti vnos«.

Dostopnost: ploščice so `<button>` z `aria-pressed` in polnim `aria-label` (»6. kolo, sobota 14. 11., obe ekipi že igrata«); opozorilo ima `role="status"`; ob odprtju gre fokus v urejevalnik, ob zaprtju nazaj na gumb; drsenje upošteva `prefers-reduced-motion`.

## 5. Dodano kolo v zaledju

**Zakaj samo vmesnik ne zadošča:** kolo danes ni zapis v bazi, ampak številka pri srečanjih. `LigaStoritev.nastaviTermine` neznano kolo zavrne (»Liga nima 11. kola.«) in z njim pade celotno shranjevanje, prazno kolo pa se ob naslednjem odprtju ne bi pojavilo.

**Baza**: nova migracija v `db/migration/postgresql/` (naslednja prosta številka; ob pregledu je bila zadnja V84):
tabela `liga_dodatno_kolo` s stolpci `id_liga` (tuji ključ na `liga`, `ON DELETE CASCADE`), `kolo integer` (≥ 1), `zacetek timestamp(3) NOT NULL`, primarni ključ `(id_liga, kolo)`.

**API**
- `GET /lige/{id}/dodatna-kola` → `[{ kolo, zacetek }]`, dostop samo za tistega, ki sme urejati ligo.
- `TerminiVnos` dobi neobvezno `dodatnaKola: [{ kolo, zacetek }]`. Manjkajoče polje jih pusti nedotaknjena, seznam (tudi prazen) je **celotno novo stanje**. Dodanih kol ne naštevaj še v `kola`.

**Pravila v `nastaviTermine`**, vse v isti transakciji:
- številka je večja od najvišjega kola iz žreba (`izvirnoKolo`, sicer `kolo`) in dodana kola tečejo brez vrzeli; `zacetek` je obvezen
- najprej uskladi dodana kola, nato njihove številke dodaj med znana kola in termine po kolih, potem teče obstoječi vrstni red (prestavitve, termini kol, izrecni začetki)
- dodanega kola, v katerem je po vnosu še kako srečanje, ni mogoče odstraniti
- `razveljaviRazpored` zbriše tudi dodana kola

**Vmesnik**
- okno naloži dodana kola ob odprtju; dokler se nalagajo ali če nalaganje ne uspe, urejanja ne dovoli (sicer bi shranjevanje poslalo nepopoln seznam)
- `zacetnoStanje` združi kola iz srečanj z dodanimi; datum dodanega kola pride iz zapisa, ne iz srečanj v njem
- dodano kolo **brez srečanj** ima v urejevalniku »Odstrani kolo« (dodatek k prototipu: napačno dodano kolo bi sicer ostalo za vedno). Odstrani se lahko samo zadnje; če kolo še ni shranjeno, enako naredi »Razveljavi«, ki srečanja iz njega vrne v shranjeno stanje, poznejša neshranjena kola pa preštevilči.
- pri ligi z urami ima dodano kolo samo Datum; ure ponudi `liga.ureSrecanj` po `uraVKolu` ob prestavitvi

**Javni prikaz ostane nespremenjen**: prazno dodano kolo gledalcu ni vidno. Ko ima srečanje, se v razporedu pojavi samo, »odigrano N od M kol« pa ima eno kolo več.

## 6. Testi in preverba

Zaledje (`PrestavitevSrecanjaTest` ali nov test ob njem): prazno dodano kolo preživi shranjevanje in branje; dodaj kolo in prestavi srečanje v istem vnosu; vrzel in številka iz žreba zavrnjeni; odstranitev zasedenega kola zavrnjena; manjkajoče polje ničesar ne zbriše; tuja liga zavrnjena; razveljavitev razporeda zbriše dodana kola.
Vmesnik: predlog ure (prost dan, zaseden dan, čez 22.00, prazna ura), razmik med srečanjema, seznam sprememb in razveljavitev, zamik kol brez dodanih, `sestaviVnos` za ligo brez ur in z urami.

Ročno na `/dev/posnetki?okno=termini` in `&ure=1`, 1280 in 390 px (tam je treba nadomestiti tudi klic za dodana kola):
- [ ] prestavi srečanje v zasedeno kolo, uporabi predlog, shrani, znova odpri
- [ ] vrni ga v kolo iz žreba; oznaka in razlog izgineta
- [ ] prestavi odigrano srečanje
- [ ] premakni 5. kolo z zamikom naslednjih in brez
- [ ] dodaj kolo, shrani, znova odpri: kolo je tam
- [ ] razveljavi posamezno spremembo; »Shrani (n)« se ujema s seznamom
- [ ] Escape in ✕ z neshranjenimi spremembami vprašata
- [ ] samo s tipkovnico; dolga imena ekip na 390 px

Na koncu: `cd vmesnik && npm test && npm run lint && npm run build`, `cd zaledje && mvnw test`.

## 7. Vrstni red dela

1. Zaledje za dodana kola s testi.
2. Čista logika v `pomozno/` s testi.
3. Okno: razpored, prestavitev, datum kola, noga s seznamom sprememb.
4. Datumi vseh kol, dodaj kolo.
5. Pomoč, `docs/pravila/lige.md`, čiščenje neuporabljenih slogov, preverba.
