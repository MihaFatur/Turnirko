# Pravila: mize in klicanje tekem

> Stran Mize, klic tekme na mizo, sodnik ob klicu, predlog naslednje tekme.
> Nastalo 23. 11. 2026 (M1, M2; zasnova in odločitve lastnika v
> `docs/NACRT-BRANJE-LISTKOV.md`, razdelek »Odločitve lastnika za M1 in M2«).

## Odločitve lastnika (23. 11. 2026)

- Vse mize so za vse kategorije. Mize se ne delijo po dogodkih.
- Organizator igralce pokliče na glas, aplikacija klic samo beleži. Potisnih obvestil in
  javnega prikaza mize ni. **Zaslon za igralce (TV v dvorani) je od 24. 11. 2026 del prenove
  strani** (glej »Vmesnik«): samo za organizatorja in admina, odpre se v novem oknu v isti
  seji, bere isti klic kot stran Mize (zaledja ni treba spreminjati).
- Listki se tiskajo vnaprej, mizo v okence vpiše sodnik. Ob klicu na strani Mize se lahko
  natisne tudi listek z že vpisano mizo, a samo, če organizator to odkljuka v oknu klica
  (privzeto izklopljeno; vlečenje, telefon in »Pokliči vse« ne tiskajo; lastnik
  24. 11. 2026). Do strani Listki za tiskanje vodi gumb v glavi strani Mize.
- **Vrstni red vrste »Na vrsti« sme organizator urediti sam** (lastnik 24. 11. 2026,
  V77, glej »Ročni vrstni red«).
- **Poraženec prejšnje tekme na isti mizi sodi naslednjo.** To je nastavitev turnirja
  (`turnir.porazenec_sodi`). Ob klicu je poraženec predlagan, organizator ga lahko
  zamenja ali odstrani. Po tekmi dvojic sodnika ne predlaga nihče.
- Ekipno srečanje se pokliče na eno ali dve mizi.
- Pri predlogu ima zaostala skupina prednost pred počitkom. Počitek je privzeto 3 min
  (`turnir.pocitek_min`, 0–30).
- Stran je za prenosnik na pultu. Na telefonu deluje, a zanj ni optimizirana.

## Odločitve lastnika (25. 11. 2026): skupne mize in strogo po kolih

Vprašanje lastnika: v isti dvorani pod istim organizatorjem igrata hkrati dva turnirja
(npr. U21 moški in ženske ter U15 moški in ženske) na istih mizah; organizator naj ju na
strani Mize in pri tisku listkov vidi kot celoto, gledalec pa kot prej.

- **Povezavo naredi organizator** na strani Mize (Uredi dvorano → Turnirji in kategorije),
  ne samodejno po dnevu. Povezati sme samo **svoje turnirje** (vedno isti račun) na **isti
  dan**.
- **Vrstni red kategorij v kolu nastavi organizator** (npr. U15m, U15ž, U21m, U21ž).
- **Predlog gre strogo po kolih, povsod** (tudi en sam turnir): najprej celo 1. kolo vseh
  skupin vseh kategorij, nato 2. kolo … To **preklicuje »večja skupina prej«** s 23. 11.
  (skupina po 5 zdaj konča zadnja). **Krog izločilne mreže šteje kot naslednje kolo** za
  zadnjim kolom skupin svoje kategorije.
- **Poraženec sodi katerokoli** naslednjo tekmo na mizi, tudi iz drugega turnirja.
- **En tisk listkov** za vse kategorije obeh turnirjev.
- Skupno je tudi **branje listkov na pultu, zaslon za igralce, počitek in »poraženec
  sodi«** (število in izklopljene mize tako ali tako).
- Ni bilo nujno za soboto 28. 11. (»lahko pozneje«).

## Odločitev lastnika (28. 11. 2026): vrstni red kol

- Poleg vrstnega reda kategorij sme organizator na strani Mize razvrstiti tudi **kola
  skupin vsake kategorije** (npr. 3, 1, 2 namesto 1, 2, 3); vrstni red predlaganih tekem
  se ravna po njem.
- Izvedba (izbira Claude, lastnik ni posebej odločal): vrstni red je **lastnost kategorije**
  (`dogodek.vrstni_red_kol`), ne skupnih miz, zato ostane ob povezavi in razdružitvi.
  Razvrščajo se samo **kola skupin** (tudi krožni sistem in skupine SV regije); izločilni
  del ostane za vsemi koli skupin, ker mreža brez prejšnjih krogov ne more teči. Po istem
  vrstnem redu gredo **listki za tisk po kolih** (tudi stolpci tabele in »Na vrsti«), da
  tisk ostane enak predlogu.

## Model (V76, V78, V80)

- `turnir.stevilo_miz` je 1–99 (toliko jih prebere okence listka, `MizaListka`).
  Vrednost `null` pomeni, da mize niso nastavljene in klic ni mogoč.
  `turnir.izklopljene_mize` je besedilo »3,7«.
- Na tekmi so `miza`, `miza_2` (samo ekipno srečanje), `poklicana_ob`, `koncana_ob`
  in `id_sodnik` (igralec; ON DELETE SET NULL). Združitev igralcev
  (`IgralciZdruzitevStoritev`, `PopravekZgodovineUkaz`) preusmeri tudi `id_sodnik`.
- **Nespremenljivka v `Tekma.setStatus`** (CHECK v bazi to varuje):
  - klic (miza, druga miza, čas klica, sodnik) obstaja samo pri `V_IGRI` in `KONCANA`;
  - prehod v `CAKA` ali `PRIPRAVLJENA` klic pobriše;
  - `koncana_ob` je čas prehoda v `KONCANA` in ga izhod iz `KONCANA` pobriše.

  Zato mizo sprosti vsaka pot, ki tekmo konča (vnos, sodnik s telefonom, branje na
  pultu, odstop, brez boja, ekipno srečanje), in nobena pot ne pušča »visečega« klica.
  Nova pot, ki spremeni status tekme, gre skozi `setStatus` in ne skozi masovni
  `UPDATE` (izjema je `oznaciPripravljenoCeStaOba`, ki gre iz `CAKA`, kjer klica ni).
- `koncana_ob` je čas prehoda, ne čas igre: prosti prehod in uvožene tekme ga dobijo
  ob nastanku. Počitek zato upošteva samo igrane tekme (ne `PROSTO`, ne prenesene).
- Miza ostane zapisana tudi na končani tekmi. Iz nje se ve, kdo je na mizi zadnji
  izgubil.
- `dogodek.vrstni_red_kol` (V80, besedilo »3,1,2«; NULL = 1, 2, 3 …) je vrstni red kol
  skupin kategorije. Velja `PredlogTekem.redKol`: našteta kola naprej, manjkajoča po vrsti
  za njimi, kola, ki jih ni (žreb ponovljen z manjšimi skupinami), odpadejo. Isto pravilo
  ima vmesnik (`pomozno/listki.ts`, `redKol`). Navzven gre v `DogodekDto.vrstniRedKol`
  (tisk) in kot izpeljan seznam `KategorijaMizDto.kola` (okno na strani Mize).
- **Vrstni red kol** `PUT …/mize/red-kol {idDogodka, kola}`: kategorija turnirja z istimi
  mizami (dostop do obeh turnirjev), samo kola od 1 do zadnjega kola skupin
  (`TekmaRepozitorij.zadnjeKoloSkupin`); kategorija brez skupin vrne napako. Prazen seznam
  = 1, 2, 3 … Teče pod zaklepom turnirja kategorije (lastnost kategorije, ne miz).

## Skupne mize (V78, `MizeStoritev`)

