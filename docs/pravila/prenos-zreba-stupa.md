# Pravila: prenos žreba iz Stupe

> Turnir NTZS, ki se vodi v Turnirku: uradni žreb iz Stupe, prepis izidov v Stupo.
> Odločitve lastnika 22. 12. 2026, V85.

- **Uradni žreb je Stupin, turnir teče v Turnirku.** »Prenesi žreb iz
  Stupe« v predalu »Uredi turnir« (samo `ADMIN`, `PrenosZrebaOkno`, pot
  `/api/v1/uvoz/stupa/turnirji/{id}/prenos`) prenese kategorije, prijave,
  nosilce in skupine, z drugim klikom pa izločilni del. Proži se samo s klikom.
- **Povezava ni uvoz.** Tabele `stupa_*` so ločene od `zunanja_povezava`: tam
  povezava pomeni »uvoženo, samo za branje« in ponovni uvoz vsebino prepiše.
  Dogodek Stupe, ki se vodi v Turnirku, `/uvoz` zavrne
  (`UvozStupeStoritev.preveriNiVoden`); po turnirju ostane Turnirkov zapis.
- **Vsaka kategorija je vse ali nič, v svoji transakciji** (`PrenosZrebaStoritev`).
  Predogled je prenos, ki se na koncu razveljavi, zato okno pokaže natanko
  tisto, kar bi se zapisalo. Prenos teče nad posnetkom iz predogleda. Po zapisu
  se žreb prebere nazaj in primerja s Stupo; razlika kategorijo razveljavi.
- **Kola, mesta v skupini in vrstni red igralcev v tekmi so Stupini**, da se
  listki in prepis ujemajo z njenim zaslonom.
- **Ponovni prenos do prve tekme.** Spremenjen žreb nadomesti starega, dokler se
  ta del (skupine oz. mreža) ni začel; potem je `ZAKLENJENO`. Kdor je prijavljen
  v Turnirku, v uradnem žrebu pa ga ni, se odjavi.
- **Izenačene razvrsti zveza** (`prijava.uradno_mesto`). Turnirko loči po
  razliki, Stupa po količniku; uradna mreža stoji na uradnem vrstnem redu, zato
  ta prevlada (`RazvrstitevStoritev`). Kadar se razlikuje od izračuna, vmesnik to
  pove (`VrstniRedZveze`). TOP in vsak z vsakim drugega dela nimata: vrstni red
  prinese ponovni prenos po koncu (`VRSTNI_RED`). V finalnih skupinah za mesta
  izenačene razvrsti Turnirko.
  Uradni red velja **samo za izide, iz katerih je nastal** (24. 12. 2026; prej je
  po popravku zmagovalca lestvica ostala stara in napredoval je napačni):
  - popravek zmagovalca ali nizov ga pobriše vsej skupini
    (`PoslediceIzidaStoritev.razveljaviUradniRed`), popravek samo točk ne;
  - prenos ga zapiše le, ko so vsi izidi skupine enaki kot v Stupi (sicer
    opozorilo z naštetimi razlikami); zato ga po popravku na obeh straneh ponovni
    prenos vrne, tudi ko je mreža že zaklenjena;
  - nikoli ne nasprotuje zmagam (`nasprotujeZmagam`): igralca z manj zmagami ne
    postavi pred igralca z več. Izjema je poraz brez boja, predaja ali
    diskvalifikacija nižje uvrščenega, ker zanj zveza ne da točke. Red, ki
    nasprotuje, se ne zapiše, prenos opozori, mesta v skupini pa se vrnejo na
    izračun;
  - skupina, v kateri so v Stupi drugi igralci kot v Turnirku (zamenjava po
    začetku), uradnega reda ne dobi.
- **Mreža čaka na izide skupin.** Izide, ki jih Stupa ima, Turnirko pa ne, admin
  prevzame s kljukico (`prevzemiIzide`); šteti so za vpisane. Različen izid je
  opozorilo, ne ovira.
- **Skrite tekme vira.** Stupa tekme izločilnega dela šteje, še preden jih
  pokaže (`total_count` > število vrnjenih; OT Celje 66 od 90). Uvoz tak posnetek
  zavrne kot nepopoln, prenos žreba (`posnemiZreb`) in preverba prepisa ne.
- **Datum rojstva pride iz seznama skupin** (`ZnaneOsebeStupe.izSkupin`). V
  seznamu prijav ga Stupa od jeseni 2026 ne vrača več, zato čisto izločilna
  kategorija (dvojice) za novega igralca vpraša.
- **Računalniški žreb je na povezani kategoriji zavrnjen** (`preveriRacunalniski`),
  ročni vpis ostane rezerva, če Stupa ne dela.
- **Prepis v Stupo** (`/turnirji/{id}/prepis-stupa`, admin in organizator
  turnirja, `PrepisStupaStoritev`): končane tekme v Stupinem vrstnem redu s
  točkami po nizih. Kljukica velja za **izid** (`stupa_tekma.vpisan_izid`):
  popravljena tekma se sama vrne na seznam. »Preveri v Stupi« enake izide
  odkljuka, drugačne izpiše. V Stupo Turnirko nikoli ne piše.
- **Ne podpira**: ekipnih tekmovanj, dvojic v skupinah, tolažilnih mrež in ene
  same skupine z izločilnim delom. Kategorija dobi zadržek, druge se prenesejo.
- **Testi**: `PrenosZrebaTest` nad posnetkoma `stupa/257-zreb` in `257-konec`.
  Repozitorij je javen, zato so imena, licence in datumi v njiju izmišljeni.
