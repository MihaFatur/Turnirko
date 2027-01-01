# Pravila: pomoč za organizatorje

> Gumbi »?« ob funkcijah, oblaček, predal »Preberi več«, stran `/pomoc`, vsebina navodil, narisani prikazi in izobraževalni videi.
> Nastalo 16.–19. 11. 2026 po naročilu lastnika.

- **Kdo vidi:** samo potrjen organizator in admin (`PomocKontekst.vidna`).
  Gledalec ne vidi ne gumbov ne strani (`/pomoc` je za `SamoUrejevalec`).
  Poglavje »Administracija« (`samoAdmin`) vidi samo admin; organizatorjev
  članek nanj ne sme kazati (varuje test).
- **Vsebina je v kodi, ne v bazi** (odločitev lastnika): `vmesnik/src/pomoc/vsebina/*.ts`,
  en članek = `Clanek` z bloki (`tipi.ts`). Besedilo pozna `**krepko**` (ime gumba,
  kot ga organizator vidi) in `[besedilo](clanek#razdelek)`.
  **Ko spremeniš funkcijo organizatorja, popravi tudi njen članek** — ime gumba,
  korake in pravilo. Zastarela navodila so slabša od nobenih.
- **Nagovor brez spola** (dogovor z lastnikom, zapisan 29. 12. 2026): vmesnik in
  navodila organizatorja tikajo in ne predpostavljajo spola. Ne »si natisnil«,
  »razvrstiš sam« ali »če še nisi vpisal«, ampak »je natisnjenih«, »razvrstiš
  ročno«, »če še ni vpisana«. »Sam« ostane, kadar pomeni stvar (»izid se vpiše
  sam«). Enako velja za sporočila zaledja, ki jih organizator vidi v vmesniku.
- **Gumb »?«:** `<Namig clanek="…" razdelek="…" />`. Kratko besedilo oblačka je
  `kratko` razdelka (če ga ima), sicer članka; `shemaNamiga` doda majhen prikaz.
  »Preberi več« odpre predal na tistem razdelku. Gumb ne sme stati v `<label>`:
  za polje obrazca uporabi `OznakaZNamigom` (glej DESIGN.md 5j). Na strani za tisk
  ga nosi `ZrebOkvir` prek lastnosti `pomoc`.
- **Oblaček** ima tri dele: glava (»Zapri«) in noga (»Preberi več«) stojita, drsi
  samo `__telo` med njima. Noge ne vračaj v telo (`position: sticky` na dnu):
  tam je gumb prekril prikaz. Lego na namizju izbere čista funkcija
  `pomoc/legaNamiga.ts` (test): cel pod gumbom, cel nad njim, sicer **ob gumbu**,
  kjer ima vso višino okna; pri 1280 × 720 je tako cel tudi v oknih »Nov dogodek«,
  »Popravek rezultata« in »Potrditev popravka«. Vsebina drsi šele, ko je okno nižje
  od oblačka, in na nizkem telefonu (spodnji list do 80 % višine).
- **Escape lovi ponudnik v fazi zajema**, zato zapre najprej oblaček, nato predal,
  modalno okno pod njima pa ostane odprto. Oblaček in predal sta portala v `body`
  in ustavita širjenje klikov po drevesu Reacta (sicer bi klik v oblaček sprožil
  vrstico ali okno, v katerem gumb stoji).
- **Prikazi** (`pomoc/sheme/`) so komponente; ključ doda `sheme/kljuci.ts`, register
  `sheme/index.tsx` (tip Record zahteva prikaz za vsak ključ). Vsi prikazi na enem
  mestu: `/dev/pomoc-sheme` (samo razvoj), v širini predala in oblačka.
- **Test celovitosti** `pomoc/pomoc.test.ts`: vsaka povezava, razdelek in
  »Povezano« obstaja; vsak `<Namig>` in `pomoc="…"` v kodi kaže na obstoječ članek
  in razdelek; iskanje najde brez šumnikov in vodi v razdelek.
- **Iskanje** (`pomoc/iskanje.ts`) uporablja pravilo iskalnikov igralcev (brez
  šumnikov, besede v poljubnem vrstnem redu); teže: naslov 10, ključne besede 7,
  naslov razdelka 6, povzetki 4, telo 1. Izraze, ki jih v besedilu ni (»seed«,
  »bye«, »walkover«), dodaj v `kljucne`.