- `turnir.id_skupne_mize` kaže na **glavni turnir** skupine (NULL = sam ali glavni). Skupina
  je globoka en nivo: ko se pridruži turnir, ki že ima člane, gredo vsi pod novega glavnega.
  Glavni nosi **nastavitve miz** (`stevilo_miz`, `izklopljene_mize`, `porazenec_sodi`,
  `pocitek_min`), **ročni vrstni red** (`vrstni_red_tekem`) in **vrstni red kategorij**
  (`vrstni_red_dogodkov`, id-ji dogodkov). Nastavitve članov se med povezavo ne berejo.
- Turnir brez povezave je skupina enega: vse poti delujejo kot prej.
- **Pregled** (`GET …/mize` kateregakoli člana) sestavi posnetek vseh turnirjev skupine;
  `MizeTurnirjaDto.skupne` nosi turnirje (glavni prvi) in kategorije v vrstnem redu kola,
  `TekmaMizeDto` turnir tekme. Pravica: dostop do turnirja, ki ga uporabnik odpre; dejanja
  na tekmi preverijo turnir tekme.
- **Povezava** `PUT …/mize/skupne {idTurnirja}`: ta turnir (z vsemi, s katerimi že deli
  mize) se pridruži skupini izbranega. Pogoji: vsi turnirji obeh skupin so
  organizatorjevi (`preveriTurnir`, uvoženi odpadejo), turnirja se dotikata istih dni,
  mize v igri se ne prekrivajo in obstajajo v skupnih mizah. Nastavitve ostanejo
  izbranega, razen če jih ta še nima (takrat jih dobi od pridruženega). Vrstni red
  kategorij pridruženih gre za že razvrščenimi. `GET …/mize/za-povezavo` ponudi
  organizatorjeve turnirje istih dni (`najdiVObdobju` + `smeUrejatiTurnir`).
- **Razdružitev** `DELETE …/mize/skupne`: turnir dobi kopijo nastavitev in vrstnih redov
  skupine (tekme v igri ostanejo na svojih mizah). Če odide glavni, skupino prevzame
  naslednji (po datumu in id).
- **Vrstni red kategorij** `PUT …/mize/red-kategorij {idjiDogodkov}`: samo dogodki
  turnirjev skupine; prazen seznam = privzeti red (po turnirju, glavni prvi, nato po
  nastanku kategorije).
- **Zaklepi:** `Zaklepi.Vrsta.MIZE` s ključem glavnega turnirja, vedno ZA zaklepom turnirja
  (tekmovanje → mize → rating). Klic: zaklep turnirja tekme, nato mize. Nastavitve: turnir
  glavnega (entiteta z verzijo), nato mize. Povezava: vsi turnirji obeh skupin po vrsti
  id-jev, nato mize obeh. Če se povezava spremeni, medtem ko zahteva čaka, ta odneha
  (»Skupne mize turnirja so se ravno spremenile«); miza z listka se takrat preskoči.
- **Sodnik** je igralec kateregakoli turnirja skupine; `osebe` vrne vse.
- **Branje listkov** (`BranjeListkovStoritev`): pult bere kode in imena tekem vseh turnirjev
  skupine, seznam kaže branja vseh. Branje ostane na turnirju, kjer je bila fotografija
  poslana; potrditev tekme drugega turnirja preveri še dostop do njega. Stikalo »Sodniki
  slikajo listke« se nastavi vsem turnirjem skupine.
- **Tisk** (`/turnirji/:id/listki`, `SkupniListkiStran`): en tisk vseh posamičnih kategorij
  v teku, glej `docs/pravila/tisk.md`.
- Gledalec povezave ne vidi: nobena javna pot je ne bere.

## Klic, premik, preklic (`MizeStoritev`)

- Poti so samo za organizatorja turnirja in admina, tudi GET
  (`/api/v1/turnirji/*/mize` stoji v `VarnostneNastavitve` pred splošnim
  »GET je javen«). Lastništvo preveri storitev. Vse spremembe tečejo pod zaklepom
  turnirja, zato dva klica na isto mizo ne prestaneta obeh preverb.
- Klic `PUT /api/v1/tekme/{id}/klic {miza, miza2, idSodnika}`:
  - dogodek je `V_TEKU`, mize so nastavljene;
  - tekma je `PRIPRAVLJENA` z obema udeležencema, že poklicana (to je premik ali
    zamenjava sodnika; čas klica ostane) ali ekipna v `V_IGRI` brez mize (srečanje
    je začela postava);
  - miza obstaja, ni izklopljena in na njej ne igra druga tekma;
  - druga miza velja samo pri ekipnem dogodku;
  - sodnik je igralec s prijavo na turnir (posamezno, v paru ali v kadru ekipe) in
    v tej tekmi ne igra.

  Igralec ali sodnik, zaseden drugje, ni napaka: vmesnik opozori, odloči organizator.
- Preklic (`DELETE …/klic`) vrne tekmo v `PRIPRAVLJENA`. Ekipna tekma, katere
  srečanje že ima postavo, ostane `V_IGRI` in izgubi samo mizo.
- Števila miz ni mogoče zmanjšati in mize ni mogoče izklopiti, dokler se na njej igra.
- **Poklicana tekma velja za začeto** (`ZrebStoritev.zacet`, SV regija, vmesnik):
  žreba kategorije po klicu ni mogoče ponoviti, po preklicu pa spet je.
- **Miza z listka** (`zapisiMizoZListka`, ob potrditvi branja ali sodnikove
  potrditve): končana tekma, ki ni bila poklicana, dobi sodnikovo ali zanesljivo
  prebrano mizo. To se zgodi samo, če miza obstaja in na njej ne igra druga tekma.
  Če se miza z listka razlikuje od klica, to vidita sodnik (S2) in organizator
  (stran Branje listkov).

## Predlog naslednje tekme (`PredlogTekem`, čist razred s testi)

- Vhod je posnetek turnirja: vse tekme dogodkov v teku, tekme v igri in tekme,
  končane danes.
- **Kandidati** so tekme `PRIPRAVLJENA` z obema udeležencema in ekipne tekme v
  `V_IGRI` brez mize.
- **Zaseden** je, kdor igra ali sodi tekmo v `V_IGRI`. Zasedenost se meri po osebi
  (igralec v posamični tekmi in dvojicah) in po prijavi (ekipa). Pri ekipi štejejo
  igralci postave. Tekma z zasedenim udeležencem ni predlagana, ostane pa na seznamu
  z razlogom.
- **Vrstni red** (vsako merilo odloči šele pri izenačenju prejšnjega):
  1. tekme brez poraženca, ki čaka na sojenje, pridejo pred tekme s takim igralcem;
  2. **strogo po kolih** (lastnik 25. 11. 2026, velja povsod): kolo skupine, v izločilnem
     delu (glavna in tolažilna mreža, žrebi SV regije) krog mreže **za zadnjim kolom
     skupin svoje kategorije** (pri 3 kolih skupin je 1. krog mreže 4. kolo). Posledice:
     - **zaostala tekma** nižjega kola gre pred višje kolo drugih skupin, tudi pred
       počitkom;
     - skupina po 3 (3 kola) gre v kolu med skupinami po 4;
     - **skupina po 5 konča zadnja** (4. in 5. kolo igra sama); to preklicuje »večja
       skupina prej« s 23. 11. 2026;
     - kategorije gredo po kolih: najprej 1. kolo vseh;
     - **vrstni red kol** (V80): kolo skupin šteje po mestu v vrstnem redu kol svoje
       kategorije. Pri 3, 1, 2 gre 3. kolo te kategorije v prvi val skupaj s 1. kolom
       ostalih. Krog mreže je še vedno za zadnjim kolom skupin (4. pri treh kolih).
       Razlog predloga pove pravo kolo (»3. kolo«);
  3. **počitek**: tekme, v katerih so vsi udeleženci končali pred vsaj N min, pridejo
     pred ostale (samo v istem kolu);
  4. **vrstni red kategorij** (skupne mize, V78), ki ga nastavi organizator; brez njega
     po turnirju in nastanku kategorije;
  5. stalen vrstni red: dogodek, **skupina po vrsti kot na listkih** (1, 2, 3 …, pri
     starejših dogodkih in v SV regiji A, B, C …; krajša oznaka prej, zato 9 pred 10
     in Z pred ZA, isto pravilo kot `SkupinaRepozitorij.findByDogodekIdOrderByOznakaAsc`),
     žreb, pozicija, id. V istem kolu gredo tako obe tekmi skupine 1, nato skupine 2 …
     Merilo »najdlje čaka« (23. 11.) je odpadlo: v kolu odloči red kategorij.
