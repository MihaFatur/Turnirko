/* Tipizirane funkcije za vsako koncno tocko zaledja - ena skupina na vir.
   Strani nikoli ne klicejo fetch neposredno, ampak samo te funkcije. */

import { api } from './odjemalec'
import type {
  AnonimizacijaIgralcaDto,
  BranjaTurnirjaDto,
  BranjeListkaDto,
  BranjeZapisnikaDto,
  NatisZapisnikaDto,
  OblikaZapisnikaBralnika,
  ZapisZapisnikaVnos,
  KlicTekmeVnos,
  KodeListkovDto,
  MizeTurnirjaDto,
  NapravaKodaDto,
  NapravaPovezanaDto,
  NapravaStanjeDto,
  NastavitveMizVnos,
  OsebaMizeDto,
  PotekDto,
  TekmaVZivoDto,
  TurnirMizDto,
  MeritevBranjaDto,
  MrezeStevkDto,
  NapakeMrezeDto,
  PotrditevBranjaVnos,
  SodniskaPotrditev,
  SodnikPoslanoDto,
  SodniskoBranjeDto,
  StanjeBranjaListkovDto,
  StanjeNaboraDto,
  SeznamVadnicDto,
  VadnicaDto,
  VadnicaPodrobnoDto,
  IzlocilniPredlogDto,
  RocniClanVnos,
  SkupinePredlogDto,
  SvNastavitveVnos,
  SvPredlogDto,
  SvSkupineVnos,
  SvZrebPredlogDto,
  CiklusPlacila,
  DogodekDto,
  DogodekVnos,
  DodatnoKoloDto,
  DostopTekmovanjaDto,
  DomovIgralecDto,
  DruzinaAdmin,
  DruzinaPregled,
  DruzinskaPovezava,
  KoledarPovezavaDto,
  PodporaKlubaDto,
  DomovLigaDto,
  DomovTurnirDto,
  ObvestilaDto,
  DvobojDto,
  DvoranaDto,
  EkipaDto,
  EkipaImeVnos,
  EkipaVnos,
  DvojnikIgralcaDto,
  ZdruzitevIgralcevDto,
  IgralecDto,
  IgralecPodrobenDto,
  IgralecVnos,
  IzidUvozaDto,
  KaderIgralecDto,
  KaderVnos,
  KodaPopustaDto,
  KodaPopustaUrediVnos,
  KodaPopustaVnos,
  KlubDto,
  KlubVnos,
  KoledarVnosDto,
  KoncnicaDto,
  KvalifikacijePredlogDto,
  KvalifikacijeVnos,
  KrajDto,
  KrajVnos,
  LestvicaDvojiceDto,
  LestvicaEkipeDto,
  LestvicaIgralcaDto,
  LestvicaIgralcaLigeDto,
  LigaDto,
  LigaVnos,
  MenjavaVnos,
  MrezaDto,
  NacinPopravka,
  NakljucniParDto,
  NapovedTekmeDto,
  IzracunTekmeDto,
  PravilaRatingaDto,
  PrviDanNovincaDto,
  RavenTekmovanja,
  NarocninaCiklusVnos,
  NarocninaDto,
  NarocninaObnovaVnos,
  NarocninaPaketVnos,
  NeaktivnostPorociloDto,
  OrganizatorPregledDto,
  Paket,
  ParRazporedaDto,
  PodobenIgralecDto,
  PodobenIgralecPodrobenDto,
  PodobniVnos,
  PopravekPredogledDto,
  PreveriKodoVnos,
  PreverjenaKodaDto,
  PreracunPorociloDto,
  PostavaVnos,
  PostavkaZanimivosti,
  PredogledUvozaDto,
  PredogledZapisaDto,
  PredogledZapisaVnos,
  PrehodiVnos,
  SamodejniUvozDto,
  SezonaUvozaDto,
  PrijavaDto,
  ProfilDto,
  ProfilZasebnoDto,
  NadgradnjaVnos,
  NamenKode,
  NovoGesloVnos,
  PlacanaRegistracijaVnos,
  PlacilnaSejaDto,
  PlaciloRegistracijeDto,
  PotrditevKodeVnos,
  PotrditevOdgovorDto,
  PremiumDokazDto,
  RacunIgralcaDto,
  RegistracijaOdgovorDto,
  RegistracijaVnos,
  RocniRazporedVnos,
  MojaProfilnaSlikaDto,
  PokroviteljDto,
  PokroviteljVnos,
  ProfilnaSlikaPregledDto,
  SlikaDto,
  SlikaIgralcaDto,
  SpremembaGeslaVnos,
  SpremembaPaketaDto,
  SrecanjeDto,
  SrecanjePodrobnoDto,
  StatistikaTekmovanjaDto,
  TekmaDto,
  TekmaIgralcaLigeDto,
  TekmaSrecanjaDto,
  TerminiVnos,
  TurnirDto,
  TurnirVnos,
  UporabnikDto,
  UvozDogodekDto,
  UvozZagonDto,
  UvozZahtevaDto,
  VnosRezultata,
  VnosRezultataSrecanja,
  ZadnjaTekmaDto,
  ZanimivostiNastavitveDto,
  PovezavaStupeDto,
  PrenosZrebaDto,
  PrenosZrebaZahteva,
  PrepisStupaDto,
  PreverbaPrepisa,
  StranEkipe,
  StanjeOsnutka,
  VrstaKlica,
  PovzetekVeceraDto,
  VecerDto,
  KandidatVeceraDto,
  SrecanjeVeceraPodrobnoDto,
  NacinTablic,
  DejanjeVeceraVnos,
  SrecanjeVZivoDto,
} from './tipi'

export const turnirjiApi = {
  seznam: () => api.vrni<TurnirDto[]>('/turnirji'),
  najdi: (id: number) => api.vrni<TurnirDto>(`/turnirji/${id}`),
  dogodki: (id: number) => api.vrni<DogodekDto[]>(`/turnirji/${id}/dogodki`),
  ustvari: (vnos: TurnirVnos) => api.objavi<TurnirDto>('/turnirji', vnos),
  /* Popravek v pripravi; strežnik ga zavrne, ko je zreb že narejen ali je turnir uvožen. */
  uredi: (id: number, vnos: TurnirVnos) => api.posodobi<TurnirDto>(`/turnirji/${id}`, vnos),
  dodajDogodek: (id: number, vnos: DogodekVnos) =>
    api.objavi<DogodekDto>(`/turnirji/${id}/dogodki`, vnos),
  zakljuci: (id: number) => api.objavi<TurnirDto>(`/turnirji/${id}/zakljuci`),
  /* Zavihek »Zanimivosti« — čez vse dogodke turnirja skupaj. */
  statistika: (id: number) =>
    api.vrni<StatistikaTekmovanjaDto>(`/turnirji/${id}/statistika`),
  /* Razdelki zavihka, ki jih organizator skrije gledalcem. Branje je javno, pisanje
     samo lastniku in administratorju. Vnos je celoten seznam skritih. */
  zanimivostiNastavitve: (id: number) =>
    api.vrni<ZanimivostiNastavitveDto>(`/turnirji/${id}/zanimivosti/nastavitve`),
  shraniZanimivostiNastavitve: (id: number, skrite: PostavkaZanimivosti[]) =>
    api.posodobi<ZanimivostiNastavitveDto>(`/turnirji/${id}/zanimivosti/nastavitve`, { skrite }),
  /* Logotip (V54) - slika iz knjižnice; lastnik in admin, tudi pri uvoženem turnirju. */
  nastaviLogotip: (id: number, idSlika: number) =>
    api.posodobi<SlikaDto>(`/turnirji/${id}/logotip`, { idSlika }),
  odstraniLogotip: (id: number) => api.izbrisi(`/turnirji/${id}/logotip`),
  /* Pokrovitelji (V56) - branje javno, shrani se celoten seznam. */
  pokrovitelji: (id: number) => api.vrni<PokroviteljDto[]>(`/turnirji/${id}/pokrovitelji`),
  shraniPokrovitelje: (id: number, pokrovitelji: PokroviteljVnos[]) =>
    api.posodobi<PokroviteljDto[]>(`/turnirji/${id}/pokrovitelji`, { pokrovitelji }),
}

/* Slike (V54): knjižnica logotipov urejevalca. Sliko samo gledalec dobi po
   zgostitvi (urlSlike v pomozno/slike) - ta pot ni v tem viru. */
/* Dostop organizatorjev do turnirja ali lige (V62) - vse samo admin. PUT doda
   dostop in ga posodobi (ali tekmovanje šteje v mejo paketa), DELETE ga odvzame
   (lastniku vrne privzeto štetje); vsak odgovor je novo stanje okna. */
export const dostopApi = {
  vrni: (vrsta: 'liga' | 'turnir', id: number) =>
    api.vrni<DostopTekmovanjaDto>(`/${vrsta === 'liga' ? 'lige' : 'turnirji'}/${id}/organizatorji`),
  nastavi: (vrsta: 'liga' | 'turnir', id: number, idRacun: number, steje: boolean) =>
    api.posodobi<DostopTekmovanjaDto>(
      `/${vrsta === 'liga' ? 'lige' : 'turnirji'}/${id}/organizatorji/${idRacun}`, { steje }),
  odvzemi: (vrsta: 'liga' | 'turnir', id: number, idRacun: number) =>
    api.izbrisi<DostopTekmovanjaDto>(
      `/${vrsta === 'liga' ? 'lige' : 'turnirji'}/${id}/organizatorji/${idRacun}`),
}