## Izobraževalni videi

> Uvod »Cel turnir v petih minutah« in 12 kratkih videov za organizatorje, na YouTubu in
> vgrajeni v Turnirko. Nastalo 29. 12. 2026 po naročilu lastnika. Filmi in njihova besedila
> so v mapi `izobrazevalni-video` zunaj repozitorija.

- **Video objaviš z vpisom oznake** v `vmesnik/src/pomoc/videi.json`, polje
  `youtubeId`: 11 znakov za `watch?v=` oziroma `youtu.be/` v naslovu videa. Vse drugo
  (stran, članki, povabilo, e-pošta, Pogoji) se pokaže samo. Napačno oznako ustavi
  `videi.test.ts`. Vpis je sprememba kode in gre v produkcijo po običajni poti prek testa.
  Objavljenega posnetka YouTube ne zamenja: popravljen film dobi novo oznako. Če se
  spremeni dolžina, popravi še `dolzina`.
- **Brez oznake o videu ni sledu**, tudi v e-pošti in Pogojih ne. Besedilo članka zato na
  video nikoli ne kaže (»kot vidiš v videu«).
- **Kje se pokažejo:**
  - `/pomoc`, razdelek »Videi« nad vodiči (`VideiPomoci`): uvod je naslovnica čez vso
    širino, pod njim videi 1–7 »Osnovna pot, po vrsti« in 8–12 »Po potrebi«.
  - V članku blok `{ tip: 'video', video: 4 }`, na strani in v predalu. Stoji prvi v
    članku ali takoj za naslovom razdelka; administratorjevi članki ga nimajo. Oboje in da
    je vsak video v vsaj enem članku, varuje `pomoc.test.ts`.
  - Nadzorna plošča organizatorja brez tekmovanj (`vloge-in-dostopi.md`).
  - E-pošta ob potrditvi organizatorja (`racuni-in-registracija.md`). Zaledje bere isto
    datoteko: gradnja jo prenese med vire (`pom.xml`, `vlozi-videe`), povezavo sestavi
    `posta/UvodniVideo`.
- **Video 10 »Branje listkov s fotografije« vidi samo, kdor funkcijo ima**
  (`useBranjeListkovNaVoljo`): na strani Pomoč, v članku in v iskanju.
- **Iskanje po pomoči** na »video«, »videi« ali »posnetek« vrne članke z videom, »video
  žreb« pravega (`iskanje.ts`). Pri drugih iskanjih videi molčijo, da naslov videa ne
  izrine razlage iz odlomka.
- **YouTube se naloži šele s klikom na »Predvajaj«** (`VideoPredvajalnik.tsx`), z naslova
  `www.youtube-nocookie.com`; pred klikom gre h Googlu nič, tudi sličica ne. Naslovnica je
  zato narisana (DESIGN.md 5o). Samodejnega nalaganja ne dodajaj: Pogoji (točki 2.5 in 2.6)
  obljubljajo klik. Izmerjeno 29. 12. 2026: predvajalnik piškotkov ne nastavi, zapiše pa
  svoje podatke v lokalno shrambo.
- **Okvir mora imeti `referrerPolicy="strict-origin-when-cross-origin"`.** Strežnik pošilja
  `Referrer-Policy: same-origin` (`Caddyfile`), brez naslova strani pa YouTube javi
  »Napaka 153«. Glave strežnika zaradi videa ne spreminjaj. Če stran kdaj dobi glavo CSP,
  mora ta dovoliti `frame-src https://www.youtube-nocookie.com`.
- **Naenkrat teče en sam video** v vsej aplikaciji; klik na drugega zapre prvega.
- **Zasuk telefona videa ne sme zapreti.** Zato ima vsebina strani Pomoč na telefonu in
  namizju isto mesto v drevesu (`PomocStran.tsx`; drži `PomocStran.test.tsx`). Nadzorna
  plošča ima drevesi dve: na tablici zasuk čez 1024 px uvod vrne na naslovnico.
- **Ko se zaslon iz videa bistveno spremeni**, je zastarel tudi video: povej lastniku.