- **Poraženec sodi** (ko je vklopljen): predlagani sodnik proste mize je poraženec
  zadnje končane tekme na njej. Pogoji:
  - tekma posameznikov z izidom odigrano ali predaja;
  - končana današnji dan;
  - poraženec ne igra in ne sodi;
  - od tedaj ni bil poklican (ne kot igralec ne kot sodnik).

  Ob klicu tekme, v kateri igra, ni predlagan.
- **Ročni vrstni red (V77, `turnir.vrstni_red_tekem`, besedilo »12,45,7«):** ko
  organizator kartico v vrsti povleče na drugo mesto (ali Alt + ↑/↓), vmesnik pošlje
  `PUT /api/v1/turnirji/{id}/mize/vrstni-red {idjiTekem}` s **celo vrsto, kot jo vidi**.
  Shranijo se samo tekme tega turnirja (isti posnetek kot pregled). `PredlogTekem`
  (`poRocnemRedu`) tekme s seznama postavi naprej v tem redu **pred vsemi merili**
  (tudi pred zasedenostjo in počitkom: kar je organizator uredil, ostane), tekme brez
  mesta (pripravile so se pozneje) sledijo v samodejnem redu. Zasedena tekma ostane na
  svojem mestu, mize pa ne dobi (razporeditev po mizah jo preskoči). Prazen seznam vrne
  samodejni red (gumb »Samodejni vrstni red«). `MizeTurnirjaDto.rocniVrstniRed` pove,
  ali je vsaj ena tekma vrste v ročnem redu. Zavestna izbira: cela vrsta namesto
  »pripetih« tekem, ker je tako vrsta po premiku natanko taka, kot jo je organizator
  videl; cena je, da počitek urejenih tekem ne premika več. Zaslon za igralce bere isti
  vrstni red.
- **Razporeditev po mizah:** vsaka prosta miza dobi svoj prvi predlog. Najprej pridejo
  na vrsto mize, kjer poraženec čaka na sojenje (prej sproščena prej), nato ostale po
  številki. Dve mizi nimata istega prvega predloga in ne tekem z isto osebo. Tudi
  sodnik predloga ene mize ne igra v predlogu druge: »Pokliči predloge« pokliče vse
  prve predloge naenkrat. Zamenjavi (največ dve) sta naslednja prosta kandidata.

## Okence »Prosti za sojenje« (lastnik 22. 12. 2026)

Namen: poraženec noče soditi, organizator mora takoj vedeti, koga poklicati namesto njega.
Okence kaže dva igralca, ki imata do svoje naslednje tekme največ časa. Računa
`storitve/ProstiSodniki` (čist razred, `ProstiSodnikiTest`), pošlje
`MizeTurnirjaDto.prostiSodniki` (do 20, da ima vmesnik zalogo za preskočene).

- Odločitve lastnika: ime in ocenjene minute; **samo prosti čas** (kolikokrat je kdo že sodil,
  ne šteje); izpadli šele, ko drugih ni; klik na ime in nato na mizo (ali vlečenje) ga zapiše
  kot sodnika; × ga preskoči za 30 min na tem prenosniku; na telefonu okenca ni.
- **Ocena časa:** vrsta »Na vrsti« se v mislih odigra na vklopljenih mizah v vrstnem redu
  predloga (zasedene tekme v svojem kolu, ne na koncu). Tekma traja povprečje današnjih od klica
  do izida (vsaj 5 vzorcev po 5–60 min, sicer 20 min), ekipna 90 min. Tekma mreže čaka na svoji
  izvorni tekmi. Počitek ne šteje. Minute so zaokrožene navzdol na 5.
- Kdor do svoje tekme nima časa za eno sojenje (trajanje tekme), ni predlagan.
- Igralec s končano skupino v kategoriji z nadaljevanjem **ni izpadel**, dokler nadaljevanje ni
  izžrebano: prost je do konca skupin kategorije.
- Izpadli (»končal«): zadnjo tekmo so odigrali danes (predaja ne šteje, morda je poškodovan),
  nazadnje končani prej.
- Kdor igra, sodi ali kot poraženec čaka na sojenje, ni na seznamu. Igralci ekip tudi ne, ker se
  do postave ne ve, kdo bo igral. Meja: kategorija, ki še ne teče, se ne upošteva.
- **Izbira mize:** tekma v igri dobi sodnika takoj (sporočilo z razveljavitvijo, čas igre
  ostane), prosta miza s predlogom odpre okno klica z izbranim sodnikom. Zamenjani sodnik
  (tudi čakajoči poraženec) je samodejno preskočen za 30 min, sicer bi okence ponudilo njega.
  Preskoki so v `localStorage` (`turnirko-mize-preskoki`).

## Vmesnik (`strani/MizeStran.tsx`, prenova »tloris dvorane«, 24. 11. 2026)

Po predaji `design_handoff_mize_tloris` (smer 1b). Komponente: `komponente/MizeTloris.tsx` (glava,
črna vrstica, tloris, vrsta), `MizeOkna.tsx` (klic, izid, prvi zagon), `MizeTelefon.tsx`,
`MizeListekTisk.tsx`, stran `MizeZaslonStran.tsx`; CSS razdelek »Mize« v `slog.css`.

- **Tloris:** mize so pravokotniki z mrežo na sredini, priimek vsakega igralca na njegovi strani.
  Stanja: prosta (modro črtkana, predlog + »Pokliči ›«), pravkar sproščena (30 s zelena, obstoječa
  logika `sprosceneMize` + gong), v igri (črna, modri trak časa), predolgo (30 min,
  `MEJA_PREDOLGO_MIN` v `pomozno/mize.ts`; rjasta črta + minute v znački; ne velja za ekipno),
  izklopljena (šrafirana), tarča (med vlečenjem). Ekipno srečanje je ena enota čez dve mizi.
- **Vlečenje (HTML5):** kartica vrste → prosta miza = klic (sodnik po pravilu »poraženec sodi«,
  druga miza ekipnega = sosednja prosta, brez tiska); kartica vrste → drugo mesto v vrsti = ročni
  vrstni red (modra črta med karticami, zgornja polovica kartice = pred njo; s tipkovnico
  Alt + ↑/↓; vrsta se uredi takoj, osveževanje počaka na shranjevanje; sporočilo z
  razveljavitvijo vrne prejšnji red); zasedena miza → prosta miza = premik (sodnik ostane). Med vlečenjem se osveževanje (4 s) ustavi in elementi se ne zamenjujejo (samo
  razred). Isto je mogoče s klikom in tipkovnico (Enter, presledek): prosta miza s predlogom ali
  kartica → okno klica, zasedena miza → okno izida.
- **Prosti za sojenje** (`komponente/MizeProsti.tsx`, na vrhu desnega stolpca, samo namizje):
  glej razdelek »Okence Prosti za sojenje«.
- **Sporočilo z razveljavitvijo** (6 s) po klicu, »Pokliči vse«, premiku in spremembi vrstnega
  reda; izid razveljavitve nima.