export const slikeApi = {
  knjiznica: () => api.vrni<SlikaDto[]>('/slike'),
  nalozi: (png: Blob) => {
    const obrazec = new FormData()
    obrazec.append('datoteka', png, 'logotip.png')
    return api.objavi<SlikaDto>('/slike', obrazec)
  },
  izbrisi: (id: number) => api.izbrisi(`/slike/${id}`),
}

/* Profilna slika igralca (V56). Bajti so na /slike/profil/{zgostitev}
   (urlProfilneSlike v pomozno/slike). */
export const profilneSlikeApi = {
  moja: () => api.vrni<MojaProfilnaSlikaDto>('/moj-profil/slika'),
  nalozi: (jpeg: Blob) => {
    const obrazec = new FormData()
    obrazec.append('datoteka', jpeg, 'profilna.jpg')
    return api.objavi<MojaProfilnaSlikaDto>('/moj-profil/slika', obrazec)
  },
  izbrisi: () => api.izbrisi('/moj-profil/slika'),
  /* Javne slike danih igralcev (stopničke, 1 na 1); brez slike jih ni. */
  vidne: (idji: number[]) =>
    api.vrni<SlikaIgralcaDto[]>(`/igralci/slike?idji=${idji.join(',')}`),
  /* Admin: čakajoče in nedavno objavljene. */
  pregled: () => api.vrni<ProfilnaSlikaPregledDto[]>('/profilne-slike'),
  objavi: (id: number) => api.objavi<ProfilnaSlikaPregledDto>(`/profilne-slike/${id}/objavi`),
  odstrani: (id: number) => api.izbrisi(`/profilne-slike/${id}`),
}

export const dogodkiApi = {
  /* Celotna slika dogodka: podatki, prijave in mreza tekem. */
  mreza: (id: number) => api.vrni<MrezaDto>(`/dogodki/${id}`),
  /* Popravek imena in pravil; strežnik ga zavrne, ko je zreb že narejen. */
  uredi: (id: number, vnos: DogodekVnos) => api.posodobi<DogodekDto>(`/dogodki/${id}`, vnos),
  /* Izbris kategorije s prijavami vred; strežnik ga zavrne, ko je zreb že narejen. */
  izbrisi: (id: number) => api.izbrisi(`/dogodki/${id}`),
  prijaviIgralce: (id: number, idjiIgralcev: number[]) =>
    api.objavi<PrijavaDto[]>(`/dogodki/${id}/prijave`, { idjiIgralcev }),
  odjavi: (idPrijave: number) =>
    api.objavi<PrijavaDto>(`/dogodki/prijave/${idPrijave}/odjava`),
  /* Ročno urejen jakostni vrstni red (format TOP); vsebovati mora
     vse prijavljene natanko enkrat. */
  shraniVrstniRed: (id: number, idjiPrijav: number[]) =>
    api.posodobi<PrijavaDto[]>(`/dogodki/${id}/vrstni-red`, { idjiPrijav }),
  /* Odstop med tekmovanjem: odigrane tekme obveljajo,
     preostale dobijo nasprotniki. */
  odstop: (idPrijave: number) =>
    api.objavi<PrijavaDto>(`/dogodki/prijave/${idPrijave}/odstop`),
  /* Dvojice: iz dveh prijav sestavi par (vrne nastali par — druga prijava
     izgine, njen igralec je odslej soigralec te). */
  poveziVPar: (id: number, idPrijave1: number, idPrijave2: number) =>
    api.objavi<PrijavaDto>(`/dogodki/${id}/pari`, { idPrijave1, idPrijave2 }),
  /* Dvojice: par nazaj v dve samostojni prijavi. */
  razdruziPar: (idPrijave: number) =>
    api.objavi<PrijavaDto[]>(`/dogodki/pari/${idPrijave}/razdruzi`),
  izvediZreb: (id: number) => api.objavi<TekmaDto[]>(`/dogodki/${id}/zreb`),
  /* Ročni vpis skupin namesto naključnega žreba (skupine+izločilni, skupine za mesta,
     format TOP): po skupinah, po vrsti A, B ..., z jakostnim mestom (nosilcem) vsakega
     igralca. Ponovni vpis pred prvo tekmo je popravek. */
  rocniSkupine: (id: number, skupine: RocniClanVnos[][]) =>
    api.posodobi<void>(`/dogodki/${id}/skupine`, { skupine }),
  /* Predlog skupin za ročni vpis - žreb brez zapisa v bazo. */
  predlogSkupin: (id: number) => api.objavi<SkupinePredlogDto>(`/dogodki/${id}/skupine/predlog`),
  /* Izločilni del po skupinah (ali mreža IZLOCILNI): predlog, računalniški zreb in ročna
     razporeditev po mestih od vrha navzdol (null = prosto mesto). */
  izlocilniPredlog: (id: number) =>
    api.objavi<IzlocilniPredlogDto>(`/dogodki/${id}/izlocilni/predlog`),
  izlocilniZreb: (id: number) => api.objavi<TekmaDto[]>(`/dogodki/${id}/izlocilni/zreb`),
  izlocilniMesta: (id: number, idjiPoMestih: (number | null)[]) =>
    api.posodobi<void>(`/dogodki/${id}/izlocilni/mesta`, { idjiPoMestih }),
  /* Sled tiska: listke (ekipne zapisnike) teh tekem je organizator natisnil
     (natisnjeno = true) ali oznako odstrani (false). Tekme ne spremeni. */
  oznaciListke: (id: number, idjiTekem: number[], natisnjeno: boolean) =>
    api.posodobi<void>(`/dogodki/${id}/listki/natisnjeno`, { idjiTekem, natisnjeno }),
  /* Vsebina QR kod listkov (id tekme -> »TK:<id>:<skrivnost>«, S1). Skrivnost sodniku
     da pravico poslati izid, zato jo dobi samo organizator turnirja (preveri strežnik). */
  kodeListkov: (id: number) => api.vrni<KodeListkovDto>(`/dogodki/${id}/listki/kode`),

  /* Ekipni dogodek: prijava je ekipa s kadrom. Igralec sme biti v kadru ene
     same ekipe dogodka (preveri strežnik). */
  ekipe: (id: number) => api.vrni<EkipaDto[]>(`/dogodki/${id}/ekipe`),
  dodajEkipo: (id: number, vnos: EkipaVnos) => api.objavi<EkipaDto>(`/dogodki/${id}/ekipe`, vnos),
  odstraniEkipo: (idEkipa: number) => api.izbrisi(`/dogodki/ekipe/${idEkipa}`),
  /* Samo ime, v vsakem stanju dogodka (odjava je vezana na pripravo). */
  preimenujEkipo: (idEkipa: number, vnos: EkipaImeVnos) =>
    api.posodobi<EkipaDto>(`/dogodki/ekipe/${idEkipa}/ime`, vnos),
  kader: (idEkipa: number) => api.vrni<KaderIgralecDto[]>(`/dogodki/ekipe/${idEkipa}/kader`),
  dodajVKader: (idEkipa: number, vnos: KaderVnos) =>
    api.objavi<KaderIgralecDto>(`/dogodki/ekipe/${idEkipa}/kader`, vnos),
  odstraniIzKadra: (idKader: number) => api.izbrisi(`/dogodki/kader/${idKader}`),
}

/* SV regija: nastavitve razreza, ročni vpis skupin in razporeditev mest v žrebu. */
export const svApi = {
  nastavitve: (id: number, vnos: SvNastavitveVnos) =>
    api.posodobi<DogodekDto>(`/dogodki/${id}/sv/nastavitve`, vnos),
  /* Predlog skupin brez zapisa (isti žreb, kot bi ga izvedel dogodek). */
  predlog: (id: number) => api.objavi<SvPredlogDto>(`/dogodki/${id}/sv/predlog`),
  /* Ročni vpis skupin; velja tudi kot popravek po žrebu, dokler nobena tekma ni
     začeta. Dogodek se začne. */
  shraniSkupine: (id: number, vnos: SvSkupineVnos) =>
    api.posodobi<void>(`/dogodki/${id}/sv/skupine`, vnos),
  /* Razveljavi žreb skupin: dogodek se vrne v pripravo. */
  razveljavi: (id: number) => api.objavi<void>(`/dogodki/${id}/sv/razveljavi`),
  /* Raven in število izločilnih žrebov ene Skupine po žrebu skupin (skupine in
     izidi ostanejo); null = samodejno oz. četrtfinale. */
  zrebiSkupine: (
    id: number,
    nivo: number,
    vnos: { steviloZrebov: number | null; velikostZreba: number | null },
  ) => api.posodobi<void>(`/dogodki/${id}/sv/nivoji/${nivo}/zrebi`, vnos),
  predlogZreba: (idZreba: number) =>
    api.objavi<SvZrebPredlogDto>(`/dogodki/sv/zrebi/${idZreba}/predlog`),
  /* Razporeditev mest v mreži: id prijav od vrha navzdol, null je prosto mesto. */
  shraniMesta: (idZreba: number, mesta: (number | null)[]) =>
    api.posodobi<void>(`/dogodki/sv/zrebi/${idZreba}/mesta`, { mesta }),
  znova: (idZreba: number) => api.objavi<void>(`/dogodki/sv/zrebi/${idZreba}/znova`),
}

/* Mize turnirja in klicanje tekem (M1, M2): samo organizator turnirja in admin,
   tudi branje (stanje dvorane in sodniki niso javni). */
export const mizeApi = {
  pregled: (idTurnir: number) => api.vrni<MizeTurnirjaDto>(`/turnirji/${idTurnir}/mize`),
  osebe: (idTurnir: number) => api.vrni<OsebaMizeDto[]>(`/turnirji/${idTurnir}/mize/osebe`),
  nastavi: (idTurnir: number, vnos: NastavitveMizVnos) =>
    api.posodobi<void>(`/turnirji/${idTurnir}/mize`, vnos),
  /* Ročni vrstni red vrste »Na vrsti« (cela vrsta, kot jo vidi organizator); prazen
     seznam vrne samodejni red. */
  vrstniRed: (idTurnir: number, idjiTekem: number[]) =>
    api.posodobi<void>(`/turnirji/${idTurnir}/mize/vrstni-red`, { idjiTekem }),
  /* Skupne mize (V78): vrstni red kategorij v kolu (prazen = privzeti), turnirji, s
     katerimi sme organizator ta turnir povezati, povezava in razdružitev. */
  redKategorij: (idTurnir: number, idjiDogodkov: number[]) =>
    api.posodobi<void>(`/turnirji/${idTurnir}/mize/red-kategorij`, { idjiDogodkov }),
  /* Vrstni red kol skupin ene kategorije (V80); prazen seznam vrne 1, 2, 3 … */
  redKol: (idTurnir: number, idDogodka: number, kola: number[]) =>
    api.posodobi<void>(`/turnirji/${idTurnir}/mize/red-kol`, { idDogodka, kola }),
  zaPovezavo: (idTurnir: number) => api.vrni<TurnirMizDto[]>(`/turnirji/${idTurnir}/mize/za-povezavo`),
  povezi: (idTurnir: number, idTurnirja: number) =>
    api.posodobi<void>(`/turnirji/${idTurnir}/mize/skupne`, { idTurnirja }),
  razdruzi: (idTurnir: number) => api.izbrisi(`/turnirji/${idTurnir}/mize/skupne`),
  /* Klic na mizo; isti klic tekmo premakne ali zamenja sodnika. */
  poklici: (idTekme: number, vnos: KlicTekmeVnos) => api.posodobi<void>(`/tekme/${idTekme}/klic`, vnos),
  preklici: (idTekme: number) => api.izbrisi(`/tekme/${idTekme}/klic`),
  /* Naprave na mizah (V81): koda povezave za QR (prejšnja nepovezana koda mize ugasne)
     in odklop naprave mize. */
  kodaNaprave: (idTurnir: number, miza: number) =>
    api.objavi<NapravaKodaDto>(`/turnirji/${idTurnir}/mize/${miza}/naprava`),
  odklopiNapravo: (idTurnir: number, miza: number) => api.izbrisi(`/turnirji/${idTurnir}/mize/${miza}/naprava`),
  /* Igralca ni niti po ponovnem klicu (V84): pokliči ga še enkrat ali tekma brez boja. */
  niPrisel: (idTurnir: number, miza: number, idTekme: number, odlocitev: 'KLIC' | 'BREZ_BOJA') =>
    api.objavi<void>(`/turnirji/${idTurnir}/mize/${miza}/naprava/ni-prisel`, { idTekme, odlocitev }),
  /* Tekme v igri z nizi in točkami z naprav (javno, za gledalce). */
  vZivo: (idTurnir: number) => api.vrni<TekmaVZivoDto[]>(`/turnirji/${idTurnir}/v-zivo`),
  /* Mize dvorane (javno): koliko jih je in na katerih ta hip ne more igrati ta turnir. */
  dvorana: (idTurnir: number) => api.vrni<DvoranaDto>(`/turnirji/${idTurnir}/dvorana`),
}

/* Časovna meja zahtev naprave: na slabem Wi-Fi zahteva brez meje visi več minut in medtem
   zadrži vse naslednje (naprava pošilja eno naenkrat). Prekinjena se ponovi, strežnik
   ponovljeno stanje in konec prepozna. Konec, postava in povezava čakajo dlje, ker strežnik
   zanje čaka na zaklep turnirja (do 5 s). */
const mejaNaprave = (ms: number) => ({ signal: AbortSignal.timeout(ms) })
const MEJA_STANJA_MS = 8000
const MEJA_KONCA_MS = 15000

/* Naprava mize (digitalno vodenje, V81): brez prijave, žeton naprave v telesu zahteve. */
export const napravaApi = {
  povezi: (koda: string, opis: string | null) =>
    api.objavi<NapravaPovezanaDto>('/naprava/povezi', { koda, opis }, mejaNaprave(MEJA_KONCA_MS)),
  /* prikaz in vidna (V82): kako je Turnirko odprt in ali je na zaslonu; baterija (V87):
     null, kadar je brskalnik ne pozna */
  stanje: (zeton: string, prikaz?: 'CEL_ZASLON' | 'APLIKACIJA' | 'BRSKALNIK', vidna?: boolean,
           baterija?: { odstotek: number; polniSe: boolean } | null) =>
    api.objavi<NapravaStanjeDto>('/naprava/stanje',
      { zeton, prikaz, vidna, baterija: baterija?.odstotek, polniSe: baterija?.polniSe },
      mejaNaprave(MEJA_STANJA_MS)),
  /* idIgre = tekma ekipnega srečanja (V82), idTekme je tedaj ekipna tekma turnirja */
  potek: (zeton: string, idTekme: number | null, idIgre: number | null, razlicica: number, potek: PotekDto) =>
    api.objavi<{ razlicica: number }>('/naprava/potek',
      { zeton, idTekme, idTekmeSrecanja: idIgre, razlicica, casNaprave: Date.now(), potek },
      mejaNaprave(MEJA_STANJA_MS)),
  konec: (zeton: string, idTekme: number | null, idIgre: number | null, razlicica: number, potek: PotekDto,
          vrsta: 'IGRANO' | 'PREDAJA', predal: 1 | 2 | null) =>
    api.objavi<NapravaStanjeDto>('/naprava/konec',
      { zeton, idTekme, idTekmeSrecanja: idIgre, razlicica, casNaprave: Date.now(), potek, vrsta, predal },
      mejaNaprave(MEJA_KONCA_MS)),
  postava: (zeton: string, idTekme: number, mesta: PostavaVnos['mesta']) =>
    api.objavi<NapravaStanjeDto>('/naprava/postava', { zeton, idTekme, mesta }, mejaNaprave(MEJA_KONCA_MS)),
  /* Ligaški zapisnik (V91). Vpis je celotno stanje z naraščajočo različico, kot potek. */
  postavaEkipe: (zeton: string, idSrecanja: number, stran: StranEkipe, mesta: PostavaVnos['mesta'],
                 par: number[] | null) =>
    api.objavi<NapravaStanjeDto>('/naprava/postava-ekipe', { zeton, idSrecanja, stran, mesta, par },
      mejaNaprave(MEJA_KONCA_MS)),
  zacniZapisnik: (zeton: string, idSrecanja: number) =>
    api.objavi<NapravaStanjeDto>('/naprava/zapisnik/zacni', { zeton, idSrecanja }, mejaNaprave(MEJA_KONCA_MS)),
  zapisnik: (zeton: string, idSrecanja: number, razlicica: number, stanje: StanjeOsnutka) =>
    api.objavi<{ razlicica: number }>('/naprava/zapisnik',
      { zeton, idSrecanja, razlicica, casNaprave: Date.now(), stanje }, mejaNaprave(MEJA_STANJA_MS)),
  potrdiZapisnik: (zeton: string, idSrecanja: number, razlicica: number, razlicicaOdlocitev: number,
                   stanje: StanjeOsnutka) =>
    api.objavi<NapravaStanjeDto>('/naprava/zapisnik/potrdi',
      { zeton, idSrecanja, razlicica, casNaprave: Date.now(), razlicicaOdlocitev, stanje },
      mejaNaprave(MEJA_KONCA_MS)),
  klic: (zeton: string, idSrecanja: number, vrsta: VrstaKlica | null, stran: StranEkipe | null) =>
    api.objavi<NapravaStanjeDto>('/naprava/klic', { zeton, idSrecanja, vrsta, stran }, mejaNaprave(MEJA_STANJA_MS)),
}