- **Turnirji in kategorije** (Uredi dvorano, `komponente/MizeSkupne.tsx`): povezava turnirjev,
  vrstni red kategorij (↑/↓) in **vrstni red kol** (V80): za vsako kategorijo v teku z vsaj
  dvema koloma skupin vrsta kol, levo prej, vsako kolo s puščicama ← in → (zamenja mesto s
  sosedom, shrani se takoj); »Po vrsti« vrne 1, 2, 3. Ko je vrsta urejena ročno, okno
  opozori, da premaknjene tekme ostanejo na svojih mestih (ročni red je pred vsemi merili).
- **Listki za tiskanje** (glava): ena kategorija v teku = povezava na `/dogodki/:id/listki`,
  več = spustni meni kategorij (ekipna: zapisniki); na telefonu v meniju »⋯«.
- **Okno izida** izbere zmagovalca in izid v nizih, shranjevanje pa teče v `VnosRezultataOkno` z
  že izbranim izidom (odločitev lastnika, 24. 11. 2026: točke po nizih lahko odločijo o vrstnem
  redu v skupini, zato hitrega shranjevanja brez njih ni). Okno vsebuje tudi »Zamenjaj sodnika«
  (okno klica v načinu spremembe) in »Prekliči klic« (s potrditvijo).
- **Uredi dvorano** (črna vrstica): klik na prosto mizo jo izklopi, na izklopljeno vklopi;
  »+ Miza« in »− Odstrani zadnjo« (ne, dokler se na zadnji igra); Poraženec sodi, **Počitek**
  (0–30 min) in **Zvok ob prosti mizi in opozorilu** (`localStorage`, udobje prenosnika) so v drugi vrstici
  črne vrstice. Vse gre skozi `mizeApi.nastavi` (stanje se prebere znova pred vsako spremembo).
- **Listek ob klicu** (`MizeListekTisk`, samo s kljukico v oknu klica, privzeto izklopljeno):
  skrit natisljiv vsebnik v portalu + `window.print()`;
  podatki iz žreba dogodka kot na strani Listki, miza v okencu je klicana miza. Sled tiska
  (»natisnjeno«) se NE zapisuje (potrdi jo organizator na strani Listki). **Ekipno srečanje ima
  zapisnik, ki se ob klicu ne tiska samodejno** (zapisnik odpre »Odpri zapisnik«).
- **Zaslon za igralce** (`/turnirji/:id/mize/zaslon`, brez glave aplikacije, oder 1280 × 720 s
  `transform: scale()`): zadnjih 5 klicev, 6 naslednjih tekem brez zasedenih igralcev in
  zemljevid dvorane; osvežuje se vsake 4 s. Najnovejši klic je »pravkar« do 5 min starosti.
- Telefon (≤ 640 px): pomanjšan tloris, tap na mizo, nato tekma (»Na N« takoj pokliče).
- Imena na mizi so priimki (`priimekNaMizi`: strežnikov `priimek`, pri dvojicah » / «, pri
  ekipah ime ekipe). Razlogi zasedenosti: `razlogiZasedenosti`; razlogi predloga so samo v oknu
  klica.
- Pomoč: članek `mize` (`pomoc/vsebina/rezultati.ts`). Ob vsaki spremembi strani ga posodobi.
- Preverba videza: razvojni harness `/dev/mize/:id?stanje=…` in `/dev/mize-zaslon/:id`
  (`dev/MizePosnetki.tsx`, `dev/mizePodatki.ts`, prepis podatkov prototipa).

## Naprave na mizah (digitalno vodenje, V81, 29. 11. 2026)

Načrt, odločitve lastnika in dnevnik: `docs/NACRT-DIGITALNO-VODENJE.md`. Na kratko:
organizator namesto tiska listkov poveže z vsako mizo tablico ali telefon sodnika; tekma,
poklicana na mizo, se pokaže na njeni napravi, sodnik vpisuje med igro, ob koncu izid
**velja takoj** in miza se sprosti.

### Model in pravica

- `turnir.naprave_na_mizah` je nastavitev miz (nosi jo glavni turnir skupnih miz, kopira
  se ob razdružitvi kot ostale, `NastavitveMizVnos.napraveNaMizah`, `null` = ostane).