/* Ligaški večer (V91): organizator vodi lige s tablicami; branje in pisanje sta samo zanj. */
export const veceriApi = {
  seznam: () => api.vrni<PovzetekVeceraDto[]>('/veceri'),
  /* Vrne že odprti večer tega dne ali odpre novega s srečanji dneva. */
  odpri: (datum: string | null, idLiga: number | null, steviloParov: number | null) =>
    api.objavi<VecerDto>('/veceri', { datum, idLiga, steviloParov }),
  vecer: (id: number) => api.vrni<VecerDto>(`/veceri/${id}`),
  uredi: (id: number, ime: string | null, steviloParov: number) =>
    api.posodobi<VecerDto>(`/veceri/${id}`, { ime, steviloParov }),
  izbrisi: (id: number) => api.izbrisi(`/veceri/${id}`),
  zakljuci: (id: number) => api.objavi<VecerDto>(`/veceri/${id}/zakljuci`),
  predlagaj: (id: number) => api.objavi<VecerDto>(`/veceri/${id}/predlog`),
  kandidati: (id: number, q: string) =>
    api.vrni<KandidatVeceraDto[]>(`/veceri/${id}/kandidati?q=${encodeURIComponent(q)}`),
  dodaj: (id: number, idjiSrecanj: number[]) => api.objavi<VecerDto>(`/veceri/${id}/srecanja`, { idjiSrecanj }),
  srecanje: (id: number, idSrecanja: number) =>
    api.vrni<SrecanjeVeceraPodrobnoDto>(`/veceri/${id}/srecanja/${idSrecanja}`),
  premakni: (id: number, idSrecanja: number, par: number | null, vrstniRed: number | null, nacin: NacinTablic) =>
    api.posodobi<VecerDto>(`/veceri/${id}/srecanja/${idSrecanja}`, { par, vrstniRed, nacin }),
  odstrani: (id: number, idSrecanja: number) => api.izbrisi<VecerDto>(`/veceri/${id}/srecanja/${idSrecanja}`),
  dejanje: (id: number, idSrecanja: number, vnos: DejanjeVeceraVnos) =>
    api.objavi<SrecanjeVeceraPodrobnoDto>(`/veceri/${id}/srecanja/${idSrecanja}/dejanje`, vnos),
  kodaNaprave: (id: number, miza: number) => api.objavi<NapravaKodaDto>(`/veceri/${id}/mize/${miza}/naprava`),
  odklopiNapravo: (id: number, miza: number) => api.izbrisi(`/veceri/${id}/mize/${miza}/naprava`),
}

export const tekmeApi = {
  vnesiRezultat: (id: number, vnos: VnosRezultata) =>
    api.objavi<TekmaDto>(`/tekme/${id}/rezultat`, vnos),
  /* Popravek že shranjenega rezultata. Ločena pot in ne isti POST: vnos je
     dejanje nad tekmo, ki še nima izida, popravek pa poseg v zgodovino, ki
     sproži preračun ratinga. Sme zamenjati tudi zmagovalca; ko je po tekmi že kaj
     odigrano, nacin pove, kaj naj se s tem zgodi (najprej predogledPopravka). */
  popraviRezultat: (id: number, vnos: VnosRezultata, nacin: NacinPopravka | null = null) =>
    api.posodobi<TekmaDto>(`/tekme/${id}/rezultat${nacin ? `?nacin=${nacin}` : ''}`, vnos),
  /* Kaj bi popravek naredil; nič se ne zapiše. */
  predogledPopravka: (id: number, vnos: VnosRezultata) =>
    api.objavi<PopravekPredogledDto>(`/tekme/${id}/rezultat/predogled`, vnos),
}

/* Branje sodniških listkov s fotografije (V68). Branje samo predlaga izid;
   v tekmo ga zapiše šele potrdi (ista pot kot ročni vnos). */
export const branjeListkovApi = {
  stanje: () => api.vrni<StanjeBranjaListkovDto>('/branje-listkov/stanje'),
  seznam: (idTurnir: number) => api.vrni<BranjaTurnirjaDto>(`/turnirji/${idTurnir}/branja-listkov`),
  /* kljuc: ključ pošiljanja vrste (F5.2) - ponovitev z istim ključem vrne isto
     branje; signal: časovna meja (zahteva ob slabem signalu ne visi v nedogled). */
  nalozi: (idTurnir: number, jpeg: Blob, kljuc?: string, signal?: AbortSignal) => {
    const obrazec = new FormData()
    obrazec.append('slika', jpeg, 'listek.jpg')
    return api.objavi<BranjeListkaDto>(`/turnirji/${idTurnir}/branja-listkov`, obrazec, {
      glave: kljuc ? { 'Idempotency-Key': kljuc } : undefined,
      signal,
    })
  },
  slika: (id: number) => api.vrniDatoteko(`/branja-listkov/${id}/slika`),
  /* Listek, poravnan v stalne koordinate (F4.1): iz njega se izrežejo celice. */
  poravnana: (id: number) => api.vrniDatoteko(`/branja-listkov/${id}/poravnana`),
  /* Fotografija potrjenega listka tekme (F4.4), samo organizator turnirja in admin. */
  listekTekme: (idTekme: number) => api.vrniDatoteko(`/tekme/${idTekme}/listek`),
  potrdi: (id: number, vnos: PotrditevBranjaVnos) =>
    api.objavi<BranjeListkaDto>(`/branja-listkov/${id}/potrdi`, vnos),
  /* Stikalo »Sodniki slikajo listke« (S2); null izklopi. */
  sodnikiListki: (idTurnir: number, nacin: SodniskaPotrditev | null) =>
    api.posodobi<SodniskaPotrditev | null>(`/turnirji/${idTurnir}/sodniki-listki`, { nacin }),
  zavrzi: (id: number) => api.objavi<void>(`/branja-listkov/${id}/zavrzi`),
  znova: (id: number) => api.objavi<BranjeListkaDto>(`/branja-listkov/${id}/znova`),
}

/* Sodnik slika listek s svojim telefonom brez prijave (S2). Pravico da skrivnost
   v QR kodi listka, nato enkraten žeton branja - vedno v telesu, nikoli v naslovu. */
export const sodnikApi = {
  poslji: (jpeg: Blob, kljuc: string, signal?: AbortSignal) => {
    const obrazec = new FormData()
    obrazec.append('slika', jpeg, 'listek.jpg')
    return api.objavi<SodnikPoslanoDto>('/sodnik/listki', obrazec, {
      glave: { 'Idempotency-Key': kljuc },
      signal,
    })
  },
  stanje: (id: number, zeton: string) =>
    api.objavi<SodniskoBranjeDto>(`/sodnik/branja/${id}/stanje`, { zeton }),
  potrdi: (id: number, zeton: string, izid: VnosRezultata, miza: number | null) =>
    api.objavi<SodniskoBranjeDto>(`/sodnik/branja/${id}/potrdi`, { zeton, izid, miza }),
}

/* Meritev branja in zlati nabor (F1, samo admin). */
export const meritevBranjaApi = {
  meritev: (od: string | null, doDatuma: string | null, idTurnir: number | null) => {
    const p = new URLSearchParams()
    if (od) p.set('od', od)
    if (doDatuma) p.set('do', doDatuma)
    if (idTurnir !== null) p.set('idTurnir', String(idTurnir))
    const niz = p.toString()
    return api.vrni<MeritevBranjaDto>(`/branje-listkov/meritev${niz ? `?${niz}` : ''}`)
  },
  nabor: () => api.vrni<StanjeNaboraDto>('/branje-listkov/nabor'),
  izmeriNabor: () => api.objavi<StanjeNaboraDto>('/branje-listkov/nabor/meritev'),
  zipNabora: () => api.vrniDatoteko('/branje-listkov/nabor/zip'),
  /* Mreža števk in učenje (F6). */
  mreze: () => api.vrni<MrezeStevkDto>('/branje-listkov/mreze'),
  uciZdaj: () => api.objavi<MrezeStevkDto>('/branje-listkov/mreze/uci'),
  vrniPrejsnjo: () => api.objavi<MrezeStevkDto>('/branje-listkov/mreze/vrni'),
  /* Napake mreže po števkah (F6.6); izločena števka ne gre več v učenje. */
  napake: () => api.vrni<NapakeMrezeDto>('/branje-listkov/mreze/napake'),
  izlociStevko: (id: number) => api.izbrisi(`/branje-listkov/mreze/stevke/${id}`),
}

/* Vadnica števk (F3, samo admin). */
export const vadnicaApi = {
  seznam: () => api.vrni<SeznamVadnicDto>('/vadnice'),
  nalozi: (jpeg: Blob) => {
    const obrazec = new FormData()
    obrazec.append('slika', jpeg, 'vadnica.jpg')
    return api.objavi<VadnicaDto>('/vadnice', obrazec)
  },
  podrobno: (id: number) => api.vrni<VadnicaPodrobnoDto>(`/vadnice/${id}`),
  slika: (id: number) => api.vrniDatoteko(`/vadnice/${id}/slika`),
  odobri: (id: number, izlocene: number[]) => api.objavi<VadnicaDto>(`/vadnice/${id}/odobri`, { izlocene }),
  izbrisi: (id: number) => api.izbrisi(`/vadnice/${id}`),
}

export const igralciApi = {
  seznam: () => api.vrni<IgralecDto[]>('/igralci'),
  /* Šifrant z osebnimi podatki; strežnik ga da samo administratorju, zato
     tega ne kliči, dokler ne veš, da je prijavljeni admin (sicer 401). */
  seznamPodrobno: () => api.vrni<IgralecPodrobenDto[]>('/igralci/podrobno'),
  ustvari: (vnos: IgralecVnos) => api.objavi<IgralecDto>('/igralci', vnos),
  /* Ali podoben igralec že obstaja (obrazec »Nov igralec« vpraša ob
     shranjevanju). Poizvedba, a POST: datum rojstva ne sme v naslov. Dve
     poti, ker organizator datumov rojstva ne sme videti: organizatorjeva
     (admin in organizator) jih ne vrne, administratorjeva (samo admin, sicer
     403) jih. */
  podobni: (vnos: PodobniVnos) =>
    api.objavi<PodobenIgralecDto[]>('/igralci/podobni', vnos),
  podobniPodrobno: (vnos: PodobniVnos) =>
    api.objavi<PodobenIgralecPodrobenDto[]>('/igralci/podobni/podrobno', vnos),
  posodobi: (id: number, vnos: IgralecVnos) =>
    api.posodobi<IgralecDto>(`/igralci/${id}`, vnos),
  /* Brisanje je v resnici arhiviranje - zgodovina tekem ostane. */
  arhiviraj: (id: number) => api.izbrisi(`/igralci/${id}`),
  /* Anonimizacija na zahtevo igralca (GDPR, samo admin, nepovratno): osebni
     podatki se izbrišejo, tekme ostanejo pod »Anonimni igralec N«. */
  anonimiziraj: (id: number) =>
    api.objavi<AnonimizacijaIgralcaDto>(`/igralci/${id}/anonimiziraj`),
  /* Postavitveni (začetni) Turnirko rating za novinca; dovoljen le pred prvo
     odigrano tekmo. */
  nastaviZacetniRating: (id: number, vrednost: number) =>
    api.objavi<IgralecDto>(`/igralci/${id}/zacetni-rating`, { vrednost }),
  /* Zunanja uvrstitev: rating z zunanje lestvice za redkega gosta. Dovoljena
     je tudi igralcu s tekmami, zato zahteva vir in pojasnilo — oboje je javno
     vidno na profilu. */
  zunanjaUvrstitev: (id: number, vnos: ZunanjaUvrstitevVnos) =>
    api.objavi<IgralecDto>(`/igralci/${id}/zunanja-uvrstitev`, vnos),
  /* Čistka duplikatov (samo admin): pari podobnih imen, odločitev »ni
     duplikat« (par se ne pokaže več) in združitev — obdrži prvega, odvečni
     se arhivira, njegove tekme in prijave se prenesejo. */
  duplikati: () => api.vrni<DvojnikIgralcaDto[]>('/igralci/duplikati'),
  niDuplikat: (idA: number, idB: number) =>
    api.objavi<void>('/igralci/duplikati/ni-duplikat', { idA, idB }),
  zdruzi: (idObdrzan: number, idOdvec: number) =>
    api.objavi<ZdruzitevIgralcevDto>(`/igralci/${idObdrzan}/zdruzi`, { idOdvec }),
}

/* Vzdrževanje Turnirko ratinga (samo admin). Oboje je dolgotrajno opravilo,
   ki teče sinhrono — odgovor pride šele, ko je preračun končan. */
export const ratingApi = {
  /* Ponovni preračun od danega dneva (ISO »2026-10-01«); null = od začetka. */
  preracunaj: (od: string | null) =>
    api.objavi<PreracunPorociloDto>(`/rating/preracun${od ? `?od=${od}` : ''}`),
  /* Uveljavi vse zapadle odbitke za neaktivnost (isto kot nočno opravilo). */
  neaktivnost: () => api.objavi<NeaktivnostPorociloDto>('/rating/neaktivnost'),
}

/* Javna razlaga ratinga: pravila in dva preizkusa. Nič ne zapišejo. */
export const razlagaRatingaApi = {
  pravila: () => api.vrni<PravilaRatingaDto>('/rating/pravila'),
  izracun: (v: {
    rating: number
    nasprotnik: number
    tekem: number
    tekemNasprotnika: number
    vrnitev: boolean
    vrnitevNasprotnika: boolean
  }) =>
    api.vrni<IzracunTekmeDto>(
      `/rating/izracun?rating=${v.rating}&nasprotnik=${v.nasprotnik}&tekem=${v.tekem}`
        + `&tekemNasprotnika=${v.tekemNasprotnika}&vrnitev=${v.vrnitev}`
        + `&vrnitevNasprotnika=${v.vrnitevNasprotnika}`,
    ),
  prviDan: (izhodisce: number, raven: RavenTekmovanja, tekme: { nasprotnik: number; zmaga: boolean }[]) =>
    api.vrni<PrviDanNovincaDto>(
      `/rating/prvi-dan?izhodisce=${izhodisce}&raven=${raven}`
        + tekme.map((t) => `&nasprotnik=${t.nasprotnik}&zmaga=${t.zmaga}`).join(''),
    ),
}

export interface ZunanjaUvrstitevVnos {
  vrednost: number
  vir: string
  pojasnilo: string
}

export const klubiApi = {
  seznam: () => api.vrni<KlubDto[]>('/klubi'),
  ustvari: (vnos: KlubVnos) => api.objavi<KlubDto>('/klubi', vnos),
  posodobi: (id: number, vnos: KlubVnos) => api.posodobi<KlubDto>(`/klubi/${id}`, vnos),
  izbrisi: (id: number) => api.izbrisi(`/klubi/${id}`),
}

export const krajiApi = {
  seznam: () => api.vrni<KrajDto[]>('/kraji'),
  ustvari: (vnos: KrajVnos) => api.objavi<KrajDto>('/kraji', vnos),
  posodobi: (postnaSt: number, vnos: KrajVnos) =>
    api.posodobi<KrajDto>(`/kraji/${postnaSt}`, vnos),
  izbrisi: (postnaSt: number) => api.izbrisi(`/kraji/${postnaSt}`),
}

export const authApi = {
  /* Preveri poverilnice in vrne profil prijavljenega uporabnika
     (zahteva veljavno glavo Authorization; sicer strežnik vrne 401). */
  jaz: () => api.vrni<UporabnikDto>('/auth/me'),
  /* Brez prijave; račun nastane v stanju CAKA, lastnik naslova dobi kodo.
     Odgovor je enak, če naslov že obstaja (obstoja računa ne razkriva). */
  registracija: (vnos: RegistracijaVnos) =>
    api.objavi<RegistracijaOdgovorDto>('/auth/registracija', vnos),
  /* Vpis kode s pošte: lastni naslov oz. skrbnikova koda. */
  potrdiEposto: (vnos: PotrditevKodeVnos) =>
    api.objavi<PotrditevOdgovorDto>('/auth/potrdi-eposto', vnos),
  potrdiSkrbnika: (vnos: PotrditevKodeVnos) =>
    api.objavi<PotrditevOdgovorDto>('/auth/potrdi-skrbnika', vnos),
  /* Nova koda (naslov ali skrbnik); strežnik omejuje pogostost. */
  ponovnoPoslji: (email: string, namen: NamenKode) =>
    api.objavi<void>('/auth/ponovno-poslji', { email, namen }),
  /* Predogled zapisa med igralci med registracijo (korak "Klub in zapis"),
     brez prijave. Strežnik omejuje pogostost po IP. */
  predogledZapisa: (vnos: PredogledZapisaVnos) =>
    api.objavi<PredogledZapisaDto>('/auth/predogled-zapisa', vnos),
  /* Predogled kode popusta v povzetku registracije, brez prijave; strežnik omejuje
     ugibanje po IP. Brez posledic: nič se ne rezervira. */
  kodaPopusta: (vnos: PreveriKodoVnos) => api.objavi<PreverjenaKodaDto>('/auth/koda-popusta', vnos),
  /* Pozabljeno geslo: koda gre na potrjen naslov; odgovor je vedno enak. */
  pozabljenoGeslo: (email: string) => api.objavi<void>('/auth/pozabljeno-geslo', { email }),
  novoGeslo: (vnos: NovoGesloVnos) => api.objavi<void>('/auth/novo-geslo', vnos),
  zamenjajGeslo: (vnos: SpremembaGeslaVnos) => api.objavi<void>('/auth/geslo', vnos),
}

export const placilaApi = {
  /* Brez prijave; račun (šele) nastane, ko Stripe webhook potrdi plačilo.
     Odgovor je naslov Stripe Checkouta - vmesnik nanj preusmeri brskalnik. */
  registracija: (vnos: PlacanaRegistracijaVnos) =>
    api.objavi<PlaciloRegistracijeDto>('/placila/registracija', vnos),
  /* Nadgradnja že prijavljenega (brezplačnega) računa. */
  nadgradnja: (vnos: NadgradnjaVnos) => api.objavi<PlacilnaSejaDto>('/placila/nadgradnja', vnos),
  /* Stripe Billing Portal - upravljanje/preklic obstoječe naročnine. */
  portal: () => api.objavi<PlacilnaSejaDto>('/placila/portal'),
}

/* Upravljanje obstoječe naročnine (stran »Naročnina«). Vsaka mutacija vrne
   posodobljeno naročnino, zato stran ne bere znova. */
/* Osebni koledar .ics (paket Navijač ali Premium): povezava računa in njena zamenjava. */
export const osebniKoledarApi = {
  moj: () => api.vrni<KoledarPovezavaDto>('/moj-koledar'),
  zamenjaj: () => api.objavi<KoledarPovezavaDto>('/moj-koledar/zamenjaj'),
}