- `naprava_mize`: koda povezave (8 znakov iz `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, 15 min,
  enkratna) in žeton naprave (32 bajtov); v bazi samo SHA-256 obeh. Žeton velja do konca
  zadnjega dne turnirjev skupnih miz (`NapraveStoritev.veljaDo`) ali do odklopa.
- **Ena naprava na mizo**: nova povezava iste mize (tudi druga koda) prejšnjo odklopi.
  Nova koda ugasne prejšnjo nepovezano kodo mize; povezana naprava ostane, dokler je nova
  ne nadomesti (zamenjava tablice, ki ji je zmanjkalo baterije).
- Naprava je vezana na turnir, s strani katerega je bila povezana; skupina skupnih miz se
  izračuna ob vsaki zahtevi.
- Poti `/api/v1/naprava/{povezi,stanje,potek,konec,postava}` so POST brez prijave (izjema od
  »gost sme samo GET«, kot sodnikove `/sodnik/**`), druge metode na `/naprava/**` so
  zavrnjene. Žeton je vedno v telesu. Napačen žeton da vedno isti 404. Omejitve po IP:
  40 kod / 10 min, 300 napačnih žetonov / 10 min.
- Naprava sme pisati samo tekmo, ki je **zdaj `V_IGRI` na njeni mizi** v skupini skupnih
  miz, turnir pa ima vklopljene naprave in ni uvožen (`tekmaVIgriNaMizi`). Posamična in
  dvojice: `tekmaNaMizi`; ekipna: samo tekme srečanja te ekipne tekme (`igraNaMizi`).
  Sicer 409.

### Potek tekme (`potek_tekme`)

- Naprava drži celotno stanje (`PotekDto`: način vpisa, odigrani nizi, točke niza, prvi
  serviser, time-outi, kartoni, časovnik, »ni prišel«, začetek igre) in ga ob vsaki
  spremembi pošlje **v celoti z naraščajočo različico**. Strežnik shrani samo novejšo
  (pod zaklepom vrstice); ponovljeno ali zamujeno pošiljanje je varno.
- Strežnik stanje preveri (`preveriPotek`: nizi po `NiziPravila`, po odločenem nizu ni
  nobenega, točke 0–99, točk ni pri vpisu nizov in po odločitvi) in ga zapiše znova.
  Čase prevede iz ure naprave v uro strežnika (`casNaprave` v zahtevi).
- **Ura strežnika gre v vmesnik v milisekundah** (`MizeTurnirjaDto.casStreznikaMs`,
  `NapravaKodaDto.veljaDoMs`, 13. 12. 2026). Strežnik v Dockerju teče v UTC in
  `LocalDateTime` brez pasu bi brskalnik prebral kot slovenski čas: koda je kazala »velja do
  13:45« ob 14:40, time-out na pultu je odšteval od 60:59. Zamik ure pult izračuna enkrat
  ob prejemu podatkov (`useZamikUre`), ne ob vsakem izrisu.
- **Naprava je lahko povezana tudi z mizo ligaškega večera** (V91; `naprava_mize.id_vecer`, natanko eden od
  `id_turnir` in `id_vecer`). Vrata so ista, pravila svoja: `docs/pravila/lige.md`, »Vodenje s tablicami«.
- **Zaseden igralec** (V91, velja tudi za ekipna srečanja turnirjev): druga miza dobi prvo naslednjo tekmo,
  katere igralci ne igrajo na prvi; če take ni, počaka. Preverita vmesnik (`naslednjaIgra`) in strežnik
  (`IgreSrecanjaNaNapravi`). Začetek tekme gre na strežnik takoj, da je druga miza ne ponudi.
- Na napravi se vsaka sprememba **najprej zapiše v `localStorage`** (sinhrono), šele nato
  pošlje (`pomozno/naprava.ts`). Brez povezave tekma teče do konca; izid čaka na napravi
  in odide, ko je povezava nazaj, tudi po zaprtju in ponovnem odprtju strani.
- Druga naprava (zamenjava) dobi stanje s strežnika in nadaljuje z višjo različico; če
  strežnik ima višjo različico od naprave, naprava prevzame njegovo.
- **Potek velja za klic, v katerem je nastal** (24. 12. 2026). Tekma, preklicana in
  poklicana znova, ima na strežniku in na napravi še stari potek (tudi »ni prišel« in klic
  organizatorja). Pult takega ne kaže (`jeIzPrejsnjegaKlica`: potek je starejši od
  `poklicanaOb`), naprava pa sodnika vpraša: **Nadaljuj od 1 : 0** ali **Začni znova**;
  brez vpisanega izida začne znova sama. Premik na drugo mizo ni nov klic. Popravek izida, ki
  tekmo naslednjega kroga vrne med neodigrane, njen potek izbriše (`izbrisiPotek`): igrala
  bi jo druga igralca.
- **Potek gre na strežnik šele, ko naprava ve, kaj je na mizi**: po odprtju strani, vrnitvi na
  zaslon in izpadu povezave najprej vpraša za stanje (`uskljena` v `NapravaStran`). Strežnik
  klica v poteku ne preverja in bi starega sprejel kot potek novega klica. Izid (`konec`) ne
  čaka.
- **Vsaka zahteva naprave ima časovno mejo** (stanje 8 s, zapis 15 s). Slab signal povezave ne
  prekine, ampak jo pusti viseti, in brez meje je oddaja stala, dokler sodnik strani ni
  odprl znova.

### Konec tekme

- `konec` (odigrano ali predaja) gre skozi `TekmaStoritev.vnesiRezultatSodnika`: iste
  preverbe in posledice kot ročni vnos (napredovanje, rating, sprostitev mize). Odigrana
  tekma mora biti odločena; predaja zapiše delni izid in zmagovalca nasprotnika.
- **Oddaja** (24. 12. 2026): po »Podpiši in oddaj« naprava pokaže »Pošiljam izid …«, šele po
  neuspelem poskusu »Izid je shranjen na napravi.« s pojasnilom, da se pošlje sam. Gumb po izrisu
  800 ms ne sprejme dotika: dvojni dotik »Konec niza« je prej oddal tekmo, ne da bi jo
  sodnik pregledal. Isti premor teče po »Shrani popravek« na končani tekmi.
- Ponovljen `konec` iste naprave na že končani tekmi vrne uspeh; če je izid vpisal kdo
  drug (pult), je odgovor 409 in podatki ostanejo na napravi za organizatorja.
- **»Ni prišel« v dveh korakih (V84, lastnik 13. 12. 2026)**, samo posamična tekma in
  dvojice. Sodnik javi (`niPrisel`, `niPriselJavljen` = 1, `niPriselOb`) → pult: »pokliči ga
  še enkrat«, sodnik čaka. Pride → sodnik tapne »X je prišel« (polja se izbrišejo, tekma
  teče). Ne pride → »Še vedno ni prišel« (`niPriselJavljen` + 1) → pult dobi odločitev:
  **Pokliči še enkrat** ali **Brez boja** (`POST /turnirji/{id}/mize/{miza}/naprava/ni-prisel`,
  `KLIC` | `BREZ_BOJA`). Odločitev nosi ločen stolpec `potek_tekme.ponovni_klici`, ker je
  potek last naprave (različica) in bi si ga pult in naprava sicer prepisala: odločitev
  čaka, dokler `ponovni_klici < niPriselJavljen - 1` (`PotekDto.cakaOdlocitev`); `KLIC`
  nastavi `ponovni_klici = niPriselJavljen - 1`, naprava to vidi v `TekmaNapraveDto` in
  sodnik spet čaka. Ko naprava pošlje potek brez `niPrisel`, se `ponovni_klici` vrne na 0.
  `BREZ_BOJA` gre skozi `TekmaStoritev.vnesiRezultat` (`IzidTekme.BREZ_BOJA`, zmaga
  nasprotnik) in sprosti mizo; naprava na zaslonu čakanja pokaže »X zmaga brez boja«.
  Če je igralec medtem prišel (potek brez `niPrisel`), strežnik odločitev zavrne (409).
  Pri tekmi ekipnega srečanja ostane en korak: pult pokaže »ni prišel · uredi v
  zapisniku«. **Prihod** (lastnik 14. 12. 2026): ko potek, ki je imel `niPrisel`, pride
  brez njega in je tekma še na mizi, pult pokaže zeleno »X je prišel« pod mizo (isto
  mesto in oblika kot rdeče, 10 s, `prisliIgralci` v `pomozno/mize.ts`) z dvojnim piskom.
  Ob odprtju strani, ob brez boja (miza prosta) in pri tekmi, ki je še ni javil, nič.
- **Klic organizatorja** (lastnik 22. 12. 2026), vse tekme na napravi, tudi tekme ekipnega
  srečanja. Meni **Več** → »Pokliči organizatorja« → zaslon »Čakam na organizatorja« z uro,
  ki šteje čakanje, ter gumboma **Prekliči klic** in **Organizator je prišel**. Potek nosi
  `organizatorOb` (kdaj; čas gre v uro strežnika kot `niPriselOb`) in `organizatorPreklican`
  (zadnji klic je sodnik preklical); oboje je v JSON poteka, migracije ni. Časovnik (odmor,
  time-out) in začeti vpis niza ostaneta, po klicu se tekma nadaljuje, kjer je bila; klic
  tekme ne začne. Pult: rdeče »Pridi k mizi N« z minutami pod mizo in dvojni pisk; ob
  preklicu zeleno »Ni treba k mizi N« (10 s) in isti pisk; ob prihodu rdeče samo izgine
  (organizator je takrat pri mizi). Pisk šteje samo prehod »ni klica → klic«, ne časa klica:
  ta se ob vsakem pošiljanju naprave malo premakne (zamik ur). Brez povezave zaslon sodniku
  pove, da organizator klica še ne vidi. Pri ekipnem srečanju na dveh mizah so javljanja
  pod skupno enoto, številka mize je v naslovu (`JavljanjaPodMizo`).
- Kartoni po ITTF: rumeni = opomin (enkrat), rdeči 1. = +1 točka nasprotniku, 2. = +2,
  3. = poziv organizatorju. Pri štetju točk naprava kazen prišteje sama; pri vpisu niza
  (Listek) kazenskih točk ne prišteje nihče, sodnik jih upošteva v izidu, ki ga natipka,
  tretjega rdečega v okencih ni. Kartoni so zapisani v poteku, na izid ne vplivajo drugače.
- **Odvzem kartona, danega po pomoti** (lastnik 14. 12. 2026, štetje točk; na Listku so
  kartoni že od prej okenca, ki jih drugi tap odznači): tap na »Rumeni dan« → »Odvzemi
  rumeni karton?« (opomin se izbriše); okno rdečega ima »Odvzemi N. rdeči karton«.
  Kazenske točke se odštejejo **samo, če je niz, v katerem jih je karton dal, še v teku**
  (`rdeciVNizih` v `turnirko-naprava-tekme`: številka kartona → niz; samo na tej napravi,
  na strežnik ne gre; `kazenOdvzema`, `odvzemiRdeci`): v končanem nizu ostanejo v izidu
  (sodnik ga popravi s tapom na niz), na nadomestni napravi jih odvzem ne spremeni.
  Nikoli pod nič.

### Vmesnik

- **Povezava naprave** (`strani/NapravaPovezava.tsx`, prenova 13. 12. 2026): `/naprava` brez
  povezave in `/n/:koda` kažeta isti zaslon, vse na sredini, ležeče in pokončno (velikosti v
  `cqh`, ležeča tablica 640–800 px gre na en zaslon; pod 600 px višine ležeče gre tipkovnica v
  desni stolpec). Koda je 8 okenc v dveh četvericah s »–« vmes; **tipkovnica na zaslonu**
  (8 stolpcev, samo znaki kode iz `pomozno/kodaNaprave.ts`, Počisti, Briši; brez sistemske
  tipkovnice), fizična tipkovnica in lepljenje delujeta. Ob 8. znaku se poveže sama; napaka
  ostane pod okenci. `/n/:koda` ima kodo že v okencih. **Slikaj kodo QR**: kamera v strani
  (`BarcodeDetector`, `kodaIzQr` sprejme samo `/n/<koda>` ali golo kodo), zato deluje tudi v
  nameščeni aplikaciji Sodnik; brez podpore brskalnika (Firefox, namizni Chrome na Windows)
  gumba ni. Ura v kotu z utripajočim dvopičjem pove, da tablica ni zamrznjena. **Ura teče
  po uri strežnika in se izpiše v slovenskem času** (`pomozno/uraNaprave.ts`; lastnik
  14. 12. 2026: tablica je kazala 22:50 namesto 10:50, ker sta bila njena ura ali časovni
  pas napačna): pred povezavo zamik izračuna iz glave `Date` odgovora strežnika, po
  povezavi iz `casStreznika`; vedno `Europe/Ljubljana`, nikoli pas tablice.
- **Naprava** (`strani/NapravaStran.tsx`, `/naprava`, `/n/:koda`): predlog C »Koraki«
  (lastnik 29. 11. 2026) za povezavo, postavo in štetje točk. Tekma v načinu vpisa niza
  (privzeto) teče na enem zaslonu **Listek** (`strani/NapravaListek.tsx`, predlog 3a,
  8. 12. 2026): papirnat sodniški listek, vsak niz je vrstica, sodnik po **Konec N. niza**
  natipka točke obeh igralcev (`tipka`/`brisi`/`naprej` v `pomozno/naprava.ts`), odmor
  teče med vpisom (`odpriOdmor`, `vpisiNiz`), vpisan niz popravi s tapom nanj (popravek,
  ki tekmo odloči prej, odreže kasnejše nize). Predaja, »ni prišel«, klic
  organizatorja in način vpisa so v meniju **Več**. **Način si tablica zapomni** (lastnik 14. 12. 2026; `localStorage`
  `turnirko-naprava-nacin`, `zacetniNacin`): nova tekma začne v načinu, ki ga je sodnik
  nazadnje izbral (privzeto vpis niza); kadar sodi poraženec (`NapravaDto.Stanje.porazenecSodi`,
  nastavitev turnirja, pri skupnih mizah glavnega), vedno vpis niza in izbira se takrat ne
  zapomni. Črno sporočilo po kartonu ali odvzemu se zapre samo po 5 s (`SPOROCILO_MS`).
  `PotekDto.timeoutNiz1/2` hrani niz, v katerem je stran vzela time-out
  (pod T na listku; starejši zapisi ga nimajo, strežnik ga zavrže, če time-outa ni).
  Harness: `/dev/naprava-listek?stanje=…&naprava=…` (`dev/NapravaListekPosnetki.tsx`,
  15 stanj, dodatno `zreb`, `potrjeno`, `vec`, `ekipno`; postavitev izbere velikost okna).
  Igralec 1 vedno levo; ime nad klubom, brez črk A/B (lastnik 13. 12. 2026).
  **Pokončno** (vsebnik ≤ 640 px ALI pokončen, torej tudi pokončna tablica 800 × 1280;
  prenova 13. 12. 2026) je pod listkom »oder« z eno stvarjo faze na sredini: pred tekmo
  napotek, med ogrevanjem in time-outom velika ura, **po ogrevanju** (ob začetku 1. niza,
  lastnik: igralca se najprej ogrejeta, nato žrebata) **prvi servis** z **digitalnim
  žrebom** (žreb po ITTF določi, kdo izbira servis, sprejem ali stran, NE serviserja;
  sodnik nato tapne serviserja), med igro »N. niz se igra« s serviserjem niza in gumbom
  Zamenjaj, med vpisom vrstica »Servis N. niza« in tipkovnica 3 × 4, po koncu izid z
  besedo (predaja: »X preda tekmo« in oznaka PREDAJA pri nizih) in **neobvezna potrditev obeh igralcev** (lokalno
  stanje zaslona, sodnik sme oddati brez nje; na strežnik ne gre). Servis je samo opomnik:
  zapiše se enkrat kot `servisPrvi` (strežnik ga že hrani), v vsakem nizu ga naprava
  zamenja sama (`servisNiza`, `nastaviServisNiza`), na listku je modri kvadratek ob
  zunanjem robu celice. V glavi sta kategorija z delom (skupina · kolo) in »na N dobljene
  nize« (`naDobljeneNize`). Na nizkih zaslonih (≤ 900 px) se listek stisne, nizi skupaj
  zasedejo največ 190–220 px (tudi pri 7 nizih), da je tipkovnica cela. Tok »ni prišel«
  ima pokončno še staro vrstico z uro.
  **Kartona ob imenu** (`KartoniIgralca`): rumen in rdeč pokončen pravokotnik (nad tri
  rdeče s številom) ob imenu igralca, ki ju je prejel, na listku, pri štetju in na koncu.
  **Štetje točk** (način TOCKE, pokončna prenova 13. 12. 2026): velika ura na sredini
  (ogrevanje, time-out, odmor z izidom pravkar končanega niza), gumb koraka vedno spodaj
  čez vso širino. Po ogrevanju (»Konec ogrevanja«) ali brez njega je svoj korak **Kdo
  servira prvi?** z žrebom (`ServisZaslon`; pri štetju je serviser potreben, zato
  števci brez njega ne začnejo; izbira se zapiše šele z »Začni 1. niz«), ob 0 : 0 ga
  »Zamenjaj servis« popravi. Nad vsakim števcem je **veliko število dobljenih nizov** (črn
  pas, kdor vodi, zelen), pod števcema odigrani nizi; trak z izidom nizov je samo izven
  štetja in po prvem nizu. **Konec** je na sredini: »Zmaga X« ali »X preda tekmo«, nizi
  v stolpcu (vsak niz vrstica, dobljene točke krepko, spodaj nizi skupaj), neobvezna
  potrditev igralcev, »Podpiši in oddaj«; noga s kartoni in Več se na koncu ne kaže.
  **Pred tekmo** (pred ogrevanjem, lastnik 14. 12. 2026) je **Več desno zgoraj v glavi**
  (`np-glava__vec`: način vpisa, predaja, ni prišel; brez Ogrevanja), ker spodnje noge
  še ni in sodnik ni mogel javiti zamudnika; izbire načina na zaslonu ni več. Ko se
  tekma začne, je Več spet spodaj kot prej.
  Skupni deli (`PrviServis`, `IzbiraServisa`, `PotrditevIgralcev`, `KartoniIgralca`)
  so v `NapravaListek.tsx`, njihov slog je v osnovi (ne v pokončnem bloku), ker jih
  štetje kaže v obeh položajih. Harness: `&nacin=TOCKE`, stanji `servis` in `zreb` sta
  tekma po ogrevanju brez serviserja.
  **Ležeče** (vsebnik > 640 px in ležeč; prenova 13. 12. 2026, ker je bila ležeča tablica
  pri pravi višini ~960 × 500–600 neuporabna): ista vsebina kot pokončno, druga
  razporeditev, mere po višini (`cqh`), da gre vse na zaslon od ~480 px višine naprej.
  **Listek** je pokončni zaslon v dveh stolpcih: levo listek (time-out in kartoni po dva v
  vrsti), desno isti oder kot pokončno (med vpisom tipkovnica 3 × 4 šele po »Konec N.
  niza«; prejšnjega stalnega desnega stolpca s tipkovnico ni več). **Štetje točk** je
  semafor v treh stolpcih: vsak igralec ima svoj stolpec (ime, nizi, števec, −1 točka,
  pod njim time-out in kartona), na sredini niz, odigrani nizi, Konec niza in Več; noge
  med štetjem ni (`np-c__noga--stetje`). Ura (ogrevanje, time-out, odmor) in žreb
  servisa: vsebina na sredini, gumb koraka **pod njo čez vso širino** kot pokončno (lastnik
  14. 12. 2026; prej vsebina levo, gumb desno), izid nizov v eni vrsti, noga nižja. Pred tekmo igralca levo, način in gumba
  desno; konec izid levo, potrditev in oddaja desno (`np-konec__levo`/`__desno`, pokončno
  `display: contents`). Slog je v razdelku »Naprava mize: ležeči položaj« v `slog.css`.
  Ogrevanje (2 min) je začetek igre, sicer prvi vpis. Time-out 1 min enkrat na stran. Ob
  izteku časovnika zvok in vibriranje (zvok se odklene ob prvem dotiku), ob novi tekmi
  dvojni pisk. Wake Lock drži zaslon prižgan. **Baterija (lastnik 22. 12. 2026: prva
  tablica je zdržala 8 ur, več kot pol porabe je bil procesor):** zaslon naprave je prižgan
  ves dan, zato med čakanjem ne sme ničesar delati zaman. Zvok med piskoma spi
  (`AudioContext.suspend` v `pomozno/casovnikNaprave.ts`), ura se izriše enkrat na sekundo
  točno ob spremembi (`useTik` z začetkom štetja), **neskončnih animacij CSS na zaslonih
  naprave ni** (utripajoče pike so silile ~45 izrisov na sekundo; zdaj jih prižiga ura).
  Slog: razdelek »Naprava mize« v
  `slog.css` (`np-*`; kartona v svoji barvi sta izjema od DESIGN.md, potrdil lastnik).
- **Zaslon čakanja** (`CakaZaslon` v `NapravaStran.tsx`, prenova 14. 12. 2026; od
  oddane tekme do klica nove). Odločitve lastnika: zaslon je za **sodnika, ki ostane pri
  mizi**. Glava: ime turnirja, ura (po strežniku), ob njej baterija tablice (spodaj),
  stanje povezave. **Ležeče** velika
  številka mize v stolpcu levo (pod njo »Čakam na naslednjo tekmo« s tremi pikami, ki se
  prižigajo in ugašajo, da je videti živ, in »Prosta N min«),
  desno **listek zadnje tekme**; **pokončno** miza v pasu na vrhu, listek pod njo. Listek
  je sodniški listek: vrstica na igralca (ime, priimek, klub, **samo kartoni**, brez
  time-outa), stolpec na niz (dobljen krepko, izgubljen bledo), zadnji stolpec nizi;
  zmagovalec ima zeleno črto ob imenu; nad tabelo kategorija · del in »Vpisano ob HH:MM«,
  pod njo predaja ali brez boja, trajanje tekme in »Izid lahko popravi samo organizator«.
  Po ekipnem srečanju **samo izid ekip** (brez tekem srečanja). Spodaj modri pas
  »X, ostani pri mizi: sodiš naslednjo tekmo«, ko po pravilu »poraženec sodi« poraženec res
  čaka na sojenje na tej mizi (`NapravaDto.Stanje.sodnikNaslednje` iz
  `MizeStoritev.prostaMiza`, isti izračun `PredlogTekem` kot pult); sicer pasu ni.
  `prostaOdMs` = konec zadnje tekme na mizi danes. **Predvidene naslednje tekme ni**: tablica
  pokaže tekmo šele, ko jo organizator pokliče. Točke nizov so uradne (tabela `niz`, tudi po
  popravku), kartoni in začetek pa s poteka naprave (`NapravaDto.Zadnja`). **Priprava
  tablice** je na zaslonu samo, dokler miza danes še ni imela tekme (`zadnja === null`);
  potem je skrita za **dolgim pritiskom (2 s) na številko mize** (lastnik 14. 12. 2026:
  zeleno polje z gumbom je sodnika vabilo k tapkanju, ko naj bi samo čakal). Harness:
  stanja `caka`, `caka-predaja`, `caka-brez-boja`, `caka-ekipno`, `caka-prazno`,
  `caka-brskalnik`.
- **Odstotek baterije (V87, lastnik 23. 12. 2026)**: sodnik ga vidi na zaslonu čakanja ob
  uri (aplikacija čez cel zaslon skrije vrstico stanja Androida), organizator v oknu
  **Naprave** pri vsaki mizi. Podatek da brskalnik (`navigator.getBattery`,
  `pomozno/baterijaNaprave.ts`): Chrome na Androidu prek HTTPS; Firefox in iPhone ga ne
  poznata, tedaj se nikjer ne izpiše nič. Naprava ga pošlje z vsakim `/naprava/stanje`
  (na 3 s, tudi med tekmo); `naprava_mize.baterija` in `polni_se`, sporočilo brez podatka
  zadnjega ne pobriše. Naprava, ki se ne oglaša, kaže »Baterija nazadnje N %« (najbrž se je
  izpraznila). Do 20 % brez polnilnika je izpis rdeč (`BATERIJA_NIZKA`: pri izmerjenih
  12 % na uro slaba ura in pol). Na tlorisu je ni. Harness: `&baterija=64&polni=1`.
- **Preizkus sojenja (lastnik 27. 12. 2026)**: po videu za sodnike naj sodnik na sami tablici
  odsodi izmišljeno tekmo. Gumb **Preizkusi sojenje** je na zaslonu čakanja samo, dokler
  miza danes še ni imela tekme (isto pravilo kot Priprava tablice). Tekma teče na **istih
  zaslonih kot prava** (Listek in štetje točk), brez vodenja in seznama nalog, s pravimi
  časi; črn pas čez vrh ves čas pove »Preizkus · nič se ne vpiše« in nosi **Končaj preizkus**
  (levo, ker je desno tik pod njim gumb Več). Preizkus živi **samo v pomnilniku strani**
  (`pomozno/preizkusSojenja.ts`, zasloni `strani/NapravaPreizkus.tsx`): nikoli v
  `localStorage`, nikoli na strežnik, organizator ga na Mizah ne vidi, in način vpisa,
  izbran v njem, se ne zapomni. Prava tekma ima prednost: ob klicu na mizo se preizkus zapre
  sam, tablica zapiska in pokaže pravo tekmo s sporočilom. Pri »ni prišel« organizatorja
  nadomesti tablica (po 5 s: prvič ga »pokliče še enkrat«, drugič brez boja). Po oddaji
  zaslon pove, da izid ni nikamor vpisan, in ponudi **Preizkusi še enkrat** ali **Končaj
  preizkus**. Samo posamična tekma; ekipnega srečanja preizkus nima. Nova funkcija na zaslonih
  tekme mora delovati tudi v preizkusu (`vPreizkusu` v `NapravaStran.tsx`), brez pošiljanja.
  Harness: `stanje=preizkus`, z `&ura=1` teče ura.
- **Nizek telefon** (vsebnik ≤ 640 × 800 px; brskalnik z naslovno vrstico ali pas preizkusa):
  zaslon obdrži najmanjšo višino in se premakne s prstom, gumba Listka ostaneta na dnu
  vidna, med vpisom niza se listek stisne ter skrije time-out in kartone, da je cela
  tipkovnica dosegljiva (27. 12. 2026; prej so se deli prekrivali tudi v pravi tekmi).
- **Stran Mize**: stikalo **Naprave na mizah** v Uredi dvorano, gumb **Naprave** (okno
  `OknoNaprav` s QR naslova `/n/<koda>` in kodo za ročni vpis), na tlorisu stanje naprave
  (»Brez naprave«, »Naprava brez povezave« po 30 s brez stika, »Koda čaka«) in potek
  tekme (`PotekNaMizi`). Z napravami so mize večje (`.mize__mreza--naprave`: kolikor
  jih gre po 232 px, miza 104 px), stanje naprave ima pod mizo svojo vrstico stalne višine
  v eni vrstici (prej je v vrhu enote premikalo mize), kartoni stojijo kot ploščica ob
  imenu igralca na mizi (`KartonPloscica`, rdeči s številom, če jih je več), »ni prišel«
  je okvir pod mizo zunaj klikljive enote (`NiPriselNaMizi`). Okno **Naprave**: levo koda
  in seznam miz, desno navodila v dveh oštevilčenih sklopih (»Kako deluje«, »Priprava
  tablice · enkrat«). V oknu klica je kljukica tiska privzeto vklopljena za mizo brez
  naprave (dokler je organizator ne spremeni).
- **Zvoka strani Mize (lastnik 13. 12. 2026)** se morata razlikovati: **gong razglasa**
  (659 → 523 Hz, izzveni, dvakrat) = miza se je sprostila (`sprosceneMize`); **kratek dvojni
  pisk** (880 Hz, prej zvok proste mize) = novo opozorilo naprave (`novaOpozorila` v
  `pomozno/mize.ts`): vsako javljanje »ni prišel« (`niPriselJavljen` naraste, tudi pri tekmi
  ekipnega srečanja, ključ = tekma + oznaka), vsak prihod javljenega igralca (zeleno »X je
  prišel«), klic organizatorja in njegov preklic ter vsak rdeči karton od tretjega naprej. Vsako
  javljanje zapiska enkrat, brez ponavljanja; ob odprtju strani nič. Oba zvoka veljata za
  isto stikalo; če prideta hkrati, gong zazveni 0,8 s za piskom.
- **Gledalec**: `GET /api/v1/turnirji/{id}/v-zivo` (javno, brez kartonov in
  časovnikov; strežnik ga za vse gledalce izračuna enkrat na 2 s, brskalnik ga sme hraniti
  še 3 s), zavihek `ZdajNaMizah` na strani turnirja (namizje in telefon) in izid v živo
  v `TekmeSeznam` in `TekmaKartica` (kontekst `VZivoKontekst` na strani dogodka).
- **Zavihek »Zdaj na mizah« (predaja `design_handoff_zdaj_na_mizah`, 26. 12. 2026, DESIGN.md
  5n)** stoji pod dogodki in je ob vsakem obisku zaprt; odprt kaže dvorano z vsemi mizami
  (`Dvorana`), dotik mizo poveča v semafor (`VelikaMiza`). Pravila so v
  `pomozno/zdajNaMizah.ts`. Tekma na listku nikoli ne dobi `igraSe`, zato je »na mizo!«
  (zelena) samo prvih `MEJA_POKLICANE_MIN` = 5 minut po klicu, potem »brez izida« (modra).
  Minute računa strežnik (`minutOdKlica`), ker ura klica v brskalniku ni zanesljiva. Nova
  točka se samo zamenja, brez animacije (odločitev lastnika).
- **Mize dvorane za gledalca**: `GET /api/v1/turnirji/{id}/dvorana` (javno, predpomnjen kot
  `v-zivo`, vprašan samo pri odprtem zavihku) vrne število miz, izklopljene in tiste, na
  katerih igra drug turnir skupnih miz: **samo številke**, brez imen in podatkov drugega
  turnirja. Poti ne daj pod `/mize/**`, ta je samo za organizatorja.
- Še ni: prikaz poteka na telefonski različici strani Mize, lokalni strežnik v dvorani brez
  interneta.

### Ekipno srečanje na napravi (V82, lastnik 7. 12. 2026)

- Naprava mize, na katero (ali na drugo mizo) je poklicana ekipna tekma turnirja, dobi v
  stanju `srecanje` (`NapravaDto.Srecanje`). Stran 1 je domača ekipa srečanja (prva
  prijava tekme), kot pri `zakljuciEkipnoTekmo`.
- **Postava**: brez postave naprava pokaže izbiro (mesta po formatu, kader obeh ekip, par
  za dvojice, kjer ga format izbira). `POST /naprava/postava` velja **samo, ko postave
  še ni** (organizatorjeve ali druge mize ne prepiše); gre po isti poti kot organizator
  (`SrecanjeStoritev.nastaviPostavoNaprave`: iste preverbe, ustvari tekme srečanja).
  Potrebuje povezavo.
- **Tekme srečanja** vodi naprava po vrsti, vsako z istimi koraki kot posamično tekmo;
  potek je v `potek_tekme_srecanja` (V82) s svojo različico, zahteve nosijo
  `idTekmeSrecanja`. Konec gre po `SrecanjeStoritev.vnesiRezultatNaprave` (velja takoj;
  prag zmag, neodigrane tekme, konec ekipne tekme v mreži in sprostitev mize kot pri
  organizatorju). Predaja: zmaga nasprotne ekipe, nizi pripisani brez točk (kot w.o.).
- **Dve mizi**: tekmo vodi miza, katere naprava jo je začela (prvi potek, pod zaklepom
  turnirja); druga miza je ne more prevzeti (409 »To tekmo vodi miza N«), vzame naslednjo
  prosto (`naslednjaIgra`). Nadomestna naprava iste mize nadaljuje.
- **Kartoni** po ITTF veljajo za celo ekipno srečanje: pregled srečanja in zaslon pred
  tekmo pokažeta kartone iz prejšnjih tekem istih igralcev (po priimku, vsak igralec enkrat
  z najtežjim kartonom). Ko naprava začne naslednjo tekmo istih igralcev, jih vpiše v
  njen potek (`prenesiKartone`), zato so na Listku že označeni; strežnik kartonov med
  tekmami ne prenaša.
- Pult: pri ekipni tekmi `TekmaMizeDto.ekipnoNaMizah` (dobljene tekme, tekme v teku z
  mizo in potekom). Gledalec: `VZivo.dobljene1/2` in `igre` (priimki, nizi, točke).

### Zaklep tablice (V82, lastnik 7. 12. 2026)

- Zahteva lastnika: sodniku mora biti oteženo, da bi po pomoti zaprl Turnirko ali šel
  med tekmo drugam. Tablice so **Android**; izbrano »aplikacija + sistem«.
- **Sistem**: Androidovo pripenjanje zaslona s PIN-om (organizator ga vklopi enkrat na
  tablici). Spletna stran ga ne more vklopiti ne preveriti; vodi ga okno **Priprava
  tablice** na napravi (zaslon čakanja pred prvo tekmo, pozneje dolg pritisk na številko
  mize) in pomoč.
- **Aplikacija** (`pomozno/zaklepNaprave.ts`): na `/naprava` in `/n/…` brskalnik dobi
  `/manifest-naprava.json` (»Turnirko sodnik«, `display: fullscreen`, `start_url`
  `/naprava?aplikacija=1`, `id` `/naprava`) in viewport brez povečave. Nameščena
  aplikacija deli `localStorage` s Chromom, zato je ni treba povezati znova.
- Na strani naprave: past za Nazaj (zapis v zgodovini se doda ob dotiku, ker Chrome
  zapise brez dotika preskoči), `overscroll-behavior: none` (brez osvežitve s potegom),
  `touch-action: manipulation`, brez dolgega pritiska in označevanja (razen vnosnega
  polja kode), `beforeunload` v brskalniku.
- **Poročanje**: naprava ob vsakem vprašanju pošlje `prikaz` (`CEL_ZASLON`,
  `APLIKACIJA`, `BRSKALNIK`) in `vidna`; ob skritju strani takoj `vidna: false`
  (`fetch` s `keepalive`). `naprava_mize.prikaz` in `skrita_ob` (V82). Tloris:
  **Turnirko ni na zaslonu · čas** (rdeče, ima prednost pred »brez povezave«), **Naprava
  v brskalniku (ni zaklenjena)**.