/* Podpora klubu (V61): izbira kluba (navijač s paketom) in popust kluba organizatorja. */
export const podporaKlubaApi = {
  moja: () => api.vrni<PodporaKlubaDto>('/podpora-kluba'),
  izberi: (idKlub: number) => api.posodobi<PodporaKlubaDto>(`/podpora-kluba/${idKlub}`, undefined),
  umakni: () => api.izbrisi<PodporaKlubaDto>('/podpora-kluba'),
  mojKlub: () => api.vrni<PodporaKlubaDto>('/podpora-kluba/moj-klub'),
}

/* Potisna obvestila (V60): javni ključ VAPID (prazen = funkcija ni vklopljena), vpis naprave,
   izpis in preizkusno obvestilo. */
export const potisnaApi = {
  kljuc: () => api.vrni<{ kljuc: string }>('/push/kljuc'),
  vpisi: (narocnina: { endpoint: string; keys: { p256dh: string; auth: string } }) =>
    api.objavi<void>('/push/naprava', narocnina),
  izpis: (endpoint: string) => api.objavi<void>('/push/izpis', { endpoint }),
  preizkus: () => api.objavi<{ poslanih: number }>('/push/preizkus'),
}

/* Družina (V59): pregled in zahteva sta osebna, seznam zahtev in odločitve samo admin. */
export const druzinaApi = {
  pregled: () => api.vrni<DruzinaPregled>('/druzina'),
  zahtevaj: (idIgralec: number) => api.objavi<DruzinskaPovezava>('/druzina', { idIgralec }),
  umakni: (id: number) => api.izbrisi(`/druzina/${id}`),
  admin: () => api.vrni<DruzinaAdmin[]>('/druzina/admin'),
  potrdi: (id: number) => api.objavi<DruzinaAdmin>(`/druzina/${id}/potrdi`),
  zavrni: (id: number) => api.objavi<DruzinaAdmin>(`/druzina/${id}/zavrni`),
  razveze: (id: number) => api.objavi<void>(`/druzina/${id}/razveze`),
}

export const narocninaApi = {
  pregled: () => api.vrni<NarocninaDto>('/narocnina'),
  /* Koda popusta že prijavljenega računa (navijač): paket brez plačila za toliko mesecev,
     kot jih obljublja koda. */
  uporabiKodo: (koda: string) => api.objavi<NarocninaDto>('/narocnina/koda', { koda }),
  /* Preklic ob koncu obdobja: Premium velja do konca plačanega časa. */
  preklici: () => api.objavi<NarocninaDto>('/narocnina/preklic'),
  /* Umik preklica; izbran cikel, drugačen od tekočega (igralec), oz. izbran
     drug paket (organizator) se zabeleži kot sprememba ob obnovi. */
  obnovi: (vnos: NarocninaObnovaVnos = {}) => api.objavi<NarocninaDto>('/narocnina/obnova', vnos),
  /* Preklop mesečno ↔ letno; začne veljati ob naslednji obnovi. */
  preklopi: (ciklus: CiklusPlacila) =>
    api.posodobi<NarocninaDto>('/narocnina/preklop', { ciklus } satisfies NarocninaCiklusVnos),
  razveljaviPreklop: () => api.izbrisi<NarocninaDto>('/narocnina/preklop'),
  /* Zamenjava organizatorskega paketa: višji velja takoj (Stripe zaračuna
     sorazmerno doplačilo), nižji ob obnovi. */
  zamenjajPaket: (paket: Paket) =>
    api.posodobi<SpremembaPaketaDto>('/narocnina/paket', { paket } satisfies NarocninaPaketVnos),
  /* Umik zabeleženega znižanja paketa. */
  razveljaviPrehod: () => api.izbrisi<NarocninaDto>('/narocnina/paket'),
}

/* Javni podatki za oglas Igralec Premium. Račun (klub) strežnik prebere iz glave
   Authorization, zato je odgovor odvisen od prijave in je prijava v ključu poizvedbe. */
export const premiumApi = {
  dokaz: () => api.vrni<PremiumDokazDto>('/premium/dokaz'),
}

/* Organizatorski pregled (»Nadzorna plošča« organizatorja): samo za vlogo
   ORGANIZATOR, gost in igralec dobita 401/403. */
export const organizatorApi = {
  pregled: () => api.vrni<OrganizatorPregledDto>('/organizator/pregled'),
}

export const profiliApi = {
  profil: (idIgralec: number) => api.vrni<ProfilDto>(`/igralci/${idIgralec}/profil`),
  zasebno: (idIgralec: number) =>
    api.vrni<ProfilZasebnoDto>(`/igralci/${idIgralec}/profil/zasebno`),
  /* Kaj bi prinesla tekma proti izbranemu nasprotniku, če bi bila zdaj.
     Zasebna kot ostale analize profila. */
  napoved: (idIgralec: number, idNasprotnika: number) =>
    api.vrni<NapovedTekmeDto>(`/igralci/${idIgralec}/profil/napoved?nasprotnik=${idNasprotnika}`),
}

/* Kode popusta ob registraciji (samo administrator): seznam s porabo, nova koda,
   popravek (opis, rok, največ uporab, aktivnost; ugodnost se ne spreminja) in
   izbris neuporabljene kode. */
export const kodePopustaApi = {
  seznam: () => api.vrni<KodaPopustaDto[]>('/kode-popusta'),
  ustvari: (vnos: KodaPopustaVnos) => api.objavi<KodaPopustaDto>('/kode-popusta', vnos),
  uredi: (id: number, vnos: KodaPopustaUrediVnos) =>
    api.posodobi<KodaPopustaDto>(`/kode-popusta/${id}`, vnos),
  izbrisi: (id: number) => api.izbrisi(`/kode-popusta/${id}`),
}

export const racuniApi = {
  seznam: () => api.vrni<RacunIgralcaDto[]>('/racuni'),
  potrdi: (id: number, idIgralec: number) =>
    api.objavi<RacunIgralcaDto>(`/racuni/${id}/potrdi`, { idIgralec }),
  /* Razveže račun od igralca (npr. zgrešena samodejna povezava); račun se
     vrne v čakanje in ga je mogoče povezati znova. */
  razvezi: (id: number) => api.objavi<RacunIgralcaDto>(`/racuni/${id}/razvezi`),
  /* Potrditev organizatorja z (neobveznim) klubom. */
  potrdiOrganizatorja: (id: number, idKlub: number | null) =>
    api.objavi<RacunIgralcaDto>(`/racuni/${id}/potrdi-organizatorja`, { idKlub }),
  zavrni: (id: number) => api.objavi<RacunIgralcaDto>(`/racuni/${id}/zavrni`),
  nastaviAktiven: (id: number, vrednost: boolean) =>
    api.objavi<RacunIgralcaDto>(`/racuni/${id}/aktiven?vrednost=${vrednost}`),
  /* Branje listkov s fotografije za enega organizatorja, dokler je v preizkusu. */
  nastaviBranjeListkov: (id: number, vrednost: boolean) =>
    api.objavi<RacunIgralcaDto>(`/racuni/${id}/branje-listkov?vrednost=${vrednost}`),
  ponastaviGeslo: (id: number) =>
    api.objavi<{ geslo: string }>(`/racuni/${id}/ponastavi-geslo`),
  /* Admin nastavi geslo po svoji izbiri; strežnik shrani le zgostitev. */
  nastaviGeslo: (id: number, geslo: string) =>
    api.objavi<void>(`/racuni/${id}/geslo`, { geslo }),
  /* Sprosti e-pošto za novo registracijo; igralca in tekem ne briše. */
  izbrisi: (id: number) => api.izbrisi(`/racuni/${id}`),
}

export const ligeApi = {
  seznam: () => api.vrni<LigaDto[]>('/lige'),
  najdi: (id: number) => api.vrni<LigaDto>(`/lige/${id}`),
  ustvari: (vnos: LigaVnos) => api.objavi<LigaDto>('/lige', vnos),
  uredi: (id: number, vnos: LigaVnos) => api.posodobi<LigaDto>(`/lige/${id}`, vnos),
  /* Mesto v piramidi je ločeno od pravil - ureja se tudi med sezono. Poleg te
     lige lahko spremeni tudi nižje (povezavo nosijo one), zato po klicu
     osveži cel seznam lig, ne le te ene. */
  prehodi: (id: number, vnos: PrehodiVnos) =>
    api.posodobi<LigaDto>(`/lige/${id}/prehodi`, vnos),
  /* Termini kol - prav tako ločeni od pravil (kolo se prestavi tudi sredi
     sezone). Odgovor so vsa srečanja lige, ker se je spremenil razpored. */
  termini: (id: number, vnos: TerminiVnos) =>
    api.posodobi<SrecanjeDto[]>(`/lige/${id}/termini`, vnos),
  /* Privzeti način vodenja s tablicami (V91). */
  nacinTablic: (id: number, nacin: NacinTablic) => api.posodobi<LigaDto>(`/lige/${id}/nacin-tablic`, { nacin }),
  /* Srečanja, ki se zdaj igrajo na tablicah (javno). */
  vZivo: (id: number) => api.vrni<SrecanjeVZivoDto[]>(`/lige/${id}/v-zivo`),
  /* Kola, dodana na konec razporeda (V86); samo za tistega, ki ligo ureja. */
  dodatnaKola: (id: number) => api.vrni<DodatnoKoloDto[]>(`/lige/${id}/dodatna-kola`),
  /* Izbor lig za domačo stran (največ dve). Preklop in ne polje obrazca —
     pravila se ob žrebu zaklenejo, ligo na domači strani pa je treba zamenjati
     prav takrat, ko teče. Sme samo admin; strežnik zavrne tretjo ligo. */
  naDomaco: (id: number) => api.posodobi<LigaDto>(`/lige/${id}/na-domaci`, undefined),
  zDomace: (id: number) => api.izbrisi(`/lige/${id}/na-domaci`),
  izbrisi: (id: number) => api.izbrisi(`/lige/${id}`),

  ekipe: (id: number) => api.vrni<EkipaDto[]>(`/lige/${id}/ekipe`),
  dodajEkipo: (id: number, vnos: EkipaVnos) => api.objavi<EkipaDto>(`/lige/${id}/ekipe`, vnos),
  odstraniEkipo: (idEkipa: number) => api.izbrisi(`/lige/ekipe/${idEkipa}`),
  /* Samo ime, v vsakem stanju lige (odstranitev je vezana na pripravo). */
  preimenujEkipo: (idEkipa: number, vnos: EkipaImeVnos) =>
    api.posodobi<EkipaDto>(`/lige/ekipe/${idEkipa}/ime`, vnos),
  /* Jakostni vrstni red ekip (enakomerna razvrstitev) — kot celota, ker se
     mesta preštevilčijo vsem. Odgovor so vse ekipe lige v novem vrstnem redu. */
  vrstniRedEkip: (id: number, idjiEkip: number[]) =>
    api.posodobi<EkipaDto[]>(`/lige/${id}/vrstni-red`, { idjiEkip }),

  kader: (idEkipa: number) => api.vrni<KaderIgralecDto[]>(`/lige/ekipe/${idEkipa}/kader`),
  dodajVKader: (idEkipa: number, vnos: KaderVnos) =>
    api.objavi<KaderIgralecDto>(`/lige/ekipe/${idEkipa}/kader`, vnos),
  odstraniIzKadra: (idKader: number) => api.izbrisi(`/lige/kader/${idKader}`),
  /* Vse tekme igralca v tej ligi (razteg igralca v kadru ekipe). */
  tekmeIgralca: (id: number, idIgralec: number) =>
    api.vrni<TekmaIgralcaLigeDto[]>(`/lige/${id}/igralci/${idIgralec}/tekme`),

  generirajRazpored: (id: number) => api.objavi<SrecanjeDto[]>(`/lige/${id}/razpored`),
  /* Ročno vpisan razpored — druga pot do istega razporeda: pare je določil
     organizator in ne žreb. Cel razpored naenkrat; strežnik zavrne ekipo z
     dvema srečanjema v kolu, ekipo samo proti sebi in vrzel med koli. */
  rocniRazpored: (id: number, vnos: RocniRazporedVnos) =>
    api.objavi<SrecanjeDto[]>(`/lige/${id}/razpored/rocni`, vnos),
  /* Predlog žreba brez zapisa: iz njega obrazec ročnega vpisa dobi obliko lige
     (koliko kol, koliko srečanj v kolu) in jo na zahtevo napolni. */
  predlogRazporeda: (id: number) =>
    api.vrni<ParRazporedaDto[]>(`/lige/${id}/razpored/predlog`),
  /* Razveljavitev razporeda: liga se vrne v pripravo, ekipe in kader ostanejo.
     Strežnik jo dovoli, dokler se nobeno srečanje še ni začelo. */
  razveljaviRazpored: (id: number) => api.izbrisi(`/lige/${id}/razpored`),
  srecanja: (id: number) => api.vrni<SrecanjeDto[]>(`/lige/${id}/srecanja`),
  lestvica: (id: number) => api.vrni<LestvicaEkipeDto[]>(`/lige/${id}/lestvica`),
  /* Lestvici posameznikov in dvojic te lige. Ločeni poti, ker ju stran naloži
     šele, ko gledalec sklop odpre. */
  lestvicaIgralcev: (id: number) =>
    api.vrni<LestvicaIgralcaLigeDto[]>(`/lige/${id}/lestvica-igralcev`),
  lestvicaDvojic: (id: number) =>
    api.vrni<LestvicaDvojiceDto[]>(`/lige/${id}/lestvica-dvojic`),
  /* Zavihek »Zanimivosti« — ista oblika kot pri turnirju, druge postavke. */
  statistika: (id: number) => api.vrni<StatistikaTekmovanjaDto>(`/lige/${id}/statistika`),
  /* Enako kot pri turnirju: kateri razdelki zavihka so gledalcem skriti. */
  zanimivostiNastavitve: (id: number) =>
    api.vrni<ZanimivostiNastavitveDto>(`/lige/${id}/zanimivosti/nastavitve`),
  shraniZanimivostiNastavitve: (id: number, skrite: PostavkaZanimivosti[]) =>
    api.posodobi<ZanimivostiNastavitveDto>(`/lige/${id}/zanimivosti/nastavitve`, { skrite }),
  /* Logotip (V54) - kot pri turnirju: prikaz, ureja se v vsakem stanju lige. */
  nastaviLogotip: (id: number, idSlika: number) =>
    api.posodobi<SlikaDto>(`/lige/${id}/logotip`, { idSlika }),
  odstraniLogotip: (id: number) => api.izbrisi(`/lige/${id}/logotip`),
  pokrovitelji: (id: number) => api.vrni<PokroviteljDto[]>(`/lige/${id}/pokrovitelji`),
  shraniPokrovitelje: (id: number, pokrovitelji: PokroviteljVnos[]) =>
    api.posodobi<PokroviteljDto[]>(`/lige/${id}/pokrovitelji`, { pokrovitelji }),

  /* Končnica: serije vseh krogov. Nastane iz končne lestvice rednega dela in
     se razveljavi, dokler se nobena njena tekma ni začela. */
  koncnica: (id: number) => api.vrni<KoncnicaDto>(`/lige/${id}/koncnica`),
  ustvariKoncnico: (id: number) => api.objavi<KoncnicaDto>(`/lige/${id}/koncnica`),
  razveljaviKoncnico: (id: number) => api.izbrisi(`/lige/${id}/koncnica`),

  /* Kvalifikacije med višjo ligo {id} in nižjo: predlog (kdo jih igra, križni
     pari, ovire) je javen; ustvari jih lastnik višje lige iz končnih lestvic.
     Razveljavitev vzame ID lige KVALIFIKACIJ in jo zbriše v celoti. */
  predlogKvalifikacij: (idVisja: number, idNizja: number) =>
    api.vrni<KvalifikacijePredlogDto>(`/lige/${idVisja}/kvalifikacije/${idNizja}`),
  ustvariKvalifikacije: (idVisja: number, vnos: KvalifikacijeVnos) =>
    api.objavi<LigaDto>(`/lige/${idVisja}/kvalifikacije`, vnos),
  razveljaviKvalifikacije: (idKvalifikacije: number) =>
    api.izbrisi(`/lige/kvalifikacije/${idKvalifikacije}`),
}

export const srecanjaApi = {
  podrobno: (id: number) => api.vrni<SrecanjePodrobnoDto>(`/srecanja/${id}`),
  nastaviPostavo: (id: number, vnos: PostavaVnos) =>
    api.posodobi<SrecanjePodrobnoDto>(`/srecanja/${id}/postava`, vnos),
  vnesiRezultat: (idTekma: number, vnos: VnosRezultataSrecanja) =>
    api.objavi<TekmaSrecanjaDto>(`/srecanja/tekme/${idTekma}/rezultat`, vnos),
  /* Popravek že shranjenega rezultata (isti razlog za ločeno pot kot pri
     turnirski tekmi — glej tekmeApi). */
  popraviRezultat: (idTekma: number, vnos: VnosRezultataSrecanja) =>
    api.posodobi<TekmaSrecanjaDto>(`/srecanja/tekme/${idTekma}/rezultat`, vnos),
  zamenjajIgralce: (idTekma: number, vnos: MenjavaVnos) =>
    api.posodobi<SrecanjePodrobnoDto>(`/srecanja/tekme/${idTekma}/igralci`, vnos),
  /* Razveljavitev zapisnika: postava, izidi in obračun ratinga gredo, srečanje
     spet čaka na vnos. Rating strežnik preračuna sam. */
  razveljaviZapisnik: (id: number) =>
    api.izbrisi<SrecanjePodrobnoDto>(`/srecanja/${id}/zapisnik`),
  /* Ekipe ni bilo (V91): srečanje se registrira za prisotno; razveljavi se kot zapisnik. */
  brezBoja: (id: number, zmagovalec: StranEkipe) =>
    api.objavi<SrecanjePodrobnoDto>(`/srecanja/${id}/brez-boja`, { zmagovalec }),
  /* Tekma končnice ima svoj termin (redni del ga ima po kolih). */
  nastaviTermin: (id: number, zacetek: string | null) =>
    api.posodobi<SrecanjeDto>(`/srecanja/${id}/termin`, { zacetek }),
  zamenjajDomacina: (id: number) => api.objavi<SrecanjeDto>(`/srecanja/${id}/zamenjaj-domacina`),
}

/* Uvoz iz Stupe (samo admin): predogled naredi posnetek in poskusni zapis
   brez potrditve, uvoz teče nad ISTIM posnetkom z odločitvami admina. */
export const uvozApi = {
  sezone: () => api.vrni<SezonaUvozaDto[]>('/uvoz/stupa/sezone'),
  dogodki: (sezona?: number) =>
    api.vrni<UvozDogodekDto[]>(sezona ? `/uvoz/stupa/dogodki?sezona=${sezona}` : '/uvoz/stupa/dogodki'),
  predogled: (id: number, vnos: UvozZahtevaDto) =>
    api.objavi<PredogledUvozaDto>(`/uvoz/stupa/dogodki/${id}/predogled`, vnos),
  uvozi: (id: number, vnos: UvozZahtevaDto) =>
    api.objavi<IzidUvozaDto>(`/uvoz/stupa/dogodki/${id}/uvoz`, vnos),
  zagoni: () => api.vrni<UvozZagonDto[]>('/uvoz/stupa/zagoni'),
  samodejno: () => api.vrni<SamodejniUvozDto>('/uvoz/stupa/samodejno'),
  zazeniSamodejnega: (poskus: boolean) => api.objavi<SamodejniUvozDto>('/uvoz/stupa/samodejno', { poskus }),
}

/* Turnir, voden ob Stupi (V85): prenos uradnega žreba (samo admin) in prepis izidov. */
export const stupaApi = {
  povezava: (idTurnirja: number) => api.vrni<PovezavaStupeDto>(`/uvoz/stupa/turnirji/${idTurnirja}/prenos`),
  predogledZreba: (idTurnirja: number, vnos: PrenosZrebaZahteva) =>
    api.objavi<PrenosZrebaDto>(`/uvoz/stupa/turnirji/${idTurnirja}/prenos/predogled`, vnos),
  prenesiZreb: (idTurnirja: number, vnos: PrenosZrebaZahteva) =>
    api.objavi<PrenosZrebaDto>(`/uvoz/stupa/turnirji/${idTurnirja}/prenos`, vnos),
  povzetekPrepisa: (idTurnirja: number) =>
    api.vrni<{ povezan: boolean; preostalih: number }>(`/turnirji/${idTurnirja}/prepis-stupa/povzetek`),
  prepis: (idTurnirja: number) => api.vrni<PrepisStupaDto>(`/turnirji/${idTurnirja}/prepis-stupa`),
  oznaciVpisano: (idTurnirja: number, idTekme: number, vpisano: boolean, odtis: string) =>
    api.posodobi<void>(`/turnirji/${idTurnirja}/prepis-stupa/${idTekme}`, { vpisano, odtis }),
  preveriPrepis: (idTurnirja: number) =>
    api.objavi<PreverbaPrepisa>(`/turnirji/${idTurnirja}/prepis-stupa/preveri`),
}

/* Domača stran: povzetki lig in osebni izbor spremljanih lig. */
export const domovApi = {
  /* Povzetki lig za sklop »Lige«. Seznama sta LOČENA, ker nista enako tehtna:
     »idji« je izbor računa in prevlada, »ogledane« pa spomin gostovega
     brskalnika, ki obvelja šele, če admin domače strani ni uredil. Brez obojega
     strežnik vrne adminov izbor oz. lige v teku. */
  lige: (idji: number[], ogledane: number[] = []) => {
    const deli: string[] = []
    if (idji.length > 0) deli.push(`idji=${idji.join(',')}`)
    if (ogledane.length > 0) deli.push(`ogledane=${ogledane.join(',')}`)
    return api.vrni<DomovLigaDto[]>(
      deli.length > 0 ? `/domov/lige?${deli.join('&')}` : '/domov/lige',
    )
  },
  /* Turnirji za sklop domače strani igralca s Premium (z razlogom); vsem
     drugim prazen seznam. Odgovor je odvisen od računa (glava Authorization). */
  turnirji: () => api.vrni<DomovTurnirDto[]>('/domov/turnirji'),
  /* Izbor je last računa - gost dobi 401 in ga hrani brskalnik sam. */
  mojeLige: () => api.vrni<number[]>('/domov/moje-lige'),
  spremljaj: (idLiga: number) => api.posodobi<number[]>(`/domov/moje-lige/${idLiga}`, undefined),
  nehajSpremljati: (idLiga: number) => api.izbrisi(`/domov/moje-lige/${idLiga}`),
  /* Spremljani igralci (V57): isto kot lige - last računa, gost dobi 401. Ob
     doseženi meji PUT vrne 409 s sporočilom, koga račun že spremlja. */
  mojiIgralci: () => api.vrni<number[]>('/domov/moji-igralci'),
  spremljajIgralca: (idIgralec: number) =>
    api.posodobi<number[]>(`/domov/moji-igralci/${idIgralec}`, undefined),
  nehajSpremljatiIgralca: (idIgralec: number) => api.izbrisi(`/domov/moji-igralci/${idIgralec}`),
  povzetkiIgralcev: () => api.vrni<DomovIgralecDto[]>('/domov/moji-igralci-povzetki'),
}

/* Obvestila po kolu: nastavitev računa (prijava) in odjava iz e-pošte z žetonom
   (brez prijave). */
export const obvestilaApi = {
  nastavitve: () => api.vrni<ObvestilaDto>('/obvestila'),
  nastavi: (poKolu: boolean) => api.posodobi<ObvestilaDto>('/obvestila', { poKolu }),
  odjava: (zeton: string) =>
    api.objavi<void>(`/obvestila/odjava?z=${encodeURIComponent(zeton)}`),
}

export const statistikaApi = {
  lestvica: () => api.vrni<LestvicaIgralcaDto[]>('/lestvica'),
  dvoboj: (prvi: number, drugi: number) =>
    api.vrni<DvobojDto>(`/dvoboj?prvi=${prvi}&drugi=${drugi}`),
  /* Naključni par, ki ima za sabo vsaj eno medsebojno tekmo — izbor je na
     strežniku, ker samo ta ve, kdo je s kom že igral. */
  nakljucniPar: () => api.vrni<NakljucniParDto>('/dvoboj/nakljucni'),
  /* Naključen nasprotnik danega igralca (ta ostane prvi); `razen` izpusti
     trenutnega. 404, kadar igralec še nima odigrane tekme. */
  nakljucniNasprotnik: (igralec: number, razen: number | null) =>
    api.vrni<NakljucniParDto>(
      `/dvoboj/nakljucni?igralec=${igralec}${razen === null ? '' : `&razen=${razen}`}`,
    ),
  zadnjeTekme: (koliko = 8) =>
    api.vrni<ZadnjaTekmaDto[]>(`/zadnje-tekme?koliko=${koliko}`),
}

/* Koledar: turnirji in kola lig v danem obdobju, urejeni po datumu.
   Obdobje je vključno na obeh straneh in sme obsegati največ leto dni. */
export const koledarApi = {
  obdobje: (od: string, doKdaj: string) =>
    api.vrni<KoledarVnosDto[]>(`/koledar?od=${od}&do=${doKdaj}`),
}

/* Ligaški zapisniki za bralnik (V79): tisk s kodami QR (samo organizator in admin)
   in branje s fotografije. Zanesljivo prebran zapisnik se zapiše sam (če je to
   ob nalaganju dovoljeno), ostale organizator potrdi. */
export const zapisnikiApi = {
  natisni: (srecanja: number[], oblika: OblikaZapisnikaBralnika | null) =>
    api.objavi<NatisZapisnikaDto[]>('/zapisniki/natis', { srecanja, oblika }),
  stanje: () => api.vrni<StanjeBranjaListkovDto>('/zapisniki/branje/stanje'),
  seznam: () => api.vrni<BranjeZapisnikaDto[]>('/branja-zapisnikov'),
  nalozi: (jpeg: Blob, samodejno: boolean, kljuc?: string, signal?: AbortSignal) => {
    const obrazec = new FormData()
    obrazec.append('slika', jpeg, 'zapisnik.jpg')
    obrazec.append('samodejno', String(samodejno))
    return api.objavi<BranjeZapisnikaDto>('/branja-zapisnikov', obrazec, {
      glave: kljuc ? { 'Idempotency-Key': kljuc } : undefined,
      signal,
    })
  },
  podrobno: (id: number) => api.vrni<BranjeZapisnikaDto>(`/branja-zapisnikov/${id}`),
  slika: (id: number) => api.vrniDatoteko(`/branja-zapisnikov/${id}/slika`),
  poravnana: (id: number) => api.vrniDatoteko(`/branja-zapisnikov/${id}/poravnana`),
  potrdi: (id: number, vnos: ZapisZapisnikaVnos) =>
    api.objavi<BranjeZapisnikaDto>(`/branja-zapisnikov/${id}/potrdi`, vnos),
  zavrzi: (id: number) => api.objavi<void>(`/branja-zapisnikov/${id}/zavrzi`),
  znova: (id: number) => api.objavi<BranjeZapisnikaDto>(`/branja-zapisnikov/${id}/znova`),
}
