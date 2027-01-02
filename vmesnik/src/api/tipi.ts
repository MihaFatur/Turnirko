/* Tipi, ki zrcalijo DTO-je zaledja - en tip ustreza natanko enemu
   zapisu (record) v paketu si.turnirko.dto. Ce se API spremeni, se mora
   spremeniti tudi ta datoteka, sicer se neskladje pokaze sele med izvajanjem.

   Datumi so nizi oblike "YYYY-MM-DD", kot jih vraca in sprejema API. */

/* ---------- Enumi (vrednosti se morajo ujemati z Java enumi) ---------- */

export type StatusTekmovanja = 'PRIPRAVA' | 'V_TEKU' | 'ZAKLJUCEN'

/* Raven tekmovanja doloca tezo njegovih tekem v Turnirko ratingu: uradno 100 %,
   klubsko 75 %, rekreativno 50 %, NE_STEJE pa se ne obracuna. */
export type RavenTekmovanja = 'URADNO' | 'KLUBSKO' | 'REKREATIVNO' | 'NE_STEJE'

export const OZNAKE_RAVEN: Record<RavenTekmovanja, string> = {
  URADNO: 'Uradno tekmovanje (NTZS)',
  KLUBSKO: 'Klubsko tekmovanje',
  REKREATIVNO: 'Rekreativno tekmovanje',
  NE_STEJE: 'Ne šteje v rating',
}

export type StatusTekme = 'CAKA' | 'PRIPRAVLJENA' | 'V_IGRI' | 'KONCANA'
export type IzidTekme = 'IGRANO' | 'PROSTO' | 'BREZ_BOJA' | 'PREDAJA' | 'DISKVALIFIKACIJA'
export type FazaTekme = 'SKUPINA' | 'GLAVNI' | 'TOLAZILNI'
export type Spol = 'MOSKI' | 'ZENSKI'
/* MESANO pri dogodku pomeni STROGO mešan par (moški + ženska) in je zato
   mogoč samo pri dvojicah; odprt dogodek je KDORKOLI. Pri ligi ima MESANO
   svoj, starejši pomen — liga, v kateri igrajo oboji — in KDORKOLI tam ni
   izbira (obrazec lige našteje svoje tri možnosti). */
export type SpolKategorija = 'MOSKI' | 'ZENSKE' | 'MESANO' | 'KDORKOLI'
export type IgralnaRoka = 'LEVA' | 'DESNA'
/* Tekmovalni starostni pas igralca (11. člen PST), izpeljan iz letnice —
   ne shranjen. Pas je NAJOŽJI, ki mu igralec ustreza: kdor je U11, je tudi
   U13, a tu nastopa enkrat. Zato filter »U15« pomeni izbiro U11 + U13 + U15.
   Pas je brez spola (ta je svoje merilo) in teče po sezoni. */
export type StarostniPas =
  | 'U11'
  | 'U13'
  | 'U15'
  | 'U17'
  | 'U19'
  | 'U21'
  | 'CLANI'
  | 'VETERANI'
/* EKIPNO: prijava je ekipa, tekma med ekipama pa ima zapisnik (srečanje). */
export type Disciplina = 'POSAMICNO' | 'DVOJICE' | 'EKIPNO'
/* SKUPINE_ZA_MESTA: predtekmovalne skupine, nato finalne skupine za mesta
   (1.–4., 5.–8. …) s prenesenim medsebojnim izidom — ekipni DP mladih. */
/* SV_REGIJA: nivoji (težavnostne skupine), v vsakem skupine in glavni ter tolažilni
   žreb; igra se za VSA mesta. */
export type SistemTekmovanja =
  | 'IZLOCILNI'
  | 'SKUPINE_IZLOCILNI'
  | 'KROZNI'
  | 'SKUPINE'
  | 'SKUPINE_ZA_MESTA'
  | 'SV_REGIJA'

/* Od kod je tekmovanje prišlo. Tekmovanje z virom je uvoženo in SAMO ZA BRANJE:
   vir resnice je zveza, popravek vnese NTZS in uvoz ga prenese. null = nastalo
   v Turnirku. */
export type VirTekmovanja = 'STUPA' | 'STARA_NTZS'

export type StatusPrijave =
  | 'PRIJAVLJEN'
  | 'ODJAVLJEN'
  | 'DISKVALIFICIRAN'
  | 'REZERVA'
  | 'ODSTOPIL'
export type Vloga = 'ADMIN' | 'ORGANIZATOR' | 'IGRALEC' | 'NAVIJAC'

/* ---------- Izpisni DTO-ji ---------- */

export interface KrajDto {
  postnaSt: number
  ime: string
}

export interface KlubDto {
  id: number
  ime: string
  kratica: string | null
}

/* Igralec, kot ga vrne javna koncna tocka /igralci (zrcali IgralecJavniDto).
   Osebnih podatkov namenoma ni - te nosi IgralecPodrobenDto. */
export interface IgralecDto {
  id: number
  ime: string
  priimek: string
  spol: Spol
  igralnaRoka: IgralnaRoka | null
  /* Starostni pas, kot ga izpelje strežnik iz letnice; null, kadar je ta ne
     pozna. Datuma rojstva vmesnik nima in ga tudi ne sme imeti. */
  starostniPas: StarostniPas | null
  klub: KlubDto | null
  /* Trenutni Turnirko rating; null, ce igralec se ni odigral nobene tekme. */
  rating: number | null
  /* Število že odigranih ratinških tekem. 0 → mogoče je postaviti začetni
     rating; nizko število → rating je še provizoričen. */
  steviloTekem: number
  /* Igralec je na svojo zahtevo anonimiziran (GDPR, V83): ime je »Anonimni
     igralec N«, profila nima. Iskanje in primerjave ga ne ponudijo, izbirniki
     prijav pa ga (organizator ga lahko še vedno prijavi). */
  anonimiziran: boolean
}

/* Izid anonimizacije igralca (POST /igralci/{id}/anonimiziraj, samo admin). */
export interface AnonimizacijaIgralcaDto {
  igralec: IgralecPodrobenDto
  /* Z igralcem je povezan račun osebe. Ostane povezan in nosi njeno e-pošto:
     če oseba želi izbris vsega, ga admin izbriše na strani Dostopi. */
  imaRacun: boolean
}

/* Šifrant z osebnimi podatki (/igralci/podrobno). Strežnik ga vrne samo
   administratorju; organizator dobi javni izpis, zato mora vsak pogled, ki
   ta polja riše, biti pripravljen tudi na to, da jih ni. */
export interface IgralecPodrobenDto extends IgralecDto {
  datumRojstva: string
  email: string | null
  telefonskaSt: string | null
  ntzsLicenca: string | null
  drzavljanstvo: string | null
  naslov: string | null
  kraj: KrajDto | null
  /* Rating začne pri 800 namesto pri starostnem sidru (glej IgralecVnos). */
  rekreativniVstop: boolean
  /* Vpisani datum rojstva je približek (glej IgralecVnos). */
  datumRojstvaUgiban: boolean
}

/* Kako se vpisano ime ujema z imenom obstoječega igralca (zrcali UjemanjeImena):
   isto = enako brez šumnikov in velikih črk; obrnjeno = ime in priimek
   zamenjana; podobno = ena beseda za črko ali dve drugače, ali krajša oblika
   imena (Miha / Mihael). */
export type UjemanjeImena = 'ISTO' | 'OBRNJENO' | 'PODOBNO'

/* Vpisani datum rojstva proti datumu obstoječega igralca. Pozna ga samo
   administratorjev izpis (zrcali PrimerjavaDatuma). */
export type PrimerjavaDatuma = 'ENAK' | 'PODOBEN' | 'DRUG'

/* Obstoječ igralec, podoben vpisu (POST /igralci/podobni) - organizatorjev
   izpis, brez datumov rojstva. */
export interface PodobenIgralecDto {
  igralec: IgralecDto
  ujemanje: UjemanjeImena
  /* Arhiviran igralec ni na seznamih za prijavo, a ima zgodovino tekem. */
  arhiviran: boolean
}

/* Isto s polnim zapisom in primerjavo datuma (POST /igralci/podobni/podrobno,
   samo admin). */
export interface PodobenIgralecPodrobenDto {
  igralec: IgralecPodrobenDto
  ujemanje: UjemanjeImena
  datum: PrimerjavaDatuma
  arhiviran: boolean
}

/* Par igralcev s podobnim imenom za pogled »Čistka duplikatov«
   (GET /igralci/duplikati, samo admin). Levi je tisti z več tekmami. */
export interface DvojnikIgralcaDto {
  /* Stabilen ključ para (»12-345«). */
  id: string
  levi: IgralecPodrobenDto
  desni: IgralecPodrobenDto
  ujemanje: UjemanjeImena
  datum: PrimerjavaDatuma
}

/* Izid združitve: obdržani igralec in ali je bil rating sestavljen znova. */
export interface ZdruzitevIgralcevDto {
  igralec: IgralecPodrobenDto
  preracunan: boolean
}

export interface TurnirDto {
  id: number
  ime: string
  kraj: KrajDto | null
  dvorana: string | null
  datumZacetka: string | null
  datumKonca: string | null
  status: StatusTekmovanja
  /* Dejanski status: po njem se odloca o urejanju (zreb pred datumom kaze "V pripravi",
     a turnir je ze V_TEKU in je zaklenjen). */
  dejanskiStatus: StatusTekmovanja
  /* Datum je mimo, odigranega pa ni nič: namesto »V pripravi« pokažemo »Čaka na
     rezultate«. Odloči strežnik; logika urejanja ostane na dejanskem statusu. */
  cakaNaRezultate: boolean
  opombe: string | null
  /* Raven tekmovanja doloci tezo tekem v Turnirko ratingu. */
  raven: RavenTekmovanja
  /* Lastnistvo: racun, ki je turnir ustvaril, in klub lastnik. Po njiju
     vmesnik pokaze urejanje le lastniku (streznik je zadnja obramba). */
  idLastnik: number | null
  idKlubLastnik: number | null
  klubLastnik: string | null
  /* Stevci cez dogodke turnirja: seznam turnirjev in pas "Danes v dvorani" ju bereta
     brez dodatne poizvedbe. */
  steviloDogodkov: number
  dogodkovVTeku: number
  dogodkovVPripravi: number
  prijavljenihSkupaj: number
  odigranihTekem: number
  vsehTekem: number
  /* Besedno stanje turnirja za vrstico na domači strani. faza je zapolnjena
     samo pri turnirju v teku ("skupine", "četrtfinale", "3. kolo"),
     zmagovalec samo pri zaključenem; zadnjiIzid je "Vrhovnik 3:1 Kramar". */
  faza: string | null
  zmagovalec: string | null
  zadnjiIzid: string | null
  vir: VirTekmovanja | null
  /* Logotip turnirja (V54): glava strani in žreb za tisk. */
  logotip: SlikaDto | null
}

/* Naložena slika (V54). Javni naslov je /api/v1/slike/{zgostitev} (urlSlike
   v pomozno/slike); sirina in visina sta meri različice TISK - iz njiju stran
   ve razmerje stranic, preden se slika naloži. */
export interface SlikaDto {
  id: number
  zgostitev: string
  sirina: number
  visina: number
}

/* Profilna slika (V56). Javna je samo pri igralcu z veljavnim Premium; čaka na
   admina, ko je igralec mlajši od 15 let ali ko računa ni povezal admin. */
export type StanjeProfilneSlike = 'CAKA' | 'OBJAVLJENA'

/* Javna slika igralca: naslov /api/v1/slike/profil/{zgostitev}. Igralca brez
   javne slike v odgovoru ni. */
export interface SlikaIgralcaDto {
  idIgralec: number
  zgostitev: string
}

/* Slika prijavljenega igralca, kot jo vidi sam (tudi čakajoča). */
export interface MojaProfilnaSlikaDto {
  zgostitev: string | null
  stanje: StanjeProfilneSlike | null
  smeNalagati: boolean
  /* Zakaj ne sme ali zakaj slika čaka; null, ko ni kaj povedati. */
  pojasnilo: string | null
}

/* Adminov pregled profilnih slik: čakajoče in objavljene zadnjih 30 dni. */
export interface ProfilnaSlikaPregledDto {
  id: number
  idIgralec: number | null
  ime: string
  zgostitev: string
  stanje: StanjeProfilneSlike
  nalozenaOb: string
  razlogCakanja: string | null
  javna: boolean
}

/* Pokrovitelj lige ali turnirja (V56): trak na dnu strani in noga tiska. */
export interface PokroviteljDto {
  ime: string
  povezava: string | null
  glavni: boolean
  slika: SlikaDto
}

export interface PokroviteljVnos {
  idSlika: number
  ime: string
  povezava: string | null
  glavni: boolean
}

/* Dostop organizatorjev do turnirja ali lige (V62, okno »Organizatorji«,
   samo admin). Organizatorji istega kluba imajo dostop samodejno in v seznamu
   niso; nosi jih samo ime kluba. */
export interface DostopTekmovanjaDto {
  klubLastnik: string | null
  /* Lastnik (ustvaril) je prvi, nato dodeljeni po abecedi. */
  organizatorji: DostopOrganizator[]
  /* Aktivni organizatorji, ki jih je še mogoče dodati. */
  kandidati: DostopKandidat[]
}

export interface DostopOrganizator {
  idRacun: number
  ime: string
  eposta: string
  klub: string | null
  /* LASTNIK je tekmovanje ustvaril (dostopa mu ni mogoče odvzeti, preklopi se
     lahko samo štetje); DODELJEN je dostop, ki ga je odobril admin. */
  vir: 'LASTNIK' | 'DODELJEN'
  /* Ali tekmovanje šteje v mejo organizatorjevega paketa. */
  steje: boolean
  poraba: DostopPoraba
}

/* Poraba meje za VRSTO tega tekmovanja v tekoči sezoni; meja je null, ko
   organizator nima organizatorskega paketa. */
export interface DostopPoraba {
  paket: Paket | null
  uporabljeno: number
  meja: number | null
}

export interface DostopKandidat {
  idRacun: number
  ime: string
  eposta: string
  klub: string | null
}

export interface DogodekDto {
  id: number
  idTurnir: number
  ime: string
  disciplina: Disciplina
  spolKategorija: SpolKategorija
  starostnaKategorija: string | null
  sistemTekmovanja: SistemTekmovanja
  privzetoSteviloNizov: number
  /* Nastavitvi skupinskega dela; prazni pri drugih sistemih. */
  steviloSkupin: number | null
  velikostSkupine: number | null
  prijavnina: number | null
  rokPrijave: string | null
  /* Kar vidi gledalec. Pred datumom turnirja je po zrebu "V pripravi". */
  status: StatusTekmovanja
  /* Stanje, po katerem streznik odloca (prijave, zreb, rezultati). Razlikuje se
     od statusa samo pred datumom turnirja po zrebu: tedaj so prijave zaprte, zreb
     pa se da popraviti. Kontrole vmesnika berejo to, napise pa status. */
  dejanskiStatus: StatusTekmovanja
  /* Stevci vrstice dogodka: palica napredka je edino, kar loci dogodek
     z 12 igralci od dogodka s 100. */
  steviloPrijav: number
  odigranihTekem: number
  vsehTekem: number
  /* Ekipni dogodek: format srečanja in prag zmag; prazna pri drugih. */
  formatSrecanja: FormatSrecanja | null
  zmagZaSrecanje: number | null
  tekmaZaTretjeMesto: boolean
  /* Vir turnirja — uvožen dogodek je samo za branje. */
  vir: VirTekmovanja | null
  /* SV regija: število nivojev in ročna razdelitev po nivojih, kot ju je vpisal
     organizator (prazno = samodejno). */
  steviloNivojev: number | null
  velikostiNivojev: number[]
  /* Izločilni žrebi po Skupinah, kot jih je vpisal organizator: število žrebov
     in velikost mreže ravni (8 = četrtfinale); null = samodejno. */
  steviloZrebov: (number | null)[]
  velikostZrebov: (number | null)[]
  /* Vrstni red kol skupin s strani Mize (V80); prazno = 1, 2, 3 … Listki po kolih gredo
     po njem kot predlog tekem (pomozno/listki.ts, redKol). */
  vrstniRedKol: number[]
}

export interface PrijavaDto {
  id: number
  /* Prazen pri ekipni prijavi — ta nosi ekipo (idEkipa). */
  idIgralca: number | null
  polnoIme: string
  /* Ime in priimek (prvega) igralca ločeno; null pri ekipi. */
  ime: string | null
  priimek: string | null
  klub: string | null
  /* Drugi igralec para (samo dvojice). Prazen pri posamični prijavi in pri
     prijavljenem igralcu dvojic, ki soigralca še nima — tak v žreb ne gre. */
  idIgralca2: number | null
  polnoIme2: string | null
  /* Ime in priimek drugega igralca para ločeno (pogled Udeleženci ju izpiše v
     dveh vrsticah); null kot polnoIme2. */
  ime2: string | null
  priimek2: string | null
  klub2: string | null
  status: StatusPrijave
  /* Mesto na jakostni lestvici dogodka (1 = najmočnejši). */
  stNosilca: number | null
  ratingObZrebu: number | null
  ratingObZrebu2: number | null
  koncnoMesto: number | null
  /* Trenutni Turnirko rating; null = igralec še nima obračunane tekme. */
  rating: number | null
  rating2: number | null
  idSkupina: number | null
  mestoVSkupini: number | null
  /* Ekipa ekipnega dogodka; polnoIme je takrat ime ekipe. */
  idEkipa: number | null
  /* Priimki kadra ekipe, najmočnejši prvi; prazen pri posamezniku in paru. */
  kader: string[]
}

/* Udelezenec tekme (stran 1 ali 2); null pomeni, da se ni znan
   ali da je igralec v tem kolu prost.

   Pri dvojicah je udeleženec PAR: polnoIme2/klub2 nosita drugega igralca.
   Imeni prideta ločeni, da ju kartica mreže izpiše v dveh vrsticah; kjer je
   dovolj ena vrstica, ju zlepi imeUdelezenca(). */
export interface Udelezenec {
  idPrijave: number
  polnoIme: string
  klub: string | null
  polnoIme2: string | null
  klub2: string | null
  /* Kratka oblika za ozka mesta (glava stolpca pri vnosu točk po nizih);
     izpis imena povsod drugod ostane »Ana Novak«. Pri ekipi je to ime ekipe. */
  priimek: string
  priimek2: string | null
}

/* Ime udeleženca v eni vrstici: »Ana Novak« oz. »Ana Novak / Eva Zajc«. */
export function imeUdelezenca(udelezenec: Udelezenec | null | undefined): string | null {
  if (!udelezenec) return null
  return udelezenec.polnoIme2
    ? `${udelezenec.polnoIme} / ${udelezenec.polnoIme2}`
    : udelezenec.polnoIme
}

/* Priimek udeleženca za ozka mesta (glava stolpca točk po nizih): »Novak«
   oz. »Novak / Zajc«. Ni nadomestek za ime — samo tam, kjer za ime ni
   prostora, pomen stolpca pa je brez njega izgubljen. */
export function priimekUdelezenca(udelezenec: Udelezenec | null | undefined): string {
  if (!udelezenec) return ''
  return udelezenec.priimek2
    ? `${udelezenec.priimek} / ${udelezenec.priimek2}`
    : udelezenec.priimek
}

/* Isto za vrstico prijave (v pripravi in med udeleženci). */
export function imePrijave(prijava: { polnoIme: string; polnoIme2: string | null }): string {
  return prijava.polnoIme2 ? `${prijava.polnoIme} / ${prijava.polnoIme2}` : prijava.polnoIme
}

export interface TekmaDto {
  id: number
  faza: FazaTekme
  idSkupina: number | null
  kolo: number
  pozicija: number
  status: StatusTekme
  izidTip: IzidTekme | null
  steviloNizov: number
  udelezenec1: Udelezenec | null
  udelezenec2: Udelezenec | null
  dobljeniNizi1: number
  dobljeniNizi2: number
  /* Točke po nizih po vrsti; prazen seznam, kadar niso vpisane (vnos je
     neobvezen). tocke1 so strani 1, tocke2 strani 2. */
  nizi: NizVnos[]
  idZmagovalcaPrijave: number | null
  miza: number | null
  /* Sprememba Turnirko ratinga ob tej tekmi (npr. +16 / -16); null, dokler
     tekma ni obračunana (prosti prehod, nedokončana). */
  spremembaElo1: number | null
  spremembaElo2: number | null
  /* Rating igralca pred tekmo (zgodovinski pri odigrani, sicer trenutni);
     null, če igralec še nima ratinga. */
  ratingPred1: number | null
  ratingPred2: number | null
  /* Ekipna tekma: srečanje z zapisnikom (postava, posamične tekme). */
  idSrecanje: number | null
  /* Finalna skupina za mesta: tekma iz predtekmovanja, katere izid tekma nosi.
     Ni odigrana znova — vmesnik jo označi kot preneseno. */
  idPrenesena: number | null
  /* SV regija: žreb, ki mu tekma pripada, in razpon mest, ki ga odloča («za 5.–8.
     mesto» = 5 do 8); prazno pri skupinski tekmi in drugih sistemih. */
  idZreb: number | null
  razponOd: number | null
  razponDo: number | null
  /* SV regija: tekma, iz katere ZMAGOVALCA pride stran 1 oz. 2 (povezava drevesa za vsa
     mesta); prazno, kadar je stran vpisan igralec ali pride iz poraženca. */
  idIzvorZmagovalca1: number | null
  idIzvorZmagovalca2: number | null
  /* Kdaj je organizator potrdil tisk listka (ekipnega zapisnika) te tekme;
     null = še ni natisnjen. Samo opomnik: tekma se zaradi tega ne spremeni. */
  listekNatisnjenOb: string | null
}

/* Ena vrstica lestvice (krožni sistem ali skupina).
   niziZa/niziProti sta izkupiček v CELI skupini in ob izenačenju namenoma ne
   pojasnita vrstnega reda — o njem odloči le izkupiček med izenačenimi.
   `krog` je zaporedna številka takega izenačenja (člani istega kroga imajo
   isto), sicer null; prikaz z njo označi mesta, kjer skupna razlika nizov
   vrstnemu redu ne sledi. Izračun kroga je v KrogDto. */
export interface VrsticaLestviceDto {
  idPrijave: number
  /* Prazen pri ekipi (ekipni dogodek) - ta profila nima. */
  idIgralca: number | null
  polnoIme: string
  klub: string | null
  odigrane: number
  zmage: number
  porazi: number
  niziZa: number
  niziProti: number
  mesto: number | null
  krog: number | null
}

/* Izračun enega kroga: kaj je izenačene razvrstilo in s katerimi številkami.
   Nastane sproti med razvrščanjem (RazvrstitevStoritev), zato vmesnik pravil
   ne pozna in samo izpiše, kar je strežnik res upošteval. Številke veljajo za
   tekme med izenačenimi, nikoli za celo skupino. */
export type MeriloKroga = 'ZMAGE' | 'NIZI' | 'TOCKE' | 'TEKMA'
export type ZadnjeMeriloKroga = 'RAZLIKA_NIZOV' | 'DOBLJENI_NIZI' | 'JAKOSTNO_MESTO' | 'ABECEDA'

export interface IzkupicekKroga {
  za: number
  proti: number
}

/* Merilo, ki se je ponovilo v manjšem krogu. TEKMA je izid dvoboja dveh, ki sta
   ostala izenačena; izid je izpolnjen, kadar tekma ni bila odigrana do konca. */
export interface KorakKroga {
  merilo: MeriloKroga
  za: number
  proti: number
  izid: IzidTekme | null
}

/* Član nosi samo merila, ki so zanj res štela; ostala so null. */
export interface ClanKroga {
  idPrijave: number
  ime: string
  mesto: number
  zmage: number | null
  nizi: IzkupicekKroga | null
  tocke: IzkupicekKroga | null
  medNjimi: KorakKroga[]
}

/* Izenačene, ki jih medsebojne tekme niso razsodile, loči zadnje merilo. */
export interface OdlocitevKroga {
  merilo: ZadnjeMeriloKroga
  vrednosti: { ime: string; vrednost: number | null }[]
}

export interface OpombaKroga {
  /* Med seboj še niso igrali (samo sredi skupine). */
  brezTekem: boolean
  odlocitve: OdlocitevKroga[]
}

export interface TekmaKroga {
  ime1: string
  ime2: string
  nizi1: number
  nizi2: number
  prviZmagal: boolean
  izid: IzidTekme | null
}

export interface KrogDto {
  odMesta: number
  doMesta: number
  /* Prvo merilo, ki je cel krog razbilo; null, če je med člani vse enako. */
  odlocilo: MeriloKroga | null
  /* Koliko medsebojnih zmag ima vsak, kadar zmage kroga ne razbijejo. */
  enakeZmage: number | null
  vseTekmeOdigrane: boolean
  /* Pri merilu točk je vsaj ena tekma brez vpisanih točk po nizih. */
  tockeManjkajo: boolean
  clani: ClanKroga[]
  opombe: OpombaKroga[]
  tekme: TekmaKroga[]
}

/* Skupina z lestvico (sistem skupine + izločilni). */
export interface SkupinaDto {
  id: number
  oznaka: string
  /* 1 = predtekmovanje; višje stopnje so skupine, ki sledijo (finalne skupine). */
  stopnja: number
  /* Ime skupine višje stopnje, npr. »1.–4. mesto«; null pri predtekmovalni. */
  ime: string | null
  /* Prvo mesto, ki ga skupina odloča (1, 5 …); null, če ne odloča mest. */
  prvoMesto: number | null
  /* SV regija: nivo skupine (drugod 1). */
  nivo: number
  lestvica: VrsticaLestviceDto[]
  /* Izračun krogov te skupine; prazno, če kroga ni. */
  krogi: KrogDto[]
  /* Vrstni red izenačenih je določila zveza in se razlikuje od izračuna (V85). */
  vrstniRedZveze?: boolean
}

/* Ena skupina v predogledu razreza: katera mesta jakostne lestvice zajame. */
export interface SkupinaPredogledDto {
  oznaka: string
  velikost: number
  odMesta: number
  doMesta: number
}

/* Črta reza in predogled skupin pri sistemu SKUPINE (format TOP).
   Razrez izračuna strežnik, da ga vmesnik ne podvaja. */
export interface IzborDto {
  meja: number
  prijavljenih: number
  igra: number
  /* Predogled razreza — samo pri formatu TOP, kjer je razporeditev zaporedna
     in torej vnaprej znana. Pri žrebanih skupinah je seznam prazen. */
  skupine: SkupinaPredogledDto[]
  /* Zakaj žreb (še) ni mogoč; null pomeni, da je vse pripravljeno. */
  zadrzek: string | null
  /* Ali vrstni red odloča tudi o IZBORU (format TOP): pod črto so rezerve.
     Drugod igrajo vsi in vrstni red določa le nosilce. */
  crtaReza: boolean
  /* Koliko skupin bo sestavil žreb; null pri čisti izločilni mreži. */
  steviloSkupin: number | null
}

/* ---------- SV regija: nivoji, skupine in žrebi za vsa mesta ---------- */

/* En žreb nivoja: glavni (indeks 0), tolažilni (1), tretji (2) …
   id je prazen, dokler skupine niso izžrebane; uredljiv pomeni, da so tekme
   zgrajene in nobena še ni začeta, torej se razpored mest sme spremeniti. */
export interface SvZrebDto {
  id: number | null
  indeks: number
  faza: FazaTekme
  ime: string
  /* Prvo in zadnje mesto na DOGODKU, ki ga žreb odloča. */
  prvoMesto: number
  zadnjeMesto: number
  stUdelezencev: number
  velikostMreze: number
  zgrajen: boolean
  /* Razpored mest je vpisal organizator in ni bil naključen. */
  rocni: boolean
  uredljiv: boolean
  /* Prijave po mestih v mreži od vrha navzdol (null = prosto mesto); prazen
     seznam, dokler žreb ni zgrajen. */
  razpored: (number | null)[]
  /* Od kod pridejo udeleženci, po vrsti: »A1«, »B1« … (črka skupine in mesto v
     njej). Po žrebu skupin dejanski, pred njim po predlaganih velikostih. */
  viri: string[]
}

/* Skupina 1, 2 … (v kodi nivo): skupine A, B … in izločilni žrebi. */
export interface SvNivoDto {
  nivo: number
  velikost: number
  odMesta: number
  doMesta: number
  /* Po žrebu dejanske, pred njim predlagane velikosti skupin. */
  velikostiSkupin: number[]
  /* Velikost mreže ravni, na kateri se žrebi začnejo (8 = četrtfinale). */
  velikostZreba: number
  /* Število žrebov, ki ga je vpisal organizator; null = samodejno. */
  vpisanoZrebov: number | null
  zrebi: SvZrebDto[]
  /* Raven in število žrebov se smeta spremeniti tudi po žrebu skupin: dogodek
     teče, Skupina ima več skupin in nobena tekma njenih žrebov se ni začela. */
  zrebiUredljivi: boolean
}

/* Pred žrebom skupin je to predogled razreza po trenutnem številu prijav in
   nastavitvah, po njem stanje iz baze. */
export interface SvRegijaDto {
  nivoji: SvNivoDto[]
  /* Zakaj žreb (še) ni mogoč; null pomeni, da je vse pripravljeno. */
  zadrzek: string | null
  skupineZrebane: boolean
  /* Žreb skupin je še mogoče razveljaviti ali ročno popraviti. */
  skupineUredljive: boolean
  /* Veljavni nastavitvi (s privzetki): skupin na poln nivo in igralcev v skupini. */
  skupinNaNivo: number
  velikostSkupine: number
  steviloNivojev: number | null
  velikostiNivojev: number[]
  steviloZrebov: (number | null)[]
  velikostZrebov: (number | null)[]
}

export interface SvClanDto {
  idPrijave: number
  polnoIme: string
  klub: string | null
  rating: number | null
  stNosilca: number | null
}

export interface SvSkupinaPredlogDto {
  oznaka: string
  clani: SvClanDto[]
}

export interface SvNivoPredlogDto {
  nivo: number
  odMesta: number
  skupine: SvSkupinaPredlogDto[]
}

/* Igralec na poziciji v skupini (ročni vpis skupin): 1 = najmočnejši v svoji skupini.
   Pozicija ni nosilec turnirja; vsaka skupina ima svoje 1., 2., ... mesto. */
export interface RocniClanVnos {
  idPrijave: number
  pozicija: number
}

/* Pri rezervah (format TOP) pozicije v skupini ni, zato je null. */
export interface PredlogClanDto {
  idPrijave: number
  pozicija: number | null
}

/* Predlog skupin za ročni vpis: skupine po vrsti A, B ...; rezerve so samo pri formatu
   TOP (tam, kdor ni v izboru najboljših N). Predlog ničesar ne zapiše. */
export interface SkupinePredlogDto {
  skupine: PredlogClanDto[][]
  rezerve: PredlogClanDto[]
}

/* Predlog izločilne mreže za ročni vpis: udeleženci in razporeditev po mestih od vrha
   navzdol (null = prosto mesto). */
export interface IzlocilniPredlogDto {
  udelezenci: number[]
  idjiPoMestih: (number | null)[]
}

/* Predlog razporeditve žreba SV regije brez zapisa v bazo. */
export interface SvPredlogDto {
  nivoji: SvNivoPredlogDto[]
}

/* Predlog razporeditve v mreži enega žreba; mesta so od vrha navzdol,
   sosednji (2i, 2i+1) igrata v prvem kolu, null je prosto mesto. */
export interface SvZrebPredlogDto {
  velikostMreze: number
  mesta: (SvClanDto | null)[]
}

export interface SvNastavitveVnos {
  steviloNivojev: number | null
  velikostiNivojev: number[]
  steviloSkupin: number | null
  velikostSkupine: number | null
  /* Žrebi po Skupinah: število in velikost mreže ravni (null = samodejno). */
  steviloZrebov: (number | null)[]
  velikostZrebov: (number | null)[]
}

/* Ročni vpis skupin: nivoji po vrsti, vsak s skupinami, vsaka z id-ji prijav. */
export interface SvSkupineVnos {
  nivoji: { skupine: number[][] }[]
}

/* Celotna slika dogodka - odgovor GET /dogodki/{id}.
   skupine so zapolnjene pri obeh skupinskih sistemih, lestvica pri krožnem,
   izbor pa povsod, kjer žreb pozna nosilce (vse razen krožnega in dvojic).
   Tam so prijave urejene po jakostnem vrstnem redu, sicer po priimku. */
export interface MrezaDto {
  dogodek: DogodekDto
  prijave: PrijavaDto[]
  tekme: TekmaDto[]
  skupine: SkupinaDto[]
  lestvica: VrsticaLestviceDto[]
  /* Izračun krogov skupne lestvice krožnega sistema (skupine imajo svojega). */
  krogi: KrogDto[]
  izbor: IzborDto | null
  /* SV regija: nivoji, skupine in žrebi; null pri drugih sistemih. */
  svRegija: SvRegijaDto | null
  /* Uradni žreb nastane v Stupi (V85): računalniškega žreba ne ponudimo. */
  zrebIzStupe?: boolean
  /* Krožni sistem: vrstni red izenačenih je določila zveza. */
  vrstniRedZveze?: boolean
}

/* Prijavljeni uporabnik (administrator ali igralec); gost nima zapisa.
   Pri igralcu je uporabniško ime njegova e-pošta. */
export interface UporabnikDto {
  /* Id računa; vmesnik ga primerja z idLastnik turnirja/lige. */
  id: number
  uporabniskoIme: string
  vloga: Vloga
  status: StatusRacuna
  /* Zapis igralca, s katerim je račun povezan (šele po potrditvi). */
  idIgralec: number | null
  imeIgralca: string | null
  /* Ime osebe za oznako v glavi: ime povezanega igralca, sicer ime in priimek
     iz registracije (organizator); null pri adminu. */
  polnoIme: string | null
  /* Klub organizatorja (po njem soupravlja klubska tekmovanja); sicer null. */
  idKlub: number | null
  klub: string | null
  /* Ali je lastnik naslova vpisal kodo s pošte; brez tega vmesnik ponudi
     vpis kode namesto čakanja na administratorja. */
  emailPotrjen: boolean
  /* Račun mlajšega od 15 let še čaka na kodo starša oz. skrbnika. */
  potrebnaKodaSkrbnika: boolean
  /* null = brezplačno oz. admin (brez vrstice v narocnina). */
  paket: Paket | null
  /* Ali paket zdaj daje pravice (Narocnina.jeVeljavna) - preklican paket
     ostane true do konca že plačanega obdobja. */
  paketAktiven: boolean
  ciklus: CiklusPlacila | null
  /* Izpeljanka iz datuma rojstva (kot starostniPas) - NE datum sam. Pove
     ceno Premium brez razkritja letnice; null pri organizatorju oz. če
     datum (še) ni znan. */
  starejsiOd21: boolean | null
  /* Turnirji in lige, do katerih je organizatorju admin dodelil dostop (V62);
     po njih vmesnik pokaže urejanje, kot po lastniku in klubu. Sicer prazna. */
  dostopTurnirji: number[]
  dostopLige: number[]
}

/* Placilni paket racuna - igralec izbira med BREZPLACNO in PREMIUM (cena po
   starostnem pasu ob registraciji), organizator med tremi obsegovnimi
   paketi. Glej CenikStoritev na zaledju za cene in NarocninaStoritev za
   kaj kateri paket dovoli. */
export type Paket =
  | 'BREZPLACNO'
  | 'PREMIUM'
  | 'NAVIJAC'
  | 'ORGANIZATOR_BASIC'
  | 'ORGANIZATOR_PLUS'
  | 'ORGANIZATOR_PRO'

export type CiklusPlacila = 'MESECNO' | 'LETNO'

export const OZNAKE_PAKET: Record<Paket, string> = {
  BREZPLACNO: 'Igralec Free',
  PREMIUM: 'Igralec Premium',
  NAVIJAC: 'Navijač',
  ORGANIZATOR_BASIC: 'Organizator Basic',
  ORGANIZATOR_PLUS: 'Organizator Plus',
  ORGANIZATOR_PRO: 'Organizator Pro',
}

/* Cene so odločitev lastnika (Premium od 21. 10. 2026); zrcalijo CenikStoritev
   na zaledju, ki je zadnja beseda - to tu je samo za takojšen predogled cene v
   obrazcu (isto načelo kot funkcija starost() v PrijavaOkno.tsx). Letna cena
   Premium je FIKSNA številka, ne izračun: ~58 % oz. ~44 % ceneje kot dvanajst
   mesečnih (23,88 → 9,99 €; 35,88 → 19,99 €). Organizatorski paketi so samo
   letni. */
export const CENA_PREMIUM_MESECNO = { mlajsi: 1.99, starejsi: 2.99 } as const
export const CENA_PREMIUM_LETNO = { mlajsi: 9.99, starejsi: 19.99 } as const
/* Paket Navijač (V58): ena cena za vse in samo letno (CenikStoritev.NAVIJAC_LETNO). */
export const CENA_NAVIJAC_LETNO = 19.99

/* Oznaka prihranka letnega plačila (»−44 %«) ob izbiri plačevanja, iz PRIKAZANIH
   cen: vsak vidi odstotek za svoj pas (U21 prihrani več) in za ceno, ki stoji
   ob oznaki. Zaokroženo NAVZDOL, da oznaka ne obljubi več, kot kupec prihrani
   (ZVPot-1, navidezni popust). Nikoli vtipkana - prejšnja »−10 %« je ob
   spremembi cenika obljubljala napačen popust. */
export function prihranekLetnoOdstotki(mesecno: number, letno: number): number {
  return Math.floor((1 - letno / (12 * mesecno)) * 100)
}
export const CENA_ORGANIZATOR_LETNO: Record<
  'ORGANIZATOR_BASIC' | 'ORGANIZATOR_PLUS' | 'ORGANIZATOR_PRO',
  number
> = {
  ORGANIZATOR_BASIC: 89.99,
  ORGANIZATOR_PLUS: 169.99,
  ORGANIZATOR_PRO: 249.99,
}
/* [tekoče lige, ustvarjeni turnirji] na sezono - glej NarocninaStoritev. */
export const OMEJITVE_ORGANIZATORJA: Record<
  'ORGANIZATOR_BASIC' | 'ORGANIZATOR_PLUS' | 'ORGANIZATOR_PRO',
  { lig: number; turnirjev: number }
> = {
  ORGANIZATOR_BASIC: { lig: 1, turnirjev: 2 },
  ORGANIZATOR_PLUS: { lig: 3, turnirjev: 5 },
  ORGANIZATOR_PRO: { lig: 5, turnirjev: 10 },
}

export type StatusRacuna = 'CAKA' | 'POTRJEN' | 'ZAVRNJEN'

export const OZNAKE_STATUSA_RACUNA: Record<StatusRacuna, string> = {
  CAKA: 'Čaka na potrditev',
  POTRJEN: 'Potrjen',
  ZAVRNJEN: 'Zavrnjen',
}

export const OZNAKE_VLOGA: Record<Vloga, string> = {
  ADMIN: 'Administrator',
  ORGANIZATOR: 'Organizator',
  IGRALEC: 'Igralec',
  NAVIJAC: 'Navijač',
}

export interface RegistracijaVnos {
  ime: string
  priimek: string
  idKlub: number | null
  email: string
  geslo: string
  /* true = registracija organizatorja; sicer (false/undefined) igralec. */
  organizator?: boolean
  /* true = registracija navijača (oseba, ki ne igra; V55): datum rojstva je obvezen
     (pravilo o skrbniku), z zapisom med igralci se ne primerja. */
  navijac?: boolean
  /* Obvezen pri igralcu in navijaču (ISO datum); podlaga za samodejno povezavo
     z zapisom v šifrantu (samo igralec) in za pravilo o skrbniku. Javno nikoli. */
  datumRojstva: string | null
  /* Obvezna pri mlajših od 15 let: naslov starša oz. skrbnika. */
  emailSkrbnika: string | null
  /* Neobvezna koda popusta (KodePopustaStoritev): ugodnost, ki jo je nastavil admin. */
  kodaPopusta?: string | null
  /* true = pri najdenem zapisu izbrano »Ni moj zapis«: strežnik računa ne poveže sam. */
  niMojZapis?: boolean
  /* Popravek naslova na koraku s kodo: registracija z napačnim naslovom, ki jo ta zamenja
     (geslo je dokaz, da jo zamenja ista oseba). */
  prejsnja?: { email: string; geslo: string } | null
}

/* Kaj koda popusta prinese (V53). Vrsta pove, na kateri poti registracije velja:
   PREMIUM_MESECI brezplačna registracija igralca (preizkus Premium traja `meseci`),
   ODSTOTEK plačljiva registracija (popust na prvo plačilo),
   ORGANIZATOR_MESECI registracija organizatorja brez plačila (`paket` za `meseci`),
   NAVIJAC_MESECI brezplačna registracija navijača (paket Navijač za `meseci`, od potrditve računa). */
export type VrstaKodePopusta = 'PREMIUM_MESECI' | 'ODSTOTEK' | 'ORGANIZATOR_MESECI' | 'NAVIJAC_MESECI'

export interface PreveriKodoVnos {
  koda: string
  organizator: boolean
  /* Registracija navijača (V58); izključuje se z organizatorjem. */
  navijac?: boolean
  paket: Paket
  /* Naslov, s katerim se oseba registrira (neobvezno). */
  email: string | null
}

/* Predogled kode v povzetku registracije. `veljavna: false` je enak odgovor za
   neznano, ugasnjeno, potekleo in izčrpano kodo (brez podrobnosti); `uporabna: false`
   pomeni, da koda obstaja, a ne velja za izbrano vlogo oz. paket (`sporocilo` pove, zakaj). */
export interface PreverjenaKodaDto {
  veljavna: boolean
  uporabna: boolean
  sporocilo: string | null
  koda: string | null
  vrsta: VrstaKodePopusta | null
  meseci: number | null
  odstotek: number | null
  paket: Paket | null
}

/* Koda popusta v administratorjevem seznamu (KodaPopustaDto). */
export type StanjeKodePopusta = 'VELJA' | 'IZKLJUCENA' | 'POTEKLA' | 'IZCRPANA'

export interface KodaPopustaDto {
  id: number
  koda: string
  opis: string | null
  vrsta: VrstaKodePopusta
  meseci: number | null
  odstotek: number | null
  paket: Paket | null
  /* Samo pri ODSTOTEK: koda velja samo za to vlogo; null = za oboje. */
  zaVlogo: 'IGRALEC' | 'ORGANIZATOR' | 'NAVIJAC' | null
  /* Zadnji dan, ko se koda sprejme (ISO); null = brez roka. */
  veljaDo: string | null
  /* null = neomejeno. */
  najvecUporab: number | null
  aktivna: boolean
  stanje: StanjeKodePopusta
  /* Račun, ki so kodo uporabili, in placljive registracije, ki jo držijo do plačila. */
  uporab: number
  cakajocih: number
  ustvarjena: string
}

export interface KodaPopustaVnos {
  /* Prazno = strežnik ustvari naključno. */
  koda: string | null
  opis: string | null
  vrsta: VrstaKodePopusta
  meseci: number | null
  odstotek: number | null
  paket: Paket | null
  zaVlogo: 'IGRALEC' | 'ORGANIZATOR' | 'NAVIJAC' | null
  veljaDo: string | null
  najvecUporab: number | null
}

/* Popravek: ugodnost kode se po nastanku ne spreminja. */
export interface KodaPopustaUrediVnos {
  opis: string | null
  veljaDo: string | null
  najvecUporab: number | null
  aktivna: boolean
}

export interface PredogledZapisaVnos {
  ime: string
  priimek: string
  datumRojstva: string
}

/* Predogled zapisa med igralci PRED registracijo (korak "Klub in zapis") -
   isto ujemanje kot samodejna povezava ob potrditvi e-pošte, a brez računa.
   "najden: false" pomeni isto kot tam: nobenega zadetka, dva zadetka ali
   zadetek, ki že ima račun - v vseh treh primerih poveže administrator. */
export interface PredogledZapisaDto {
  najden: boolean
  idIgralec: number | null
  ime: string | null
  priimek: string | null
  klub: string | null
  rating: number | null
  steviloTekem: number
}

/* Odgovor na registracijo je izpeljan samo iz vnosa - enak, če naslov že
   obstaja (obstoja računa ne razkriva). */
export interface RegistracijaOdgovorDto {
  email: string
  potrebnaKodaSkrbnika: boolean
}

/* Registracija s plačljivim paketom - račun NE nastane ob tem klicu, ampak
   šele ko Stripe webhook potrdi plačilo (glej PlacilaStoritev). Odgovor je
   naslov Stripe Checkouta, kamor vmesnik preusmeri brskalnik. */
export interface PlacanaRegistracijaVnos {
  racun: RegistracijaVnos
  paket: Paket
  ciklus: CiklusPlacila | null
}

export interface NadgradnjaVnos {
  paket: Paket
  ciklus: CiklusPlacila | null
  /* Koda ponudbe (PonudbaPremiumDto), s katero je stran pokazala znižano ceno. Če je medtem
     potekla, strežnik nakup zavrne, namesto da bi Stripe pokazal drugo ceno. */
  koda?: string | null
}

/* Družina (V59, paket Navijač): navijač poveže do dva igralca do 21 let in vidi njuno zasebno
   statistiko; povezavo potrdi admin. »veljavna« = povezava zdaj res odpira zasebno statistiko
   (potrjena, paket velja, igralec še ni prerasel obdobja); »status« je odločitev admina. */
export type StatusDruzine = 'CAKA' | 'POTRJENA' | 'ZAVRNJENA'

export interface DruzinskaPovezava {
  id: number
  idIgralec: number
  igralec: string
  klub: string | null
  status: StatusDruzine
  veljavna: boolean
  veljaDo: string | null
}

export interface DruzinaPregled {
  /* Račun ima veljaven paket Navijač, torej sme zahtevati povezavo. */
  smemZahtevati: boolean
  najvec: number
  povezave: DruzinskaPovezava[]
  /* Račun igralca ima Premium prek družine (plačuje ga navijač). */
  premiumPrekDruzine: boolean
}

/* Zahteva v adminovem pogledu: nosi datum rojstva, po katerem admin odloča. */
export interface DruzinaAdmin {
  id: number
  idRacun: number
  racun: string
  email: string | null
  idIgralec: number
  igralec: string
  klub: string | null
  datumRojstva: string | null
  pas: StarostniPas | null
  status: StatusDruzine
  zahtevanaOb: string
  veljaDo: string | null
  placnikImaPaket: boolean
}

/* Podpora klubu (V61): navijač s paketom izbere klub; klub z dovolj podporniki dobi popust za
   organizatorja. Število je zbirno, imen ni. */
export interface PodporaKlubaDto {
  /* Račun podpira klub (pogled navijača). */
  izbran: boolean
  smemIzbrati: boolean
  idKlub: number | null
  klub: string | null
  popust: {
    podpornikov: number
    odstotek: number
    naslednjaMeja: number | null
    naslednjiOdstotek: number | null
  } | null
}

/* Osebni koledar .ics (V58): zeton, iz katerega vmesnik sestavi naslov povezave. */
export interface KoledarPovezavaDto {
  zeton: string
}

export interface PlacilnaSejaDto {
  url: string
}

/* Začetek plačila nove registracije. `zePlacana`: račun s to e-pošto je že plačan in čaka samo
   kodo, ki je ravnokar odšla na naslov; novega plačila ni. */
export type PlaciloRegistracijeDto =
  | { url: string; zePlacana: false }
  | { url: null; zePlacana: true }

/* Socialni dokaz v oglasu Igralec Premium (PremiumDokazDto na zaledju):
   koliko igralcev že plačuje Premium. `stevilo` 0 = vrstice ni. `izKluba` pove,
   ali je to število iz kluba prijavljenega igralca ali vseh igralcev. */
export interface PremiumDokazDto {
  stevilo: number
  izKluba: boolean
}

/* Naročnina prijavljenega uporabnika za stran »Naročnina« (NarocninaDto na
   zaledju). Kdor naročnine nima, dobi `aktivna: false` in prazna polja - ne
   404. Datumi so koledarski dnevi (ISO), berejo jih oblikujDatum in izračuni
   dni v NarocninaIgralec. */
/* Popust na prvo plačilo Premium, ki velja en dan po izteku preizkusa (V90). `veljaDo` je
   slovenski čas brez pasu (»2026-12-31T09:05:00«). */
export interface PonudbaPremiumDto {
  koda: string
  odstotek: number
  veljaDo: string
}

export interface NarocninaDto {
  paket: Paket
  /* Ali naročnina zdaj daje pravice - preklicana ostane true do konca
     plačanega obdobja. */
  aktivna: boolean
  /* Preklicana ob koncu obdobja, a plačano obdobje še ni poteklo. */
  preklicana: boolean
  status: StatusNarocnine | null
  /* Cikel, ki ga Stripe zaračunava ZDAJ. */
  ciklus: CiklusPlacila | null
  /* Cena tekočega cikla, kot jo Stripe zaračunava (starejše naročnine imajo
     lahko drugo od današnjega cenika). */
  cena: number | null
  /* Cenovni pas ob sklenitvi; po njem je cena DRUGEGA cikla za predogled. */
  starejsiOd21: boolean | null
  narocenOd: string | null
  obdobjeOd: string | null
  obdobjeDo: string | null
  /* Zabeležen preklop, ki začne veljati ob obnovi; null = preklopa ni. */
  naslednjiCiklus: CiklusPlacila | null
  /* Zabeleženo znižanje organizatorskega paketa, ki začne veljati ob obnovi;
     null = znižanja ni. Nadgradnja velja takoj in sledi ne pusti. */
  naslednjiPaket: Paket | null
  /* Ali naročnino vodi Stripe (preklic, obnova, zamenjava paketa). Brezplačno
     leto Pro obstoječih organizatorjev ga nima. */
  upravljiva: boolean
  /* null = ponudbe ni ali ne velja več. */
  ponudba: PonudbaPremiumDto | null
}

/* PREIZKUS = prvi mesec Premium brez plačila in brez Stripa (V49): velja do
   obdobjeDo, nato račun preide na Free sam od sebe. */
export type StatusNarocnine = 'CAKA_PLACILO' | 'AKTIVNA' | 'PREKLICANA' | 'ZAPADLA' | 'PREIZKUS'

/* ---------- Organizatorski pregled (OrganizatorPregledDto na zaledju) ----------
   »Nadzorna plošča« organizatorja. Zaledje pošlje števila, datume in imena;
   besedilo (sklanjanje, »2 zapisnika čakata«) sestavi vmesnik. Datumi so
   koledarski dnevi (ISO). */

export type VrstaTekmovanjaPregleda = 'LIGA' | 'TURNIR'

/* Kaj vrstica pove v stolpcu »čaka«: prvi trije pomenijo, da organizator nekaj
   mora, ostali so informacija. */
export type VrstaCakanja =
  | 'ZAPISNIKI'
  | 'REZULTATI'
  | 'ZREB'
  | 'NASLEDNJE_SRECANJE'
  | 'ROK_PRIJAVE'
  | 'ZACETEK'
  | 'RATING_OBRACUNAN'
  | 'NE_STEJE_V_RATING'

export type VrstaNapredka = 'KOLO' | 'TEKME' | 'PRIJAVE' | 'EKIPE' | 'KONCANO'

/* Poraba paketa v tekoči sezoni: uporabljeno / meja. */
export interface KvotaDto {
  uporabljeno: number
  meja: number
}

export interface TekmovanjePregledaDto {
  vrsta: VrstaTekmovanjaPregleda
  id: number
  ime: string
  status: StatusTekmovanja
  /* »2026/27«; tekmovanja, ki sodijo na seznam tekoče sezone, nosijo tekočo. */
  sezona: string
  /* Turnir: dvorana ali kraj; liga: prazno. */
  kraj: string | null
  datumZacetka: string | null
  datumKonca: string | null
  /* Turnir: prijavljenih; liga: ekip. */
  udelezencev: number
  /* Liga: dvokrožno (true) / enokrožno; turnir: null. */
  dvokrozno: boolean | null
  napredekVrsta: VrstaNapredka
  napredekTrenutno: number
  napredekVseh: number
  /* 0-100, za palico. */
  napredekDelez: number
  cakaVrsta: VrstaCakanja | null
  cakaStevilo: number | null
  cakaDatum: string | null
}

export interface CakaPregledaDto {
  vrsta: VrstaCakanja
  stevilo: number
  vrstaTekmovanja: VrstaTekmovanjaPregleda
  idTekmovanja: number
  imeTekmovanja: string
  /* Zapisniki: kolo in dan najzgodnejšega srečanja; žreb: začetek turnirja. */
  kolo: number | null
  datum: string | null
  /* Rezultati: dogodki s čakajočimi tekmami; zapisniki: »Savinja : Maribor II«. */
  podrobnosti: string[]
  /* Rezultati: kje se turnir igra (»četrtfinale«). */
  faza: string | null
  /* Kam vodi gumb: rezultati → dogodek z največ čakajočimi tekmami,
     zapisniki → najzgodnejše čakajoče srečanje; sicer null. */
  idDogodka: number | null
  idSrecanja: number | null
}

export interface TerminPregledaDto {
  vrsta: VrstaTekmovanjaPregleda
  idTekmovanja: number
  imeTekmovanja: string
  datum: string
  /* Turnir: dvorana ali kraj. */
  kraj: string | null
  /* Kolo lige: zaporedno kolo, srečanj tistega dne in ura prvega (»18:00«;
     null = ura ni določena). */
  kolo: number | null
  steviloSrecanj: number | null
  ura: string | null
}

export interface ArhivSezoneDto {
  sezona: string
  lig: number
  turnirjev: number
  udelezencev: number
  tekem: number
}

export interface OrganizatorPregledDto {
  ime: string | null
  klub: string | null
  sezona: string
  organiziraOdSezone: string | null
  skupajTekmovanj: number
  /* null = račun nima veljavnega organizatorskega paketa. */
  paket: Paket | null
  lige: KvotaDto | null
  turnirji: KvotaDto | null
  naslednjaSezonaOd: string
  udelezencev: number
  odigranihTekem: number
  tekmovanja: TekmovanjePregledaDto[]
  caka: CakaPregledaDto[]
  prihaja: TerminPregledaDto[]
  naslednje: TerminPregledaDto | null
  arhiv: ArhivSezoneDto[]
}

/* Izbran cikel pri preklopu plačevanja (igralec). */
export interface NarocninaCiklusVnos {
  ciklus: CiklusPlacila | null
}

/* Obnova preklicane naročnine: igralec ob obnovi izbira plačevanje (`ciklus`),
   organizator paket (`paket`). Obe polji sta neobvezni; brez njiju se obnova
   nadaljuje z že začetim. */
export interface NarocninaObnovaVnos {
  ciklus?: CiklusPlacila | null
  paket?: Paket | null
}

/* Zamenjava organizatorskega paketa: višji velja takoj, nižji ob obnovi. */
export interface NarocninaPaketVnos {
  paket: Paket
}

/* Odgovor na zamenjavo paketa (SpremembaPaketaDto): posodobljena naročnina in
   znesek, ki ga je Stripe pri tem zaračunal. `doplacilo` je zapisano samo pri
   nadgradnji; znižanje danes ne stane nič, zato je takrat null. */
export interface SpremembaPaketaDto {
  narocnina: NarocninaDto
  doplacilo: number | null
}

export interface PotrditevKodeVnos {
  email: string
  koda: string
}

/* Kaj se je zgodilo po pravilni kodi: račun je povezan (prijava), čaka
   skrbnikovo kodo ali administratorja. */
export interface PotrditevOdgovorDto {
  povezan: boolean
  potrebnaKodaSkrbnika: boolean
  organizator: boolean
  /* Zadnji dan preizkusa Premium, ki se je začel s povezavo (ISO); null, če
     preizkusa ni (račun ni povezan niti začasno ali je naročnino že imel). */
  preizkusDo: string | null
  /* Račun navijača je potrjen in pripravljen (administratorja ne čaka). */
  navijac: boolean
  /* Račun čaka na administratorja, do odločitve pa že deluje kot povezan. */
  zacasno: boolean
  /* Paket, ki ga račun že plačuje (Stripe), sicer null. Ob registraciji z naslovom plačanega
     računa velja tisti račun, ne ravnokar izpolnjeni. */
  placanPaket: Paket | null
  placanCiklus: CiklusPlacila | null
}

export type NamenKode = 'EPOSTA' | 'SKRBNIK' | 'GESLO'

export interface NovoGesloVnos {
  email: string
  koda: string
  geslo: string
}

/* Kdo je račun povezal z igralcem: administrator ali samodejno ujemanje. */
export type VirPovezave = 'ADMIN' | 'SAMODEJNO'

export interface SpremembaGeslaVnos {
  staro: string
  novo: string
}

/* Administrator nastavi geslo tujemu računu (brez starega gesla). */
export interface NastavitevGeslaVnos {
  geslo: string
}

/* Račun osebe (igralca ali organizatorja) v administratorjevem pregledu. */
export interface RacunIgralcaDto {
  id: number
  email: string
  /* Loči račun igralca od organizatorja (potrjevanje je različno). */
  vloga: Vloga
  prijavljenoIme: string | null
  prijavljeniPriimek: string | null
  klubZelja: string | null
  /* Potrjen klub organizatorja (pri igralcu null). */
  idKlub: number | null
  /* Klub računa: pri organizatorju potrjeni klub, pri igralcu klub povezanega
     igralca (račun sam kluba nima). */
  klub: string | null
  status: StatusRacuna
  aktiven: boolean
  /* Povezani igralec; pri čakajočem računu je povezava začasna (do odločitve). */
  idIgralec: number | null
  imeIgralca: string | null
  /* Navedeni datum rojstva (pogled je samo administratorjev). */
  prijavljeniDatumRojstva: string | null
  /* Nepotrjene registracije se same izbrišejo; admina ne zaposlujejo. */
  emailPotrjen: boolean
  /* null = skrbnik ni potreben; false = še čaka; true = soglasje dano. */
  skrbnikPotrjen: boolean | null
  virPovezave: VirPovezave | null
  povezanOb: string | null
  ustvarjenOb: string
  /* Naročnina računa, vedno izpolnjena (RacunIgralcaDto.NarocninaRacuna). */
  narocnina: NarocninaRacuna
  predlogi: PredlogIgralcaDto[]
  /* Zakaj račun igralca čaka na administratorja (isto kot v e-pošti); null, če ne čaka. */
  razlogCakanja: string | null
  /* Oseba je najdeni zapis ob registraciji zavrnila (»Ni moj zapis«). */
  niMojZapis: boolean
  /* Samo organizator: administrator mu je odprl branje listkov s fotografije (V89). */
  branjeListkov: boolean
  /* Zadnja prijava: prva overjena zahteva po vsaj 30 minutah mirovanja. */
  zadnjaPrijava: string | null
  prijavNaZadnjih30Dni: number
  /* Samo organizator z organizatorskim paketom. */
  poraba: PorabaPaketa | null
  /* Najnovejši prvi, največ 8. */
  dnevnik: DogodekRacuna[]
}

export interface PorabaPaketa {
  lige: { uporabljeno: number; najvec: number }
  turnirji: { uporabljeno: number; najvec: number }
}

export interface DogodekRacuna {
  ob: string
  tekst: string
}

/* Naročnina računa v administratorjevem pregledu. `paket` je null samo pri
   organizatorju brez zapisa (paket se zabeleži šele s plačilom); igralec brez
   zapisa je BREZPLACNO. `obdobjeDo` je koledarski dan (ISO). */
export interface NarocninaRacuna {
  paket: Paket | null
  status: StatusNarocnine | null
  ciklus: CiklusPlacila | null
  obdobjeDo: string | null
  /* Ali paket zdaj daje pravice; preklicana ostane true do konca obdobja. */
  veljavna: boolean
}

/* Administratorjeva potrditev organizatorja: (neobvezni) klub. */
export interface PotrditevOrganizatorjaVnos {
  idKlub: number | null
}

/* Kako dobro šifrant pozna datum rojstva igralca. */
export type NatancnostDatuma = 'TOCEN' | 'SAMO_LETNIK' | 'UGIBAN' | 'NEZNAN'

export interface PredlogIgralcaDto {
  idIgralec: number
  polnoIme: string
  klub: string | null
  zeImaRacun: boolean
  /* Na igralca čaka (začasno povezan) še en račun; potrditev tega ga izrine. */
  cakaDrugRacun: boolean
  /* Datum iz šifranta (pogled je samo administratorjev); null, če ni znan. */
  datumRojstva: string | null
  natancnostDatuma: NatancnostDatuma
  /* Ali navedeni datum šifrantu ne nasprotuje (enak, isti letnik, ugiban ali neznan). */
  datumSeUjema: boolean
}

/* Vrstica globalne lestvice igralcev (po Turnirko ratingu). */
export interface LestvicaIgralcaDto {
  idIgralca: number
  /* Igralec se povsod bere kot "Jan Petrič" (polnoIme); ločena ime in priimek
     sta urejevalni ključ, po katerem strežnik razvrsti izenačene. */
  ime: string
  priimek: string
  polnoIme: string
  klub: string | null
  idKluba: number | null
  rating: number | null
  odigrane: number
  zmage: number
  porazi: number
  /* Koliko mest je igralec pridobil (+) ali izgubil (−) v zadnjem mesecu;
     null, če ga pred mesecem na lestvici še ni bilo. */
  premik: number | null
  /* Razlika Turnirko ratinga proti stanju pred 30 dnevi; null z istim razlogom
     kot premik. */
  spremembaRatinga: number | null
  /* Spol izbere lestvico (moška/ženska), starostni pas pa kategorijo v
     filtru; oba sta lahko null. Pas je isti kot pri prijavah na dogodek
     (StarostniPas, sezonsko pravilo PST). */
  spol: Spol | null
  starostniPas: StarostniPas | null
  /* Do sedem točk Turnirko ratinga čez zadnjih 12 mesecev (najstarejša prva). */
  potekRatinga: number[]
  /* Lige, v katerih je igralec v kadru katere od ekip (filter "Moje lige"). */
  idjiLig: number[]
  /* Ali igralec še ni odigral treh tekem na uradnem ali klubskem tekmovanju.
     Rekreativci so svoja lestvica; prehod med tekmovalce je trajen. */
  rekreativec: boolean
}

/* Obvestila po kolu (GET/PUT /obvestila): ali jih račun želi, ali ima potrjen
   naslov in za katere lige bi jih dobil (nezaključene: IGRA = v kadru ekipe,
   SPREMLJA = izbor računa). */
export interface ObvestilaDto {
  poKolu: boolean
  emailPotrjen: boolean
  lige: { id: number; ime: string; sezona: string | null; razlog: 'IGRA' | 'SPREMLJA' }[]
}

/* Povzetek ene lige za sklop "Moje lige" na domači strani. */
export interface DomovLigaDto {
  id: number
  ime: string
  sezona: string | null
  status: StatusTekmovanja
  odigranihKol: number
  vsehKol: number
  /* Tri vrstice lestvice: vrh, igralcu s Premium pa njegova ekipa s sosedama
     (ena gor in ena dol; na vrhu dve dol, na dnu dve gor). */
  vrh: VrhLigeDto[]
  /* Koliko ekip ima lestvica - po tem vmesnik ve, da je zadnja vrstica dno. */
  ekip: number
  naslednje: NaslednjeKoloDto | null
  /* Liga je na seznamu, ker prijavljeni igralec v njej nastopa (Premium:
     kader ekipe) — ne zaradi izbora ali izloga zveze. Po tem sklop sme reči
     »Moje lige«. */
  izEkipe: boolean
}

export interface VrhLigeDto {
  mesto: number
  ekipa: string
  odigrane: number
  tocke: number
  /* V kadru te ekipe je prijavljeni igralec s Premium. */
  moja: boolean
}

/* Igralec, ki ga račun spremlja (sklop »Moj igralec« na domači strani, V57).
   Vse to je že javno na profilu igralca; zasebnih analiz (forma, nasprotniki,
   napoved) v povzetku ni. */
export interface DomovIgralecDto {
  idIgralec: number
  polnoIme: string
  /* Ločeno, ker priimka z več besedami iz polnega imena ni mogoče zanesljivo
     izluščiti. */
  ime: string
  priimek: string
  klub: string | null
  rating: number | null
  /* Isti zapis kot v glavi profila, da se mesti ne moreta razhajati. */
  uvrstitev: ProfilUvrstitev
  /* Zadnje tri odigrane tekme, najnovejša prva. */
  zadnje: TekmaProfila[]
  naslednjeSrecanje: NaslednjeSrecanjeIgralca | null
  prihajajociTurnir: PrihajajociTurnirIgralca | null
  /* Igralec je v družini računa (V59): vmesnik ponudi zasebno statistiko na profilu. */
  druzina: boolean
  /* Izidi zadnjih 5 odigranih tekem, najnovejša prva. */
  forma: ('Z' | 'P')[]
  /* Bilanca tekoče sezone (isti rez kot sezonski zapisnik); null brez tekem. */
  sezona: { zmage: number; porazi: number } | null
  /* Javna profilna slika (V56); null, kadar je ni. */
  zgostitev: string | null
}

/* Srečanje ekipe igralca (igralec v njem ne igra nujno: kader je lahko širši
   od postave). »zacetek« je lahko prazen. */
export interface NaslednjeSrecanjeIgralca {
  idSrecanje: number
  idLiga: number
  liga: string
  kolo: number
  zacetek: string | null
  ekipa: string
  nasprotnik: string
  doma: boolean
}

export interface PrihajajociTurnirIgralca {
  idTurnir: number
  ime: string
  datum: string
  status: StatusTekmovanja
}

/* Zakaj turnir stoji v sklopu »Turnirji« domače strani igralca s Premium
   (IzborTurnirjev v zaledju). */
export type RazlogTurnirja =
  | 'PRIJAVLJEN'
  | 'PRIHAJA_PRIMEREN'
  | 'ZADNJI'
  | 'V_TEKU'
  | 'KOLEGI'
  | 'PRIMEREN'
  | 'OSTALO'

export interface DomovTurnirDto {
  idTurnir: number
  razlog: RazlogTurnirja
}

export interface NaslednjeKoloDto {
  kolo: number
  datum: string | null
}

/* Naključni par za semafor »1 na 1«. Strežnik jamči, da sta igralca med sabo
   že odigrala vsaj eno tekmo (izjema je baza brez odigranih tekem). */
export interface NakljucniParDto {
  prvi: number
  drugi: number
}

/* Pregled "1 na 1" med dvema igralcema (izidi z vidika prvega). */
export interface DvobojDto {
  prvi: DvobojIgralec
  drugi: DvobojIgralec
  odigrane: number
  zmagePrvega: number
  zmageDrugega: number
  niziPrvega: number
  niziDrugega: number
  tekme: DvobojTekma[]
}

export interface DvobojIgralec {
  id: number
  /* Izpis je povsod "Nejc Vrhovnik"; ločena ime in priimek sta tu zato, ker
     izbirnik pod semaforjem teče abecedno po priimku. */
  ime: string
  priimek: string
  polnoIme: string
  klub: string | null
  rating: number | null
}

export interface DvobojTekma {
  idTekme: number
  /* Ligaška tekma (tekma_srecanja) ali turnirska (tekma) — id-ji prihajajo iz
     različnih tabel, zato je za enolični ključ potrebno oboje. */
  ligaska: boolean
  /* Ime turnirja oz. lige. */
  tekmovanje: string
  /* Ime dogodka oz. »N. kolo · Domači – Gostje«. */
  del: string
  /* Začetek turnirja oz. dan odigranega srečanja; null, kadar datuma ni. */
  datum: string | null
  niziPrvega: number
  niziDrugega: number
  zmagalPrvi: boolean
  izidTip: IzidTekme | null
  /* Sprememba Turnirko ratinga z vidika vsakega igralca (null, če ni obračunana). */
  spremembaPrvega: number | null
  spremembaDrugega: number | null
}

/* Zadnja odigrana tekma (za "Zadnji rezultati" na domači strani). */
export interface ZadnjaTekmaDto {
  idTekme: number
  turnir: string
  dogodek: string
  igralec1: string
  klub1: string | null
  igralec2: string
  klub2: string | null
  nizi1: number
  nizi2: number
  zmagalPrvi: boolean
  izidTip: IzidTekme | null
  spremembaElo1: number | null
  spremembaElo2: number | null
}

/* ---------- Vnosni DTO-ji ---------- */

export interface TurnirVnos {
  ime: string
  postnaSt: number | null
  dvorana: string | null
  datumZacetka: string | null
  datumKonca: string | null
  opombe: string | null
  /* null = privzeto (KLUBSKO). */
  raven: RavenTekmovanja | null
}

export interface DogodekVnos {
  ime: string
  spolKategorija: SpolKategorija
  starostnaKategorija: string | null
  privzetoSteviloNizov: number
  prijavnina: number | null
  rokPrijave: string | null
  /* DVOJICE zahtevajo izločilni sistem (takojšnje izpadanje). */
  disciplina: Disciplina
  sistemTekmovanja: SistemTekmovanja
  /* Obvezni pri sistemu SKUPINE, sicer se ne upoštevata. */
  steviloSkupin: number | null
  velikostSkupine: number | null
  /* Ekipni dogodek: format je obvezen; prag zmag null = privzeti (večina tekem). */
  formatSrecanja?: FormatSrecanja | null
  zmagZaSrecanje?: number | null
  /* Izločilna mreža s tekmo za 3. mesto (poraženca polfinalov). */
  tekmaZaTretjeMesto?: boolean | null
  /* SV regija: število nivojev (null = glede na število prijav). */
  steviloNivojev?: number | null
}

export interface IgralecVnos {
  ime: string
  priimek: string
  spol: Spol
  datumRojstva: string
  email: string | null
  telefonskaSt: string | null
  igralnaRoka: IgralnaRoka | null
  ntzsLicenca: string | null
  drzavljanstvo: string | null
  naslov: string | null
  postnaSt: number | null
  idKlub: number | null
  /* Igralec pride iz rekreacije: rating začne pri 800 namesto pri starostnem
     sidru. Ni oznaka lestvice rekreativcev (ta se izpelje iz tekem). */
  rekreativniVstop: boolean
  /* Vpisani datum rojstva je približek (npr. 1. 1. letnika, da igralec spada v
     kategorijo, v kateri igra), ne točen podatek. Takega datuma strežnik ne
     šteje za dokaz o osebi: račun se z zapisom ne poveže sam, primerjava
     dvojnikov ga ne šteje za »enak datum«. */
  datumRojstvaUgiban: boolean
}

/* Podatki vpisa, po katerih strežnik išče podobne igralce. Datum rojstva je
   neobvezen: pri ugibanem datumu se ne pošlje, ker o datumu ne vemo nič. */
export type PodobniVnos = Pick<IgralecVnos, 'ime' | 'priimek' | 'spol'> &
  Partial<Pick<IgralecVnos, 'datumRojstva'>>

export interface KlubVnos {
  ime: string
  kratica: string | null
}

export interface KrajVnos {
  postnaSt: number
  ime: string
}

/* Tocke enega niza, npr. 11:7. */
export interface NizVnos {
  tocke1: number
  tocke2: number
}

/* Vnos rezultata tekme. izidTip null pomeni normalno odigrano tekmo;
   za posebne izide je obvezen zmagovalecStran (1 ali 2). */
export interface VnosRezultata {
  izidTip: IzidTekme | null
  dobljeniNizi1: number | null
  dobljeniNizi2: number | null
  zmagovalecStran: 1 | 2 | null
  nizi: NizVnos[] | null
  /* Prepis števila nizov za to tekmo (3, 5 ali 7); null pusti, kar je določil dogodek. */
  steviloNizov: number | null
}

/* Kaj naj popravek naredi s tistim, kar je po tekmi že teklo. */
export type NacinPopravka =
  | 'IZBRISI_IZIDE'
  | 'ZAMENJAJ_IGRALCA'
  | 'PODRI_NASLEDNJI_DEL'
  | 'OHRANI_NASLEDNJI_DEL'

export interface TekmaPosledice {
  id: number
  oznaka: string
  udelezenec1: string
  udelezenec2: string
  nizi1: number
  nizi2: number
  izidTip: IzidTekme | null
}

export type VrstaNaslednjegaDela = 'ZREBI' | 'IZLOCILNI' | 'FINALNE_SKUPINE'

export interface NaslednjiDelPopravka {
  vrsta: VrstaNaslednjegaDela
  /* Skupina (nivo) pri sistemu SV regija. */
  nivo: number | null
  /* Koliko izidov se izgubi, če se del podre. */
  vnesenihTekem: number
  vrstniRedPrej: string[]
  vrstniRedPotem: string[]
}

/* Kaj bi popravek naredil; strežnik ga izračuna brez zapisa. Izbire so prazne,
   kadar odločitve ni treba. */
export interface PopravekPredogledDto {
  zamenjanZmagovalec: boolean
  stariZmagovalec: string
  novZmagovalec: string
  izbire: NacinPopravka[]
  odvisneZIzidom: TekmaPosledice[]
  odvisnihBrezIzida: number
  naslednjiDel: NaslednjiDelPopravka | null
  dogodekZakljucen: boolean
  stejeVRating: boolean
}

/* ---------- Oznake za prikaz (tu so sumniki dovoljeni) ---------- */

export const OZNAKE_STATUS_TEKMOVANJA: Record<StatusTekmovanja, string> = {
  PRIPRAVA: 'Priprava',
  V_TEKU: 'V teku',
  ZAKLJUCEN: 'Zaključen',
}

export const OZNAKE_SPOL: Record<Spol, string> = {
  MOSKI: 'Moški',
  ZENSKI: 'Ženski',
}

/* Pasovi so izključujoči, zato napis pove RAZPON let in ne le številke:
   »U15« bere organizator kot »do 15«, v seznamu pa so v tem pasu samo 13- in
   14-letniki (mlajši so v svojem). Starost je ta iz PST — na 31. december
   leta, v katerem se sezona začne. */
export const OZNAKE_STAROSTNI_PAS: Record<StarostniPas, string> = {
  U11: 'U11 (do 10 let)',
  U13: 'U13 (11–12)',
  U15: 'U15 (13–14)',
  U17: 'U17 (15–16)',
  U19: 'U19 (17–18)',
  U21: 'U21 (19–20)',
  CLANI: 'Člani (21–39)',
  VETERANI: 'Veterani (40+)',
}

/* Kratka oznaka za vrstico seznama, kjer pas stoji med klubom in ratingom:
   za razpon let tam ni prostora, »CLANI« pa je koda in ne beseda. */
export const OZNAKE_PASU_KRATKO: Record<StarostniPas, string> = {
  U11: 'U11',
  U13: 'U13',
  U15: 'U15',
  U17: 'U17',
  U19: 'U19',
  U21: 'U21',
  CLANI: 'člani',
  VETERANI: 'veterani',
}

/* Vrstni red pasov od najmlajšega navzgor - v oknu filtrov po pogostosti
   nimajo smisla (U13 nad U11 bi bilo branje po številu, ne po starosti). */
export const VRSTNI_RED_STAROSTNIH_PASOV: StarostniPas[] = [
  'U11',
  'U13',
  'U15',
  'U17',
  'U19',
  'U21',
  'CLANI',
  'VETERANI',
]

export const OZNAKE_DISCIPLINA: Record<Disciplina, string> = {
  POSAMICNO: 'Posamično',
  DVOJICE: 'Dvojice',
  EKIPNO: 'Ekipno',
}

export const OZNAKE_SPOL_KATEGORIJA: Record<SpolKategorija, string> = {
  MOSKI: 'Moški',
  ZENSKE: 'Ženske',
  MESANO: 'Mešano',
  KDORKOLI: 'Kdorkoli',
}

/* Katere kategorije sme dogodek te discipline imeti. »Mešano« je pravilo o
   sestavi PARA, zato pri posamičnem tekmovanju ni izbira — isto pravilo
   varuje CHECK v shemi in TurnirjiStoritev. */
export function kategorijeZaDisciplino(disciplina: Disciplina): SpolKategorija[] {
  return disciplina === 'DVOJICE'
    ? ['MOSKI', 'ZENSKE', 'MESANO', 'KDORKOLI']
    : ['MOSKI', 'ZENSKE', 'KDORKOLI']
}

export const OZNAKE_IGRALNA_ROKA: Record<IgralnaRoka, string> = {
  LEVA: 'Leva',
  DESNA: 'Desna',
}

export const OZNAKE_IZID: Record<IzidTekme, string> = {
  IGRANO: 'Odigrano',
  PROSTO: 'Prosto',
  BREZ_BOJA: 'Brez boja (w.o.)',
  PREDAJA: 'Predaja',
  DISKVALIFIKACIJA: 'Diskvalifikacija',
}

export const OZNAKE_STATUS_PRIJAVE: Record<StatusPrijave, string> = {
  PRIJAVLJEN: 'Prijavljen',
  ODJAVLJEN: 'Odjavljen',
  DISKVALIFICIRAN: 'Diskvalificiran',
  REZERVA: 'Rezerva',
  ODSTOPIL: 'Odstopil',
}

export const OZNAKE_SISTEM: Record<SistemTekmovanja, string> = {
  IZLOCILNI: 'Izločilni (single-elimination)',
  KROZNI: 'Krožni (vsak z vsakim)',
  SKUPINE_IZLOCILNI: 'Skupine + izločilni',
  SKUPINE: 'Skupine po jakosti (TOP)',
  SKUPINE_ZA_MESTA: 'Skupine + finalne skupine za mesta',
  SV_REGIJA: 'SV regija (Skupine po 16, žrebi za vsa mesta)',
}

/* Kratke oznake sistemov za značke. */
export const OZNAKE_SISTEM_KRATKO: Record<SistemTekmovanja, string> = {
  IZLOCILNI: 'Izločilni',
  KROZNI: 'Krožni',
  SKUPINE_IZLOCILNI: 'Skupine + izločilni',
  SKUPINE: 'Skupine po jakosti',
  SKUPINE_ZA_MESTA: 'Skupine za mesta',
  SV_REGIJA: 'SV regija',
}

/* Še krajše oznake za mono vrstico telefona, kjer sistem deli 350 px s
   številom prijav in odigranostjo ("Skup + izl · 8 skupin po 4 · 42/61"). */
export const OZNAKE_SISTEM_MOBI: Record<SistemTekmovanja, string> = {
  IZLOCILNI: 'Izločilni',
  KROZNI: 'Krožni',
  SKUPINE_IZLOCILNI: 'Skup + izl',
  SKUPINE: 'Skupine',
  SKUPINE_ZA_MESTA: 'Skup za mesta',
  SV_REGIJA: 'SV regija',
}

/* Izid tekme v nizih za izpis, npr. "3:1". Odigrana tekma z 0 : 0 je tekma, pri
   kateri uvoz iz Stupe pozna samo zmagovalca (vir nizov ni zapisal) - izpis
   "0:0" bi trdil izid, ki ga ni bilo, zato pove, da nizov ni. */
export function izidNizov(nizi1: number, nizi2: number, izidTip: IzidTekme | null): string {
  if (nizi1 === 0 && nizi2 === 0 && (izidTip === null || izidTip === 'IGRANO')) return 'brez nizov'
  return `${nizi1}:${nizi2}`
}

/* Koliko dobljenih nizov je potrebnih za zmago (npr. na 5 nizov -> 3). */
export function nizovZaZmago(steviloNizov: number): number {
  return Math.floor(steviloNizov / 2) + 1
}

/* ---------- Ligaska (ekipna) tekmovanja ---------- */

export type FormatSrecanja =
  | 'SNTL' | 'SNTL_PRVA' | 'SNTL_DVOJICE_SEDMA' | 'SNTL_PRVA_DVOJICE_CETRTA'
  | 'SNTL_BREZ_DVOJIC' | 'OLIMPIJSKI' | 'CORBILLON' | 'SAVINJA'
  | 'EKIPNI_DP' | 'POKAL_NTZS' | 'DSI'

/* Formata, ki ju pozna samo ekipni dogodek turnirja (liga ju zavrne). */
export const FORMATI_SAMO_TURNIR: FormatSrecanja[] = ['EKIPNI_DP', 'POKAL_NTZS']
export type StranEkipe = 'DOMACI' | 'GOST'
export type TipTekmeSrecanja = 'DVOJICE' | 'POSAMICNA'
export type StatusSrecanja = 'RAZPORED' | 'POTEKA' | 'KONCANO'
export type StatusTekmeSrecanja = 'CAKA' | 'KONCANA' | 'NEODIGRANA'

export const OZNAKE_FORMAT: Record<FormatSrecanja, string> = {
  SNTL: 'SNTL (3 igralci + dvojice)',
  SNTL_PRVA: 'SNTL 1. liga (dvojice + 6)',
  SNTL_DVOJICE_SEDMA: 'SNTL, dvojice sedma tekma',
  SNTL_PRVA_DVOJICE_CETRTA: 'SNTL 1. liga, dvojice četrta tekma',
  SNTL_BREZ_DVOJIC: 'SNTL brez dvojic (9 posamičnih)',
  OLIMPIJSKI: 'Olimpijski (3 igralci, 5 posamičnih)',
  CORBILLON: 'Corbillon (2 igralca + dvojice)',
  SAVINJA: 'Savinja liga (2 igralca, dvojice prve)',
  EKIPNI_DP: 'Ekipni DP (dvojice + 4 posamične)',
  POKAL_NTZS: 'Pokal NTZS (5 posamičnih)',
  DSI: 'DŠI (2 igralca, dvojice ob 1 : 1)',
}

/* Samo ime sistema, brez sestave v oklepaju (»SNTL (3 igralci + dvojice)« →
   »SNTL«) - za seznam lig, kjer gledalec sistem prepozna po imenu. Celoten
   opis ostane v obrazcu in pravilih lige. Imena so tudi brez oklepaja vsa
   različna, zato se možnosti filtra ne zlijejo. */
export function imeSistema(format: FormatSrecanja): string {
  return OZNAKE_FORMAT[format].replace(/\s*\(.*\)$/, '')
}

/* Vrstni red tekem — kot ga vrne FormatSrecanja.razpored() na strežniku.
   Obrazec ga izpiše in po njem omeji prag zmag, da ne ponudi nemogoče meje. */
export const RAZPORED_FORMATA: Record<FormatSrecanja, string[]> = {
  SNTL: ['dvojice', 'A-X', 'B-Y', 'C-Z', 'B-X', 'A-Z', 'C-Y', 'B-Z', 'C-X', 'A-Y'],
  SNTL_PRVA: ['dvojice', 'B-X', 'A-Z', 'C-Y', 'B-Z', 'C-X', 'A-Y'],
  SNTL_DVOJICE_SEDMA:
    ['A-X', 'B-Y', 'C-Z', 'B-X', 'A-Z', 'C-Y', 'dvojice', 'B-Z', 'C-X', 'A-Y'],
  SNTL_PRVA_DVOJICE_CETRTA: ['B-X', 'A-Z', 'C-Y', 'dvojice', 'B-Z', 'C-X', 'A-Y'],
  SNTL_BREZ_DVOJIC: ['A-X', 'B-Y', 'C-Z', 'B-X', 'A-Z', 'C-Y', 'B-Z', 'C-X', 'A-Y'],
  OLIMPIJSKI: ['A-X', 'B-Y', 'C-Z', 'A-Y', 'B-X'],
  CORBILLON: ['A-X', 'B-Y', 'dvojice', 'A-Y', 'B-X'],
  SAVINJA: ['dvojice', 'A-X', 'B-Y', 'A-Y', 'B-X'],
  EKIPNI_DP: ['dvojice', 'A-X', 'C-Z', 'A-Y', 'B-X'],
  POKAL_NTZS: ['A-Y', 'B-X', 'C-Z', 'A-X', 'B-Y'],
  DSI: ['A-X', 'B-Y', 'dvojice'],
}

/* Formati, pri katerih prag zmag določa pravilo tekmovanja (zaledje:
   FormatSrecanja.fiksniPragZmag). Obrazec prag zaklene na to vrednost, zaledje
   jo zahteva, zato drugačnega praga ne more ponuditi ne obrazec ne API. */
export const FIKSNI_PRAG_FORMATA: Partial<Record<FormatSrecanja, number>> = { DSI: 2 }

/* Koliko igralcev postavi format za mizo (A, B, C) - toliko jih mora imeti
   kader ekipe pred žrebom. Izpeljano iz razporeda, da se ne more raziti z
   njim (strežnik: FormatSrecanja.getStIgralcev). */
export function igralcevFormata(format: FormatSrecanja): number {
  return new Set(RAZPORED_FORMATA[format].filter((t) => t.includes('-')).map((t) => t[0])).size
}

/* Predloga uradnega ekipnega zapisnika (NTZS) za natis listkov lige. */
export type PredlogaLige = 'SNTL_1' | 'SNTL_23'

export const OZNAKE_PREDLOGA_LIGE: Record<PredlogaLige, string> = {
  SNTL_1: 'Ekipni zapisnik – 1. SNTL',
  SNTL_23: 'Ekipni zapisnik – 2./3. SNTL',
}

export interface LigaDto {
  id: number
  ime: string
  sezona: string | null
  spolKategorija: SpolKategorija
  formatSrecanja: FormatSrecanja
  steviloNizov: number
  zmagZaSrecanje: number | null
  dvokrozno: boolean
  tockeZmaga: number
  tockeNeodloceno: number
  tockePoraz: number
  /* Točke, ki se ekipi ob porazu brez borbe odštejejo od skupnih (Pravila SNTL: 1). */
  odbitekBrezBoja: number
  dovoljenoNeodloceno: boolean
  prepovedDvojneRegistracije: boolean
  /* Raven tekmovanja doloci tezo posamicnih tekem v Turnirko ratingu. */
  raven: RavenTekmovanja
  /* Žreb po parih: ekipe imajo jakostni vrstni red (EkipaDto.stNosilca) in
     razpored jih zveže v pare — zgornja polovica s spodnjo. */
  enakomernaRazvrstitev: boolean
  /* Ali je razpored vpisal organizator namesto žreba. Javno polje: stran lige
     to pove tudi gostu, ker je papirnati razpored že v rokah igralcev in mora
     biti razvidno, da gre za isti razpored in ne za nov naključni žreb. */
  rocniZreb: boolean
  predlogaListka: PredlogaLige
  /* Seme terminov: kdaj se igra prvo kolo (ISO datum-čas; ura prvega srečanja
     kola, 00:00 = ura ni določena) in na koliko dni sledijo naslednja. Iz njiju
     zaledje ob žrebu izračuna predvidene začetke srečanj. */
  zacetekPrvegaKola: string | null
  razmikDni: number | null
  /* Ure kola (»18:30«): kolo je večer, v katerem se ob vsaki uri odigra en
     krog krožnega sistema — vsaka ekipa ta večer igra toliko srečanj, kolikor
     je ur, kol pa je toliko manj. null = kolo je en krog (vsaka ekipa enkrat,
     vsa srečanja ob uri iz semena). */
  ureSrecanj: string[] | null
  idVisjaLiga: number | null
  visjaLigaIme: string | null
  stNapreduje: number
  stIzpade: number
  /* Kvalifikacije (V41): koliko ekip tik pod neposrednim napredovanjem (gor)
     oz. tik nad neposrednim izpadom (dol) igra kvalifikacije s sosednjo ligo. */
  stKvalifikacijeGor: number
  stKvalifikacijeDol: number
  /* Kar vidi gledalec: po razporedu je pred zacetkom lige "V pripravi". */
  status: StatusTekmovanja
  /* Dejanski status, po katerem streznik odloca; kontrole vmesnika berejo tega. */
  dejanskiStatus: StatusTekmovanja
  steviloEkip: number
  /* Napredek rednega dela: koliko kol ima razpored in koliko jih je za nami.
     Kolo je odigrano, ko je njegov datum mimo (kolo brez datuma, ko je končano
     vsako srečanje) — isto pravilo kot na domači strani (PotekLige v
     zaledju). Brez razporeda sta oba 0. */
  odigranihKol: number
  steviloKol: number
  /* Številke odigranih kol: razpored po njih označi trak kol, da se z glavo
     strani ne razideta. */
  odigranaKola: number[]
  /* privzeti način vodenja s tablicami (V91) */
  nacinTablic: NacinTablic
  /* Prvo kolo, ki še ni odigrano in ga termin ni prehitel (srečanje z
     nevpisanim izidom in starim datumom NI naslednje); null, ko ga ni.
     Končnica tu ne šteje — glavo po rednem delu nosi ona sama. */
  naslednje: { kolo: number; datum: string | null } | null
  /* Zadnji dan, ko je liga nekaj naredila: srečanje se je odigralo ali je bil
     njegov izid vpisan (ISO datum; null, ko takega datuma ni). Seznam lig po
     njem skrije zaključene lige za nazaj. */
  zadnjaAktivnost: string | null
  /* Ali liga stoji v sklopu »Lige« na domači strani (največ dve, izbere
     admin). Javno polje: po njem vmesnik ligo označi v izboru. */
  naDomaci: boolean
  /* Lastnistvo (glej TurnirDto). */
  idLastnik: number | null
  idKlubLastnik: number | null
  klubLastnik: string | null
  /* Končnica po rednem delu: koliko ekip (2, 4, 8) in koliko zmag odloči
     serijo; null = liga končnice nima. */
  koncnicaEkip: number | null
  koncnicaZmag: number | null
  /* Vir lige — uvožena liga je samo za branje. */
  vir: VirTekmovanja | null
  /* Liga KVALIFIKACIJ (V41): med katerima ligama se igra; pri navadni ligi
     null. Ekipe so kopije ekip obeh lig s kadri. */
  idKvalifikacijeVisja: number | null
  kvalifikacijeVisjaIme: string | null
  idKvalifikacijeNizja: number | null
  kvalifikacijeNizjaIme: string | null
  /* Opomba organizatorja pod naslovom lige (V52). */
  opombe: string | null
  /* Logotip lige (V54): glava strani, Turnirkov zapisnik, predogled povezave. */
  logotip: SlikaDto | null
}

export interface LigaVnos {
  ime: string
  sezona: string | null
  spolKategorija: SpolKategorija
  formatSrecanja: FormatSrecanja
  steviloNizov: number
  zmagZaSrecanje: number | null
  dvokrozno: boolean
  tockeZmaga: number
  tockeNeodloceno: number
  tockePoraz: number
  dovoljenoNeodloceno: boolean
  prepovedDvojneRegistracije: boolean
  raven: RavenTekmovanja
  enakomernaRazvrstitev: boolean
  predlogaListka: PredlogaLige
  /* Termini se vpišejo že ob ustvarjanju lige, ko ekip (in s tem števila kol)
     še ni — zato seme in ne seznam datumov. null = terminov ni. */
  zacetekPrvegaKola: string | null
  razmikDni: number | null
  /* Končnica (neobvezna): število ekip 2/4/8 in zmag za serijo 1–4. */
  koncnicaEkip: number | null
  koncnicaZmag: number | null
  /* Ure kola (vsaj dve, strogo naraščajoče; 00:00 = ura ni določena); null =
     kolo je en krog. Pravilo tekmovanja — po žrebu se zaklene. */
  ureSrecanj: string[] | null
  /* Mesto v piramidi ob NASTANKU lige (neobvezno); urejanje pravil ga ne
     bere — pozneje ga ureja PrehodiOkno. */
  prehodi?: PrehodiVnos | null
  /* Opomba organizatorja (V52); prazno = brez opombe. */
  opombe?: string | null
}

/* Ročni termini kol. Ločeno od LigaVnos iz istega razloga kot PrehodiVnos:
   pravila se po žrebu zaklenejo, kolo pa se sme prestaviti tudi sredi sezone.
   Termin kola dobijo vsa srečanja kola; kolo, ki ga seznam ne našteje, ostane
   nedotaknjeno, kolo z zacetek = null termin izgubi. Liga z urami srečanj
   našteje še posamezna srečanja — njihov začetek obvelja za terminom kola.

   Srečanje se v istem vnosu lahko PRESTAVI (V47): `kolo` je kolo, v katerem se
   bo igralo (različno od kola iz žreba ga prestavi, enako ga vrne), `cakaNaTermin`
   ga pusti brez dneva (kolo in začetek se prezreta), `razlog` pa je neobvezen
   javni opis. Začetek strežnik ne ugiba — poda ga vmesnik; `razlog` brez vrednosti
   obstoječega razloga ne spremeni, prazen niz ga zbriše.

   `dodatnaKola` so kola, dodana na konec razporeda (V86): seznam je CELOTNO novo
   stanje (tudi prazen), manjkajoče polje jih pusti pri miru. V `kola` se ne
   ponovijo. */
export interface TerminiVnos {
  kola: { kolo: number; zacetek: string | null }[]
  srecanja?: {
    id: number
    zacetek: string | null
    kolo?: number | null
    cakaNaTermin?: boolean
    razlog?: string | null
  }[]
  dodatnaKola?: DodatnoKoloDto[]
}

/* Kolo, ki ga je organizator dodal na konec razporeda. Dan ima vedno; ura 00:00
   pomeni, da ni določena. */
export interface DodatnoKoloDto {
  kolo: number
  zacetek: string
}

/* Ročno vpisan razpored lige: kdo s kom igra v katerem kolu. Ločeno od žreba,
   ker ne gre za pravilo tekmovanja, ampak za sam žreb — liga, ki se je doslej
   vodila na roke, ima pare že razdeljene in razposlane igralcem.
   Vsebovati mora CEL razpored; kola morajo teči od 1 naprej brez vrzeli.
   uraVKolu (0 = prva ura lige) šteje pri ligi z urami: ob kateri uri kola. */
export interface RocniRazporedVnos {
  srecanja: { kolo: number; idDomaci: number; idGost: number; uraVKolu?: number }[]
}

/* Predlog razporeda, kakršnega bi sestavil žreb — brez zapisa v bazo. Iz njega
   obrazec ročnega vpisa sestavi prazno mrežo (koliko kol in koliko srečanj je
   v kolu) in jo na zahtevo napolni s predlaganimi pari. uraVKolu pri ligi z
   urami pove, ob kateri uri kola se par igra (sicer 0). */
export interface ParRazporedaDto {
  kolo: number
  uraVKolu: number
  idDomaci: number
  domaci: string
  idGost: number
  gost: string
}

/* Mesto lige v piramidi. Ločeno od LigaVnos, ker so pravila po generiranju
   razporeda zaklenjena, povezave med ligami pa ostanejo popravljive.
   idNizjeLige = null pomeni »ne dotikaj se nižjih lig«. */
export interface PrehodiVnos {
  idVisjaLiga: number | null
  idNizjeLige: number[] | null
  stNapreduje: number
  stIzpade: number
  /* Kvalifikacije: koliko ekip tik pod napredovanjem oz. tik nad izpadom. */
  stKvalifikacijeGor: number
  stKvalifikacijeDol: number
}

/* Kako se igrajo kvalifikacije med ligama — izbere organizator, ko jih
   ustvari. Po parih (ena tekma, serija) se ekipe zvežejo križno, vsak z
   vsakim je mala liga, katere zgornja mesta igrajo v višji ligi. */
export type NacinKvalifikacij =
  | 'ENA_TEKMA'
  | 'SERIJA_DO_2'
  | 'SERIJA_DO_3'
  | 'VSAK_Z_VSAKIM'
  | 'VSAK_Z_VSAKIM_DVOKROZNO'

export const OZNAKE_NACINA_KVALIFIKACIJ: Record<NacinKvalifikacij, string> = {
  ENA_TEKMA: 'Ena tekma',
  SERIJA_DO_2: 'Serija do 2 zmag',
  SERIJA_DO_3: 'Serija do 3 zmag',
  VSAK_Z_VSAKIM: 'Vsak z vsakim',
  VSAK_Z_VSAKIM_DVOKROZNO: 'Vsak z vsakim, doma in v gosteh',
}

export interface KvalifikacijeVnos {
  idNizja: number
  nacin: NacinKvalifikacij
  /* Prazno = predlog strežnika (»Kvalifikacije Savinja liga A/B«). */
  ime: string | null
}

export interface UdelezenecKvalifikacij {
  idEkipa: number
  ekipa: string
  mesto: number
}

/* Kvalifikacije, kakršne bi nastale zdaj — iz trenutnih lestvic obeh lig
   (koncano = false) oz. končnih. ovire povedo, zakaj jih še ni mogoče
   ustvariti. pari so križni (najboljša višje lige z najslabšo nižje). */
export interface KvalifikacijePredlogDto {
  idVisja: number
  visja: string
  idNizja: number
  nizja: string
  izVisje: number
  izNizje: number
  koncano: boolean
  ekipeVisje: UdelezenecKvalifikacij[]
  ekipeNizje: UdelezenecKvalifikacij[]
  pari: { visja: UdelezenecKvalifikacij; nizja: UdelezenecKvalifikacij }[]
  ovire: string[]
  idKvalifikacije: number | null
  predlaganoIme: string
}

/* Klub je prazen pri »prosti« ekipi — zasedbi, ki v registru klubov nima
   zapisa in nastopa samo v tej ligi. */
export interface EkipaDto {
  id: number
  idKlub: number | null
  klub: string | null
  zaporedna: number
  ime: string | null
  prikazanoIme: string
  /* Mesto na jakostni lestvici lige (1 = najmočnejša). Pove kaj samo pri ligi
     z enakomerno razvrstitvijo, sicer je zgolj vrstni red vpisa. */
  stNosilca: number | null
  steviloKadra: number
}

/* Jakostni vrstni red ekip lige (enakomerna razvrstitev). Ločeno od EkipaVnos,
   ker se vrstni red ne ureja po eni ekipi, ampak kot celota — seznam mora
   našteti VSE ekipe lige natanko enkrat. */
export interface VrstniRedEkipVnos {
  idjiEkip: number[]
}

/* idKlub = null pomeni prosto ekipo; takrat je ime obvezno. */
export interface EkipaVnos {
  idKlub: number | null
  zaporedna: number | null
  ime: string | null
}

/* Preimenovanje obstoječe ekipe. Prazno ime pri klubski ekipi pomeni »brez
   lastnega imena« (ime iz kluba in zaporedne); prosta ekipa ga mora imeti. */
export interface EkipaImeVnos {
  ime: string | null
}

export interface KaderIgralecDto {
  id: number
  idIgralec: number
  polnoIme: string
  klub: string | null
  vrstniRed: number | null
  rating: number | null
  /* Bilanca posamičnih tekem igralca v tej ligi (dvojice ne štejejo). */
  zmage: number
  porazi: number
}

/* Tekma igralca v ligi z njegovega vidika (razteg v kadru). Srečanje - kolo,
   termin, ekipi - vzame vmesnik iz seznama srečanj lige. */
export interface TekmaIgralcaLigeDto {
  id: number
  idSrecanje: number
  /* Ekipa, za katero je igralec nastopil v tem srečanju. */
  idEkipa: number
  ekipa: string
  tip: TipTekmeSrecanja
  domaci: boolean
  /* Drugi igralec para pri dvojici, sicer null. */
  soigralec: string | null
  nasprotniki: string[]
  niziIgralca: number
  niziNasprotnika: number
  izidTip: IzidTekme | null
  /* null, dokler tekma ni odigrana. */
  zmaga: boolean | null
}

export interface KaderVnos {
  idIgralec: number
  vrstniRed: number | null
}

export interface LestvicaEkipeDto {
  mesto: number
  idEkipa: number
  ekipa: string
  /* Prazen pri prosti ekipi (brez kluba). */
  klub: string | null
  odigrane: number
  zmage: number
  neodlocene: number
  porazi: number
  dobljeneTekme: number
  prejeteTekme: number
  razlikaTekme: number
  dobljeniNizi: number
  prejetiNizi: number
  razlikaNizi: number
  tocke: number
  /* Kvalifikacije (V41): GOR tik pod napredovanjem, DOL tik nad izpadom. */
  cona: 'NAPREDUJE' | 'KVALIFIKACIJE_GOR' | 'KVALIFIKACIJE_DOL' | 'IZPADE' | null
}

/* Vrstica lestvice posameznikov ZNOTRAJ lige. Ratinga ni: ta teče čez vsa
   tekmovanja, tu pa štejejo samo posamične tekme te lige. Merilo so zmage,
   ob izenačenju uspešnost in razlika nizov (glej LestvicaLigeStoritev). */
export interface LestvicaIgralcaLigeDto {
  mesto: number
  idIgralec: number
  polnoIme: string
  /* Ekipa, za katero je v tej ligi največkrat nastopil. */
  ekipa: string | null
  odigrane: number
  zmage: number
  porazi: number
  odstotek: number
  dobljeniNizi: number
  prejetiNizi: number
}

/* Vrstica lestvice dvojic v ligi. Par je ena tekmovalna enota - ista dva
   igralca sta ista dvojica ne glede na stran; imeni sta urejeni abecedno. */
export interface LestvicaDvojiceDto {
  mesto: number
  idPrvi: number
  prvi: string
  idDrugi: number
  drugi: string
  ekipa: string | null
  odigrane: number
  zmage: number
  porazi: number
  odstotek: number
  dobljeniNizi: number
  prejetiNizi: number
}

export interface SrecanjeDto {
  id: number
  /* Liga oz. turnir (ekipna tekma turnirja), ki mu srečanje pripada. */
  idLiga: number | null
  idTurnir: number | null
  idDogodek: number | null
  idTekma: number | null
  kolo: number
  idEkipaDomaci: number
  domaci: string
  idEkipaGost: number
  gost: string
  dobljeneDomaci: number
  dobljeneGost: number
  status: StatusSrecanja
  predvidenZacetek: string | null
  /* Ura kola, ob kateri se srečanje igra (0 = prva ura lige); null pri kolu,
     ki je en krog. Po njej polnilo terminov vrne srečanju uro lige. */
  uraVKolu: number | null
  /* Tekma končnice: serija, krog in zaporedna tekma v seriji; null v rednem delu. */
  idSerija: number | null
  krogKoncnice: number | null
  tekmaVSeriji: number | null
  /* Srečanje ni bilo odigrano, izid je registriran (brez borbe). */
  brezBoja: boolean
  /* Izid je prenesen iz predtekmovanja (finalna skupina ekipnega DP): posamičnih
     tekem srečanje nima - odigrane so bile v predtekmovalni skupini. */
  prenesen: boolean
  /* Prestavitev (V47). `kolo` je kolo, v katerem se srečanje IGRA; izvirnoKolo
     je kolo iz žreba, kadar je srečanje prestavljeno (sicer null). */
  izvirnoKolo: number | null
  /* Prestavljeno brez novega termina: ne sodi v noben dan, zato ga razpored ne
     kaže v kolu, ampak v seznamu čakajočih. */
  cakaNaTermin: boolean
  /* Razlog prestavitve, ki ga je vpisal organizator; viden vsem. */
  razlogPrestavitve: string | null
}

export interface TekmaSrecanjaDto {
  id: number
  zaporedje: number
  tip: TipTekmeSrecanja
  oznaka: string
  domaci: string | null
  domaci2: string | null
  gost: string | null
  gost2: string | null
  /* Kratka oblika za ozka mesta (glava stolpca pri vnosu točk po nizih). */
  priimekDomaci: string | null
  priimekDomaci2: string | null
  priimekGost: string | null
  priimekGost2: string | null
  idDomaci: number | null
  idDomaci2: number | null
  idGost: number | null
  idGost2: number | null
  steviloNizov: number
  dobljeniNiziDomaci: number
  dobljeniNiziGost: number
  zmagovalecStran: StranEkipe | null
  izidTip: IzidTekme | null
  status: StatusTekmeSrecanja
  spremembaRatingaDomaci: number | null
  spremembaRatingaGost: number | null
  /* Točke po nizih po vrsti; prazen seznam, kadar niso vpisane (vnos je
     neobvezen — enako kot pri turnirjih). tocke1 so domačih, tocke2 gostov. */
  nizi: NizVnos[]
  /* Na tej strani igra kdo drug kot na mestu v začetni postavi. Izpelje ga
     strežnik; oznaka tekme (»A-Y«) ostane mesto v postavi. */
  menjavaDomaci: boolean
  menjavaGost: boolean
}

/* Menjava v eni tekmi, ki še čaka: posamična ima idDomaci in idGost, dvojice
   vse štiri. */
export interface MenjavaVnos {
  idDomaci: number
  idDomaci2: number | null
  idGost: number
  idGost2: number | null
}

export interface PostavaSrecanjaDto {
  stran: StranEkipe
  pozicija: string
  idIgralec: number
  polnoIme: string
  vDvojici: boolean
}

/* Kje srečanje je: liga (s sezono) ali turnir z dogodkom; opis pove mesto
   (»3. kolo«, »polfinale«, »končnica · finale · 1. tekma«). */
export interface KontekstSrecanja {
  tekmovanje: string
  sezona: string | null
  dogodek: string | null
  opis: string | null
  vir: VirTekmovanja | null
}

export interface SrecanjePodrobnoDto {
  srecanje: SrecanjeDto
  kontekst: KontekstSrecanja
  format: FormatSrecanja
  /* Pravilo tekmovanja, ne lastnost tekme: pred postavo tekem še ni, prazen
     zapisnik za tisk pa mora vedeti, koliko stolpcev za nize narisati. */
  steviloNizov: number
  pozicijeDomaci: string[]
  pozicijeGost: string[]
  izbiraDvojice: boolean
  stVDvojici: number
  postave: PostavaSrecanjaDto[]
  tekme: TekmaSrecanjaDto[]
  kaderDomaci: KaderIgralecDto[]
  kaderGost: KaderIgralecDto[]
}

export interface MestoVnos {
  stran: StranEkipe
  pozicija: string
  idIgralec: number
  vDvojici: boolean
}

export interface PostavaVnos {
  mesta: MestoVnos[]
  /* Para za dvojice (V91): igralca sta lahko drugačna od posamičnih. Brez njiju velja
     oznaka vDvojici na mestih. */
  parDomaci?: number[] | null
  parGost?: number[] | null
}

/* Končnica lige: serije vseh krogov (prvi krog po nosilskem redu rednega dela). */
export interface KoncnicaStran {
  idEkipa: number
  ekipa: string
  mesto: number | null
  zmage: number
  /* Pri kvalifikacijah liga, iz katere je ekipa prišla (mesto je mesto na
     NJENI lestvici); pri končnici null. */
  liga: string | null
}

export interface KoncnicaSerija {
  id: number
  krog: number
  par: number
  imeKroga: string
  stran1: KoncnicaStran | null
  stran2: KoncnicaStran | null
  idZmagovalec: number | null
  tekme: SrecanjeDto[]
}

export interface KoncnicaDto {
  ekip: number
  zmagZaSerijo: number
  /* Redni del je končan in končnice še ni — organizator jo lahko ustvari. */
  pripravljenaZaZacetek: boolean
  serije: KoncnicaSerija[]
}

export interface TerminSrecanjaVnos {
  zacetek: string | null
}

export interface VnosRezultataSrecanja {
  izidTip: IzidTekme | null
  dobljeniNiziDomaci: number | null
  dobljeniNiziGost: number | null
  zmagovalecStran: StranEkipe | null
  /* Točke po nizih (neobvezno); tocke1 so domačih, tocke2 gostov. */
  nizi: NizVnos[] | null
}

/* ---------- Profil igralca ---------- */

/* Javni del profila: izhaja iz že javnih rezultatov. */
export interface ProfilDto {
  glava: ProfilGlava
  pregled: ProfilPregled
  uvrstitev: ProfilUvrstitev
  graf: TockaGrafa[]
  tekme: TekmaProfila[]
  /* Tekme, zbrane po tekmovanju (kategorija turnirja oz. liga), najnovejše
     prve. Tekma v »tekme« nosi ključ svojega tekmovanja. */
  tekmovanja: TekmovanjeProfila[]
  /* Tekme dvojic so ločen seznam in ne štejejo v »pregled« ne v rating:
     izida para ni mogoče pripisati posamezniku. */
  dvojice: TekmaDvojic[]
}

export interface ProfilGlava {
  idIgralec: number
  polnoIme: string
  klub: string | null
  igralnaRoka: IgralnaRoka | null
  rating: number | null
}

export interface ProfilPregled {
  odigrane: number
  zmage: number
  porazi: number
  odstotekZmag: number
  dobljeniNizi: number
  prejetiNizi: number
  turnirskih: number
  ligaskih: number
}

export interface ProfilUvrstitev {
  mesto: number | null
  skupajIgralcev: number
  percentil: number | null
  klubskoPovprecje: number | null
  /* Na kateri lestvici je mesto: isti spol, tekmovalci (»Člani«) oz.
     rekreativci - isti obseg kot na strani Lestvica. */
  spol: Spol | null
  rekreativec: boolean
}

export type RazlogSpremembe = 'POSTAVITEV' | 'NEAKTIVNOST' | 'ZUNANJA_UVRSTITEV'

export const OZNAKE_RAZLOG: Record<RazlogSpremembe, string> = {
  POSTAVITEV: 'postavitev ratinga',
  NEAKTIVNOST: 'odbitek za neaktivnost',
  ZUNANJA_UVRSTITEV: 'zunanja uvrstitev',
}

export interface TockaGrafa {
  /* Trenutek obračuna ratinga — po njem so točke urejene. Datum tekme je
     "datum": pri uvoženi zgodovini so vsi obračuni nastali ob uvozu, zato se
     izpiše in po obdobju reže "datum", ne "kdaj". */
  kdaj: string
  /* Dan, na katerega sprememba VELJA: pri tekmi dan tekme (isti kot v
     vrstici seznama), pri odbitku za neaktivnost in pri postavitvi pa dan,
     ko je zapis začel veljati. null = tekma, ki ji vir datuma ne pove
     (datum ni znan; ne nadomeščaj ga s "kdaj", ta je čas preračuna). */
  datum: string | null
  vrednost: number
  sprememba: number
  idTekme: number | null
  ligaska: boolean
  nasprotnik: string | null
  /* Ime turnirja oz. lige in del (dogodek oz. kolo s parom ekip) — enak zapis
     kot v TekmaProfila. Prazna, kadar točka nima para v seznamu tekem. */
  tekmovanje: string | null
  del: string | null
  /* Zakaj je sprememba nastala, kadar ni posledica tekme. Prazen pri tekmah. */
  razlog: RazlogSpremembe | null
  /* Kako je sprememba nastala — po tem se izpiše razlaga. */
  nacin: NacinSpremembe
  /* Sestavine obrazca; prazne pri vseh načinih razen KORAK. */
  razclenitev: Razclenitev | null
  /* Od kod je številka in zakaj — samo pri zunanji uvrstitvi. Javna
     namenoma: ročno vpisana številka brez zapisanega vira je videti kot
     naklonjenost, z virom pa je trditev, ki jo lahko vsak preveri. */
  vir: string | null
  pojasnilo: string | null
}

/* Pet načinov, na katere se rating premakne. */
export type NacinSpremembe =
  | 'KORAK'
  | 'UVRSTITEV'
  | 'POSTAVITEV'
  | 'NEAKTIVNOST'
  | 'ZUNANJA_UVRSTITEV'

/* Sestavine ene spremembe po obrazcu koraka:
     sprememba = k × teža × (točke − pričakovano)
   Izid v nizih ne vstopa — zmaga je zmaga.
   To so natanko tiste številke, ki so spremembo naredile, in ne poznejši
   izračun — parametri sistema se lahko spremenijo, zapisana sprememba pa ne. */
export interface Razclenitev {
  k: number
  teza: number
  pricakovano: number
  /* Izid tekme: 1 zmaga, 0 poraz. */
  tocke: number
}

export interface TekmaProfila {
  idTekme: number
  ligaska: boolean
  datum: string | null
  tekmovanje: string
  del: string
  idNasprotnika: number
  nasprotnik: string
  klubNasprotnika: string | null
  niziZa: number
  niziProti: number
  zmaga: boolean
  izidTip: IzidTekme | null
  spremembaRatinga: number | null
  /* Ključ tekmovanja v ProfilDto.tekmovanja (»d12« kategorija turnirja,
     »l7« liga). */
  tekmovanjeKljuc: string
}

/* Nastop igralca na enem tekmovanju (kategorija turnirja ali liga). »mesto«
   je končno mesto v kategoriji (pri ligi ga ni), »mestoDo« zadnje mesto, ki
   ga deli z drugimi (polfinalista brez tekme za 3. mesto: 3 in 4). */
export interface TekmovanjeProfila {
  kljuc: string
  ligaska: boolean
  idTurnir: number | null
  idDogodek: number | null
  idLiga: number | null
  ime: string
  del: string
  datum: string | null
  zmage: number
  porazi: number
  spremembaRatinga: number | null
  mesto: number | null
  mestoDo: number | null
  udelezencev: number | null
}

/* Ena odigrana tekma dvojic z vidika lastnika profila: s kom je igral
   (soigralec) in proti kateremu paru. Spremembe ratinga ni. */
export interface TekmaDvojic {
  idTekme: number
  datum: string | null
  tekmovanje: string
  del: string
  idSoigralca: number | null
  soigralec: string | null
  nasprotnika: string
  niziZa: number
  niziProti: number
  zmaga: boolean
  izidTip: IzidTekme | null
}

/* Zasebni del profila: vidi ga samo igralec sam (in administrator). */
export interface ProfilZasebnoDto {
  nasprotniki: ProfilNasprotniki
  niziInTocke: ProfilNiziInTocke
  forma: ProfilForma
  poTekmovanjih: ProfilPoTekmovanjih
}

export interface Delez {
  oznaka: string
  odigrane: number
  zmage: number
  porazi: number
  odstotek: number
}

export interface ProfilNasprotnik {
  idIgralec: number
  polnoIme: string
  klub: string | null
  rating: number | null
  zmage: number
  porazi: number
}

export interface ProfilNasprotniki {
  protiDesnicarjem: Delez
  protiLevicarjem: Delez
  rokaNeznana: Delez
  protiMocnejsim: Delez
  protiPodobnim: Delez
  protiSibkejsim: Delez
  tekemZZnanimRatingom: number
  najboljsaZmaga: ProfilNasprotnik | null
  nemesis: ProfilNasprotnik | null
  najpogostejsi: ProfilNasprotnik | null
  poKlubih: Delez[]
}

export interface Razmerje {
  oznaka: string
  stevilo: number
  zmaga: boolean
}

export interface ProfilNiziInTocke {
  dobljeniNizi: number
  prejetiNizi: number
  razmerja: Razmerje[]
  odlocilniNiz: Delez
  /* »Zmage« so tu tekme brez izgubljenega niza, »porazi« vse ostale. */
  brezIzgubljenegaNiza: Delez
  /* Od »1. niz« do »7. niz«; število odigranih je število nizov na tem mestu. */
  poNizu: Delez[]
  tocke: ProfilTocke
}

/* Samo tekme (turnirske in ligaške) z vpisanimi točkami po nizih — vnos je
   povsod neobvezen. */
export interface ProfilTocke {
  steviloTekem: number
  tockeZa: number
  tockeProti: number
  odstotekTock: number
  povprecjeNaNiz: number
  najvecTockVNizu: number
  /* Tesni nizi (oba vsaj 9 točk) — približek izida 9:9 in več. */
  nizovPodPritiskom: number
  odstotekTockPodPritiskom: number
}

/* En koledarski mesec: dosežene zmage proti pričakovanim iz rating nasprotnikov.
   »mesec« je oblike »2026-04«. */
export interface ProfilMesec {
  mesec: string
  zmage: number
  pricakovaneZmage: number
}

export interface ProfilForma {
  zadnjih10: boolean[]
  trenutniNiz: number
  trenutniNizZmag: boolean
  najdaljsiNizZmag: number
  najdaljsiNizPorazov: number
  spremembaElo30dni: number | null
  najvisjiRating: number | null
  najvisjiRatingDatum: string | null
  poMesecih: ProfilMesec[]
}

export interface ProfilPoTekmovanjih {
  turnirji: Delez
  lige: Delez
  doma: Delez
  vGosteh: Delez
  poPoziciji: Delez[]
  poFazi: Delez[]
  dvojice: Delez
}

/* ---------- Napoved tekme ("kaj prinese tekma proti njemu") ---------- */

/* Položaj, v katerem napoved ni cela resnica. Strežnik ga poimenuje, vmesnik
   iz njega napiše poved — isto pravilo kot pri NacinSpremembe. */
export type OpozoriloNapovedi = 'BREZ_RATINGA' | 'PRVI_DAN'

/* Ena stran napovedi. »k« je K faktor igralca za to tekmo: last igralca in ne
   tekme, zato je lahko za vsako stran drugačen. */
export interface NapovedStran {
  idIgralec: number
  polnoIme: string
  klub: string | null
  rating: number
  stTekem: number
  k: number
  vrnitev: boolean
  opozorila: OpozoriloNapovedi[]
}

/* Kaj bi izid (zmaga ali poraz lastnika profila) naredil obema ratingoma.
   Izid v nizih ne šteje, zato sta možna izida samo dva. */
export interface NapovedIzid {
  sprememba: number
  rating: number
  spremembaNasprotnika: number
  ratingNasprotnika: number
}

/* Oba izida za eno raven tekmovanja. Ravni ni mogoče dobiti z množenjem v
   vmesniku: vsak zmnožek je zaokrožen posebej (Math.rint v zaledju). */
export interface NapovedRaven {
  raven: RavenTekmovanja
  teza: number
  zmaga: NapovedIzid
  poraz: NapovedIzid
}

export interface NapovedTekmeDto {
  jaz: NapovedStran
  nasprotnik: NapovedStran
  /* Pričakovana verjetnost zmage lastnika profila v odstotkih — »pričakovano«
     iz obrazca in razlog, zakaj zmaga proti močnejšemu prinese več. */
  pricakovanOdstotek: number
  ravni: NapovedRaven[]
}

/* ---------- Javna razlaga ratinga (/o-ratingu) ---------- */

/* Številke pravil iz istih konstant, ki jih bere obračun — stran jih ne
   zapiše na roko, ker se ob umeritvi spremenijo. */
export interface PravilaRatingaDto {
  kOsnovni: number
  pribitekNeustaljen: number
  pragUstaljen: number
  pribitekNovinec: number
  pragNovinec: number
  pribitekVrnitev: number
  mesecevZaVrnitev: number
  tekemPoVrnitvi: number
  ravni: { raven: RavenTekmovanja; teza: number }[]
  /* Po toliko mesecih brez tekme je skupaj odbitih toliko točk. */
  odbitki: { mesecev: number; skupaj: number }[]
  mesecevDoSkritja: number
  rekreativniZacetek: number
  navideznihTekem: number
  pragRekreativca: number
  spodnjaMeja: number
  /* Verjetnost zmage boljšega pri razliki od −600 do +600 po 10 — decimalna,
     iz nje stran nariše krivuljo, stolpce in odstotke. */
  napovedi: { razlika: number; verjetnost: number }[]
  /* Sidra za starosti 8–45 (drsnik novinca). */
  sidra: { spol: Spol; starost: number; vrednost: number }[]
  /* Mladinski pasovi: za igralce, mlajše od `mlajsiOd`; veteran je od `veteraniOd`. */
  kategorije: { pas: StarostniPas; mlajsiOd: number }[]
  veteraniOd: number
}

/* Preizkus ene tekme dveh izmišljenih igralcev; ravni so iste vrstice kot v
   zasebni napovedi na profilu. */
export interface IzracunTekmeDto {
  pricakovanOdstotek: number
  /* Ista verjetnost, nezaokrožena: iz nje stran izpiše račun (K × teža × (izid − p)). */
  pricakovano: number
  k: number
  kNasprotnika: number
  ravni: NapovedRaven[]
}

/* Preizkus prvega dne novinca: rating po vsaki tekmi in razlika do prejšnje. */
export interface PrviDanNovincaDto {
  izhodisce: number
  koraki: {
    ratingNasprotnika: number
    zmaga: boolean
    rating: number
    sprememba: number
    /* Rating je izračunan znova iz vseh izidov dneva (od druge tekme naprej). */
    uvrstitev: boolean
    /* Kje bi bil novinec, če bi se tekme seštevale kot navadni koraki (črtkana črta). */
    ratingSestevek: number
  }[]
}

/* ---------- Koledar ---------- */

export type VrstaKoledarja = 'TURNIR' | 'LIGA'

/* Kdo igra v enem srečanju kola. */
export interface KoledarPar {
  idSrecanje: number
  domaci: string
  gost: string
}

/* En vnos koledarja: turnir ali ENO KOLO lige (in ne posamezno srečanje —
   termin je last kola, zato bi se ime lige v istem dnevu ponovilo petkrat).
   Turnir lahko traja več dni: takrat sta »datum« in »datumKonca« različna in
   koledar označi ves razpon. */
export interface KoledarVnosDto {
  vrsta: VrstaKoledarja
  /* Id turnirja oz. lige — iz njega vmesnik sestavi pot in barvo vnosa. */
  id: number
  ime: string
  datum: string
  datumKonca: string
  /* Termin kola z uro (samo liga); 00:00 pomeni, da ura ni določena. */
  zacetek: string | null
  kolo: number | null
  kraj: string | null
  dvorana: string | null
  sezona: string | null
  klub: string | null
  status: StatusTekmovanja
  /* Samo turnir: datum je mimo, odigranega ni nič (kot TurnirDto). */
  cakaNaRezultate: boolean
  srecanja: KoledarPar[]
}

/* ---------- Zavihek »Zanimivosti« turnirja oz. lige ---------- */

/* Igralec, kot ga izpiše vrstica zavihka. Klub je posnetek ob nastopu (pri
   turnirju klub ob prijavi), ne trenutni klub igralca. */
export interface StatOseba {
  idIgralec: number
  polnoIme: string
  klub: string | null
}

/* Pas kazalnikov na vrhu zavihka. »tock« je prazen, kadar točk po nizih ni
   vpisal nihče (vnos je povsod neobvezen); »dogodkov« nosi turnir, »ekip« liga. */
export interface StatStevilke {
  igralcev: number
  klubov: number
  tekem: number
  nizov: number
  tock: number | null
  dogodkov: number | null
  ekip: number | null
  tekemDvojic: number
}

export interface StatVzpon {
  oseba: StatOseba
  pridobil: number
  odigranih: number
  koncni: number
}

export interface StatPresenecenje {
  zmagovalec: StatOseba
  ratingZmagovalca: number
  porazenec: StatOseba
  ratingPorazenca: number
  razlika: number
  izid: string
  kontekst: string
}

export interface StatZid {
  oseba: StatOseba
  dobljeni: number
  prejeti: number
  odigrane: number
}

export interface StatDelavec {
  oseba: StatOseba
  odigrane: number
  zmage: number
  dvojic: number
}

export interface StatKlub {
  ime: string
  zmage: number
  odigrane: number
  igralcev: number
}

/* Preobrat: tekma, dobljena po zaostanku 0 : 2 v nizih. */
export interface StatObrat {
  zmagovalec: StatOseba
  porazenec: StatOseba
  izid: string
  nizi: string
  kontekst: string
}

export interface StatNajdaljsiNiz {
  prvi: StatOseba
  drugi: StatOseba
  tockePrvi: number
  tockeDrugi: number
  zaporedna: number
  kontekst: string
}

export interface StatNajdaljsaTekma {
  zmagovalec: StatOseba
  porazenec: StatOseba
  izid: string
  tock: number
  nizov: number
  kontekst: string
}

export interface StatPrviNaslov {
  oseba: StatOseba
  dogodek: string
}

export interface StatNaNoz {
  idSrecanje: number
  kolo: number
  domaci: string
  gost: string
  dobljeneDomaci: number
  dobljeneGost: number
  odlocil: StatOseba | null
  koliko: number
}

export interface StatGostovanje {
  ekipa: string
  zmage: number
  srecanj: number
  odstotek: number
}

export interface StatNosilec {
  ekipa: string
  oseba: StatOseba
  zmage: number
  porazi: number
}

export interface StatDvojica {
  prvi: StatOseba
  drugi: StatOseba
  zmage: number
  porazi: number
}

/* Vsaka postavka je lahko prazna in se takrat NE izriše — uvožena zgodovina
   brez ratingov, liga brez vpisanih točk in turnir v prvi uri nimajo istih
   podatkov, izpis »ni podatka« pa je slabši od odsotnosti vrstice. */
export interface StatistikaTekmovanjaDto {
  dovoljPodatkov: boolean
  vTeku: boolean
  stejeVElo: boolean
  stevilke: StatStevilke | null
  vzponi: StatVzpon[]
  presenecenje: StatPresenecenje | null
  zid: StatZid[]
  delavci: StatDelavec[]
  klubi: StatKlub[]
  /* Vsi preobrati, najbolj borben (največ točk) prvi. */
  obrati: StatObrat[]
  najdaljsiNiz: StatNajdaljsiNiz | null
  najdaljsaTekma: StatNajdaljsaTekma | null
  prviNaslovi: StatPrviNaslov[]
  naNoz: StatNaNoz | null
  gostje: StatGostovanje[]
  nosilci: StatNosilec[]
  dvojica: StatDvojica | null
}

/* Razdelki zavihka »Zanimivosti«, ki jih organizator lahko skrije gledalcem.
   Imena so ista kot v zaledju (PostavkaZanimivosti), v istem vrstnem redu kot
   so prikazani. */
export type PostavkaZanimivosti =
  | 'STEVILKE'
  | 'PRESENECENJE'
  | 'OBRATI'
  | 'NAJDALJSI_NIZ'
  | 'NAJDALJSA_TEKMA'
  | 'NA_NOZ'
  | 'DVOJICA'
  | 'PRVI_NASLOVI'
  | 'VZPONI'
  | 'ZID'
  | 'DELAVCI'
  | 'KLUBI'
  | 'GOSTJE'
  | 'NOSILCI'

/* Razdelki, ki na tem tekmovanju sploh nastanejo (razdelki), in tisti, ki so
   gledalcem skriti (skrite). Skritih, ki na tekmovanju ne nastanejo, ni. */
export interface ZanimivostiNastavitveDto {
  razdelki: PostavkaZanimivosti[]
  skrite: PostavkaZanimivosti[]
}

/* ---------- Uvoz iz Stupe (samo admin) ---------- */

export type IzidUvoza = 'USPEH' | 'BREZ_SPREMEMB' | 'ZAVRNJENO' | 'NAPAKA'

export interface UvozZagonDto {
  id: number
  zunanjiId: string
  ime: string
  zgostitev: string
  izvedel: string | null
  zacetekOb: string
  konecOb: string | null
  /* Prazen, dokler zagon teče. */
  izid: IzidUvoza | null
  /* JSON: števci, napake, opozorila, preverbe ("OK …", "NAPAKA …", "RAZLIKA …"). */
  povzetek: string | null
}

/* Samodejni uvoz iz Stupe: stanje urnika in poročilo zadnjega zagona. */
export type StanjeSamodejnegaTurnirja =
  | 'UVOZEN' | 'PRIPRAVLJEN' | 'CAKA_ADMINA' | 'CAKA_IZIDE' | 'SPREMENJEN' | 'NAPAKA'

export interface PorociloSamodejnegaUvoza {
  zacetek: string
  konec: string
  /* poskusni zagon: vse preverjeno, nič zapisano */
  poskus: boolean
  izvedel: string | null
  poskusov: number
  napaka: string | null
  lige: {
    idDogodka: number
    idLiga: number
    ime: string
    napaka: string | null
    vpisana: { idSrecanje: number | null; ekipi: string; izid: string; zacetek: string | null; noviIgralci: string[] }[]
    cakajo: { kaj: string; razlog: string }[]
    brezIzida: string[]
    razlike: string[]
    opombe: string[]
  }[]
  turnirji: {
    idDogodka: number
    ime: string
    datum: string | null
    stanje: StanjeSamodejnegaTurnirja
    idTurnir: number | null
    razlogi: string[]
    noviIgralci: string[]
  }[]
  opombe: string[]
  zeJavljeno: string[]
}

export interface SamodejniUvozDto {
  /* ali urnik teče; ročni zagon dela vedno */
  vklopljen: boolean
  naslednji: string | null
  tece: boolean
  zadnji: PorociloSamodejnegaUvoza | null
}

export interface SezonaUvozaDto {
  id: number
  ime: string | null
  tekoca: boolean
}

export const OZNAKE_IZIDA_UVOZA: Record<IzidUvoza, string> = {
  USPEH: 'Uvoženo',
  BREZ_SPREMEMB: 'Brez sprememb',
  ZAVRNJENO: 'Zavrnjeno',
  NAPAKA: 'Napaka',
}

export interface UvozDogodekDto {
  id: number
  ime: string
  vrsta: 'TURNIR' | 'LIGA'
  zacetek: string | null
  konec: string | null
  sezona: string | null
  idTurnir: number | null
  idLiga: number | null
  /* Turnir, ki se ob tem dogodku vodi v Turnirku (V85): tak se ne uvaža. */
  idVodenega: number | null
  zadnjiUvoz: UvozZagonDto | null
}

/* ---------- Vodenje ob Stupi (V85): prenos žreba in prepis izidov ---------- */

export interface KandidatStupe {
  id: number
  ime: string
  zacetek: string | null
  konec: string | null
  objavljen: boolean
  predlagan: boolean
  /* Turnir v Turnirku, ki ta dogodek že ima. */
  zaseden: number | null
}

export interface PovezavaStupeDto {
  idDogodkaStupe: number | null
  imeStupe: string | null
  prenesenoOb: string | null
  kandidati: KandidatStupe[]
}

export type VrstaDelaZreba = 'SKUPINE' | 'VSAK_Z_VSAKIM' | 'MREZA' | 'FINALNE_SKUPINE' | 'VRSTNI_RED'
export type StanjeDelaZreba = 'NOVO' | 'SPREMENJENO' | 'ENAKO' | 'ZAKLENJENO' | 'CAKA_IZIDE'

export interface DelZreba {
  vrsta: VrstaDelaZreba
  stanje: StanjeDelaZreba
  igralcev: number
  skupin: number
  tekem: number
  spremembe: string[]
}

export interface ManjkajociIzid {
  skupina: string | null
  igralec1: string
  igralec2: string
  /* null: izida nima niti Stupa */
  izid: string | null
}

export interface KategorijaPrenosa {
  idKategorije: number
  idDogodek: number | null
  ime: string
  disciplina: Disciplina | null
  sistem: SistemTekmovanja | null
  /* Zakaj se kategorija ne prenese; null = lahko. */
  zadrzek: string | null
  cakaOdlocitev: boolean
  zapisano: boolean
  deli: DelZreba[]
  manjkajociIzidi: ManjkajociIzid[]
  opozorila: string[]
}

export interface PrenosZrebaDto {
  idDogodkaStupe: number
  imeStupe: string | null
  posnetek: string
  kategorije: KategorijaPrenosa[]
  odlocitve: OdlocitevIstovetnosti[]
  noviIgralci: NovIgralecUvoza[]
}

export interface PrenosZrebaZahteva {
  idDogodkaStupe: number
  /* null = nov posnetek (samo predogled) */
  posnetek: string | null
  odlocitve: OdlocitevUvoza[]
  kategorije: number[] | null
  prevzemiIzide: number[] | null
}

export interface TekmaPrepisa {
  id: number
  sklop: string
  kolo: number
  igralec1: string
  igralec2: string
  zmagovalecStran: number
  izidTip: IzidTekme
  nizi1: number
  nizi2: number
  tocke: { tocke1: number; tocke2: number }[]
  odtis: string
  vpisano: boolean
  vpisanoOb: string | null
  /* Izid je bil vpisan, potem pa v Turnirku popravljen. */
  popravljen: boolean
}

export interface PrepisStupaDto {
  idTurnir: number
  imeTurnirja: string
  idDogodkaStupe: number
  imeStupe: string | null
  kategorije: { idDogodek: number; ime: string; tekme: TekmaPrepisa[] }[]
}

export interface RazlikaPrepisa {
  idTekma: number
  kategorija: string
  sklop: string
  igralec1: string
  igralec2: string
  turnirko: string
  stupa: string
}

export interface PreverbaPrepisa {
  seznam: PrepisStupaDto
  potrjenih: number
  razlike: RazlikaPrepisa[]
}

export interface UgotovitevUvoza {
  vrsta: string
  stevilo: number
  primeri: string[]
}

export interface KandidatIstovetnosti {
  idIgralec: number
  polnoIme: string
  rojstvo: string | null
  licenca: string | null
  klub: string | null
}

/* Kaj mora admin vpisati za novega igralca, ker vir tega nima. */
export type ManjkajociPodatek = 'IME' | 'ROJSTVO' | 'SPOL'

export interface OdlocitevIstovetnosti {
  idOsebe: number
  ime: string | null
  rojstvo: string | null
  spol: string | null
  licenca: string | null
  klub: string | null
  razlog: string
  kandidati: KandidatIstovetnosti[]
  /* Razdelitev imena za novega igralca; null pri imenu iz ene besede. */
  predlogIme: string | null
  predlogPriimek: string | null
  manjka: ManjkajociPodatek[]
}

export interface NovIgralecUvoza {
  idOsebe: number
  polnoIme: string
  ime: string
  priimek: string
  zanesljivo: boolean
  rojstvo: string | null
  licenca: string | null
  klub: string | null
}

/* Preverba uskladitve z virom. Obvezna ob neujemanju ustavi uvoz; neobvezna
   (uradni vrstni red izenačenih) se samo pokaže. */
export interface PreverbaUvoza {
  podrocje: string
  opis: string
  ujemanje: boolean
  obvezna: boolean
  podrobnosti: string | null
}

export interface PorociloUvozaDto {
  stevci: Record<string, number>
  napake: UgotovitevUvoza[]
  opozorila: UgotovitevUvoza[]
  odlocitve: OdlocitevIstovetnosti[]
  noviIgralci: NovIgralecUvoza[]
  preverbe: PreverbaUvoza[]
}

export interface PredogledUvozaDto {
  idDogodka: number
  ime: string | null
  posnetek: string
  zgostitev: string
  enakKotZadnjic: boolean
  dovoljuje: boolean
  idTurnir: number | null
  idLiga: number | null
  porocilo: PorociloUvozaDto
  /* Prazni turnirji iz koledarja, ki jih sme PRVI uvoz turnirja prevzeti
     namesto novega (najboljši prvi); prazno, ko jih ni ali je že uvoženo. */
  kandidatiPrevzema: KandidatPrevzema[]
  /* Predlagan kandidat; null, kadar ga po imenu ni mogoče izbrati brez dvoma. */
  predlaganPrevzem: number | null
}

export interface KandidatPrevzema {
  id: number
  ime: string
  zacetek: string | null
  konec: string | null
  kraj: string | null
}

/* Odločitev o istovetnosti: idIgralec = igralec v registru, null = nov igralec.
   Novemu igralcu admin sme vpisati ime in priimek, datum rojstva in spol -
   vpisano povozi vir. */
export interface OdlocitevUvoza {
  idOsebe: number
  idIgralec: number | null
  ime: string | null
  priimek: string | null
  datumRojstva: string | null
  spol: Spol | null
}

export interface UvozZahtevaDto {
  posnetek: string | null
  odlocitve: OdlocitevUvoza[]
  vsili: boolean
  /* prazen turnir iz koledarja, ki ga uvoz prevzame; null = nov turnir */
  prevzemiTurnir?: number | null
}

export interface IzidUvozaDto {
  idZagona: number
  izid: IzidUvoza
  idTurnir: number | null
  idLiga: number | null
  preracunanihTekem: number | null
  napaka: string | null
  porocilo: PorociloUvozaDto | null
}

/* ---------- Vzdrževanje Turnirko ratinga (samo admin) ---------- */

/* Izid ponovnega preračuna. `od` je meja, od katere je tekel: pri preračunu od
   začetka je to 1. 1. 1900 (VrstaRatinskeTekme.BREZ_DATUMA v zaledju), ker
   tekme brez znanega datuma veljajo takrat. */
export interface PreracunPorociloDto {
  od: string
  obracunanihTekem: number
  /* Stanje PO preračunu (in ne število obnovljenih stanj) — pri preračunu od
     začetka je dnevnik takrat prazen in bi bila druga številka vedno 0. */
  igralcevZRatingom: number
}

/* Izid uveljavljanja zapadlih odbitkov za neaktivnost. */
export interface NeaktivnostPorociloDto {
  prizadetihIgralcev: number
  zapisanihOdbitkov: number
  odbitihTock: number
}

/* ---------- Branje listkov s fotografije (V68, docs/pravila/branje-listkov.md) ---------- */

export type StanjeBranja = 'V_VRSTI' | 'PREBRANO' | 'NAPAKA' | 'POTRJENO' | 'ZAVRZENO'

/* Kako je branje našlo tekmo: koda na listku, prebrana imena, izbral organizator. */
export type PrepoznavaTekme = 'KODA' | 'IMENA' | 'ROCNO'

/* Točke niza v straneh tekme (1 = udelezenec1); null = celice ni bilo mogoče
   prebrati. Negotova celica je bila popravljena, prečrtana ali težko berljiva. */
export interface NizPredlogaDto {
  tocke1: number | null
  tocke2: number | null
  negotovo1: boolean
  negotovo2: boolean
  neveljaven: boolean
}

/* Predlog izida iz listka. pripravljen = brez opozoril in negotovih celic,
   potrdi se lahko z enim dotikom. */
export interface PredlogIzidaDto {
  izidTip: IzidTekme
  dobljeniNizi1: number | null
  dobljeniNizi2: number | null
  zmagovalecStran: 1 | 2 | null
  nizi: NizPredlogaDto[]
  opozorila: string[]
  pripravljen: boolean
}

export interface TekmaListkaDto {
  tekma: TekmaDto
  idDogodka: number
  imeDogodka: string
  oznakaSkupine: string | null
  /* turnir tekme: pult bere tudi listke turnirjev s skupnimi mizami (V78) */
  idTurnir: number
  imeTurnirja: string
}

/* Tekma, ki bi lahko bila na listku (tekma ni bila prepoznana sama). */
export interface KandidatListkaDto {
  tekma: TekmaListkaDto
  obrnjeno: boolean
  predlog: PredlogIzidaDto
}

export interface BranjeListkaDto {
  id: number
  stanje: StanjeBranja
  ustvarjenoOb: string
  prebranoOb: string | null
  imaSliko: boolean
  prepoznava: PrepoznavaTekme | null
  tekma: TekmaListkaDto | null
  predlog: PredlogIzidaDto | null
  kandidati: KandidatListkaDto[]
  /* Imeni, kot ju je prebral bralnik (pove, zakaj tekma ni najdena). */
  prebranoLevo: string | null
  prebranoDesno: string | null
  napaka: string | null
  popravljeno: boolean | null
  /* V vrsti predolgo (obviselo): sme se prebrati znova. */
  obviselo: boolean
  /* Naključna kontrola (V69): predlog ni za en dotik, pregleda se v celoti. */
  kontrola: boolean
  /* Lega celic na poravnanem listku za izrez ob poljih (F4.1); null brez slike. */
  celice: CeliceListkaDto | null
  /* Levi stolpec listka je udeleženec 2 prepoznane tekme (listek brez kode). */
  obrnjeno: boolean
  /* Številka mize iz okenca listka (S1); null, če je okence prazno ali ga listek nima. */
  prebranaMiza: number | null
  /* Zapis v okencu mize je težko berljiv. */
  negotovaMiza: boolean
  /* S2: fotografijo je poslal sodnik s svojim telefonom. */
  poslalSodnik: boolean
  /* Sodnik je izid potrdil (pri predpregledu je predlog sodnikov izid). */
  sodnikPotrdil: boolean
  /* Sodnik je spremenil prebrano - organizator naj pogleda fotografijo. */
  sodnikSpremenil: boolean | null
  /* Miza, kot jo je potrdil sodnik. */
  mizaSodnika: number | null
}

/* Celice na poravnanem listku (px slike sirina × visina, vključno z robom);
   vrstica = [levo x0, y0, x1, y1, desno x0, y0, x1, y1] v stolpcih listka. */
export interface CeliceListkaDto {
  sirina: number
  visina: number
  nizi: number[][]
  rezultat: number[]
  /* Okence mize [x0, y0, x1, y1] (S1); null pri listku in branju pred S1. */
  miza?: number[] | null
}

export interface BranjaTurnirjaDto {
  branja: BranjeListkaDto[]
  potrjenih: number
  brezPopravka: number
  /* Stikalo »Sodniki slikajo listke« (S2); null = izklopljeno. */
  sodnikiListki: SodniskaPotrditev | null
}

/* Sodnik slika listek (S2): PREDPREGLED - izid počaka organizatorja (en dotik);
   VELJA_TAKOJ - izid gre v tekmovanje ob sodnikovi potrditvi. */
export type SodniskaPotrditev = 'PREDPREGLED' | 'VELJA_TAKOJ'

/* Kode QR za tisk listkov dogodka (samo organizator in admin). Ko sodniki slikajo
   listke, ima vsak list hrbtno stran s kodo do strani za sodnika (/s). */
export interface KodeListkovDto {
  sodnikiListki: SodniskaPotrditev | null
  /* id tekme -> »TK:<id>:<skrivnost>« */
  kode: Record<string, string>
}

/* Odgovor na sodnikovo fotografijo: zeton je samo v pomnilniku strani (ne v
   naslovu, localStorage ali sessionStorage). */
export interface SodnikPoslanoDto {
  idBranja: number
  zeton: string
}

/* Branje listka, kot ga vidi sodnik: samo tisto, kar je na listku v njegovih rokah. */
export interface SodniskoBranjeDto {
  id: number
  stanje: StanjeBranja
  napaka: string | null
  dogodek: string
  del: string | null
  igralec1: string | null
  igralec2: string | null
  steviloNizov: number
  predlog: PredlogIzidaDto | null
  prebranaMiza: number | null
  negotovaMiza: boolean
  poklicanaMiza: number | null
  izidZeVpisan: boolean
  velja: SodniskaPotrditev | null
  sodnikPotrdil: boolean
}

export interface StanjeBranjaListkovDto {
  omogoceno: boolean
  razlog: string | null
}

/* Način potrditve za meritev (V69): gumb v vrsti ali okno z obrazcem. */
export type NacinPotrditve = 'EN_DOTIK' | 'OBRAZEC'

export interface PotrditevBranjaVnos {
  idTekme: number | null
  izid: VnosRezultata
  /* Sled pregleda za meritev: koliko časa je organizator porabil za listek. */
  casPregledaMs?: number | null
  nacin?: NacinPotrditve | null
}

/* Meritev branja listkov (F1, samo admin); pomen števil v MeritevBranjaDto.java. */
export interface CeliceMeritve {
  pravZanesljive: number
  pravNegotove: number
  narobeNegotove: number
  narobeZanesljive: number
}

export interface CasiMeritve {
  izmerjenih: number
  mediana: number | null
  p90: number | null
  enDotik: number
  medianaEnDotik: number | null
  obrazec: number
  medianaObrazec: number | null
}

export interface SkupinaMeritve {
  oznaka: string
  idTurnir: number | null
  datum: string | null
  branj: number
  prebranih: number
  neuspelih: number
  potrjenih: number
  brezPopravka: number
  pripravljenih: number
  izmerjenih: number
  tihihNapak: number
  kontrol: number
  kontrolZNapako: number
  celice: CeliceMeritve
  casi: CasiMeritve
}

export interface MeritevBranjaDto {
  od: string
  doDatuma: string
  idTurnir: number | null
  skupaj: SkupinaMeritve
  poTurnirjih: SkupinaMeritve[]
  poMrezah: SkupinaMeritve[]
  /* sodnik s svojim telefonom (S2) in pult, vedno oba v tem vrstnem redu */
  poViru: SkupinaMeritve[]
}

/* Zlati nabor in zadnja meritev bralnika nad njim. */
export interface StanjeNaboraDto {
  listkov: number
  najvec: number
  tece: boolean
  obdelanih: number
  vseh: number
  zacetek: string | null
  konec: string | null
  mreza: string | null
  rezultat: SkupinaMeritve | null
  napaka: string | null
  /* isto samo za listke, katerih števke niso v učenju (pisava, ki je mreža ni videla) */
  preizkusni: SkupinaMeritve | null
  /* in za listke, na katerih se je mreža učila */
  ucni: SkupinaMeritve | null
  diagnoza: DiagnozaNaboraDto | null
}

/* Diagnostika branja nad zlatim naborom (24. 11. 2026, docs/pravila/branje-listkov.md). */
export type VzrokNapakeBranja = 'NI_CRNILA' | 'CRNILO_V_PRAZNI' | 'RAZREZ' | 'MREZA' | 'IZBIRA_RAZREZA' | 'PRAVILA'

export interface DiagnozaNaboraDto {
  preizkusni: DelDiagnozeDto
  ucni: DelDiagnozeDto
}

export interface DelDiagnozeDto {
  listkov: number
  celic: number
  napacnih: number
  vzroki: { vzrok: VzrokNapakeBranja; tihih: number; ujetih: number }[]
  stevke: {
    celicZZapisom: number
    /* celice, ki jih razrez ne razdeli na pravo število števk (v učenje ne pridejo) */
    brezRazreza: number
    stevk: number
    prav: number
    poStevkah: { stevka: number; vseh: number; prav: number; zamenjave: { prebrano: number; krat: number }[] }[]
  }
  umerjenostMreze: RazredUmerjenostiDto[]
  umerjenostKoncna: RazredUmerjenostiDto[]
  napake: NapacnaCelicaDto[]
}

export interface RazredUmerjenostiDto {
  od: number
  doMeje: number
  celic: number
  prav: number
}

export interface NapacnaCelicaDto {
  niz: number
  stran: 'levo' | 'desno'
  napisano: number | null
  prebrano: number | null
  vzrok: VzrokNapakeBranja
  tiha: boolean
  zaupanje: number
  /* PNG izrez celice (base64) ali null */
  slika: string | null
}

/* Ena različica mreže števk v zgodovini učenja (F6.4). Natančnosti so deleži 0-1:
   preizkusne števke (niso bile v učenju), zlati nabor (celice celih listkov) in
   MNIST (splošne oblike). natancnost je null pri prekinjenem učenju. */
export interface RazlicicaMrezeDto {
  id: number
  ustvarjenoOb: string
  nacin: 'NOC' | 'ROCNO'
  vzorcev: number
  preizkusnih: number | null
  natancnostPrej: number
  natancnost: number | null
  mnistPrej: number | null
  mnist: number | null
  zlatih: number | null
  zlatiPrej: number | null
  zlati: number | null
  trajanjeMs: number | null
  sprejeta: boolean
  prekinjena: boolean
  razlog: string | null
  umaknjenaOb: string | null
}

/* Mreža števk v uporabi, tekoče učenje in zgodovina (F6.4, samo admin). */
export interface MrezeStevkDto {
  /* id različice v uporabi; null = vgrajena (naučena samo na MNIST) */
  vUporabi: number | null
  uciSe: boolean
  ucenjeOd: string | null
  nacinUcenja: 'NOC' | 'ROCNO' | null
  sporocilo: string | null
  sporociloOb: string | null
  novihStevk: number
  najmanjNovih: number
  stevkVUcenju: number
  stevkVadnice: number
  /* pred tem časom »Uči zdaj« ni mogoč (premor med zagoni) */
  uciZdajOd: string | null
  razlicice: RazlicicaMrezeDto[]
  /* Povprečno števk na potrjen listek; null, dokler listkov ni (ocenaListkovBrezNapake). */
  stevkNaListek: number | null
}

/* Napake mreže števk (F6.6, samo admin): preizkusne števke po števkah in sumljive
   oznake učnih števk (NapakeMrezeDto v zaledju). */
export interface ZamenjavaStevkeDto {
  prebrano: number
  krat: number
}

export interface NapakePoStevkiDto {
  stevka: number
  preizkusnih: number
  pravVgrajena: number
  pravVUporabi: number
  zamenjave: ZamenjavaStevkeDto[]
}

export interface StevkaNapakeDto {
  id: number
  vrednost: number
  prebrano: number
  verjetnost: number
  /* sivine 28 × 28 (base64, 0 = papir) */
  slika: string
  idVadnica: number | null
  listek: boolean
}

export interface NapakeMrezeDto {
  /* null = v uporabi je vgrajena (stolpca sta enaka) */
  vUporabi: number | null
  preizkusnih: number
  ucnih: number
  poStevkah: NapakePoStevkiDto[]
  napakVseh: number
  /* toliko napak je največ prikazanih za vsako napisano števko */
  najvecNaStevko: number
  napake: StevkaNapakeDto[]
  drugacnihUcnih: number
  pragSumljive: number
  sumljive: StevkaNapakeDto[]
  /* preizkusne števke po viru (potrjen listek, vadnica, ostalo) */
  poViru: { vir: 'LISTEK' | 'VADNICA' | 'OSTALO'; preizkusnih: number; pravVUporabi: number; pravVgrajena: number }[]
}

/* Vadnica števk (V70, samo admin): list A4, ki ga izpolni ena oseba. */
export interface VadnicaDto {
  id: number
  stevk: number
  praznih: number
  preskocenih: number
  odobrena: boolean
  ustvarjenoOb: string
  odobrenoOb: string | null
  /* Različica postavitve lista (pomozno/vadnica.ts): vrstice in okenca pregleda. */
  razlicica: number
}

export interface SeznamVadnicDto {
  listi: VadnicaDto[]
  /* Odobrene števke vadnice, ki gredo v nočno učenje. */
  stevkVUcenju: number
}

/* Števka lista za pregled: okence (vrstica × stolpcev + stolpec; stolpcev je 10
   v različici 1 in 8 v različici 2), prava vrednost, sivine 28 × 28 (base64), ali
   jo mreža že zdaj bere prav. */
export interface StevkaVadniceDto {
  id: number
  okence: number
  vrednost: number
  slika: string
  mrezaPrav: boolean
}

export interface VadnicaPodrobnoDto {
  list: VadnicaDto
  stevke: StevkaVadniceDto[]
}

/* ---------- Mize turnirja in klicanje tekem (M1, M2; docs/pravila/mize.md) ---------- */

export interface OsebaMizeDto {
  id: number
  ime: string
}

/* Tekma na strani Mize: TekmaDto (okno za vnos izida) in kar pove klic. osebe so
   id-ji igralcev tekme - vmesnik iz njih ve, ali predlagani sodnik igra v tej tekmi. */
export interface TekmaMizeDto {
  tekma: TekmaDto
  idDogodka: number
  imeDogodka: string
  /* »Skupina 2«, »polfinale«, »za 5.–8. mesto« */
  del: string
  ekipno: boolean
  idSrecanje: number | null
  miza: number | null
  miza2: number | null
  poklicanaOb: string | null
  sodnik: OsebaMizeDto | null
  osebe: number[]
  /* turnir kategorije: loči enako imenovane kategorije turnirjev s skupnimi mizami (V78) */
  idTurnir: number
  imeTurnirja: string
  /* stanje tekme z naprave mize (V81); null = naprava ga ni poslala. potekOb = čas
     prejema, zacetekOb = začetek igre (ogrevanje ali prvi vpis), oba v uri strežnika */
  potek: PotekDto | null
  potekOb: string | null
  zacetekOb: string | null
  /* kolikokrat je organizator med »ni prišel« izbral »Pokliči še enkrat« (V84; 0 brez
     poteka). Iz njega in poteka sledi, ali sodnik čaka na igralca ali na odločitev. */
  ponovniKlici: number
  /* ekipno srečanje v igri (V82): dobljene tekme in tekme, ki jih vodijo naprave miz */
  ekipnoNaMizah: EkipnoNaMizahDto | null
}

export interface IgraNaMiziDto {
  miza: number
  /* »A-X«, »dvojice« */
  oznaka: string
  priimek1: string
  priimek2: string
  potek: PotekDto | null
  potekOb: string | null
}

export interface EkipnoNaMizahDto {
  dobljene1: number
  dobljene2: number
  igre: IgraNaMiziDto[]
}

export interface MizaDto {
  stevilka: number
  izklopljena: boolean
  /* kar se igra na mizi; null pri prosti in izklopljeni */
  tekma: TekmaMizeDto | null
  /* konec zadnje tekme na prosti mizi; null, če še ni bila v rabi */
  prostaOd: string | null
  /* poraženec zadnje tekme, ki naj sodi naslednjo (nastavitev »Poraženec sodi«) */
  cakajociSodnik: OsebaMizeDto | null
  /* id-ji tekem; prvi je predlog za to mizo */
  predlogi: number[]
  /* naprava mize (V81); null = ni povezane naprave ne kode */
  naprava: NapravaMizeDto | null
}

export interface KandidatMizeDto {
  tekma: TekmaMizeDto
  /* kdo od udeležencev zdaj igra ali sodi: tekma ni predlagana, sme pa se poklicati */
  zaseden: boolean
  razlogi: string[]
}

export interface MizeTurnirjaDto {
  idTurnir: number
  imeTurnirja: string
  /* null = mize niso nastavljene */
  steviloMiz: number | null
  izklopljeneMize: number[]
  porazenecSodi: boolean
  pocitekMin: number
  /* način vodenja »naprave na mizah« (V81) */
  napraveNaMizah: boolean
  dogodkiVTeku: boolean
  casStreznika: string
  /* isti trenutek v milisekundah: strežnik teče v UTC, zato zamik ure za časovnike
     naprav vmesnik računa iz tega, ne iz casStreznika */
  casStreznikaMs: number
  mize: MizaDto[]
  /* pripravljene tekme vseh kategorij v teku, po vrsti predloga */
  kandidati: KandidatMizeDto[]
  /* vrsto je uredil organizator (V77); sicer samodejni vrstni red */
  rocniVrstniRed: boolean
  /* okence »Prosti za sojenje«: kdo ima največ časa, po vrsti (največ 20) */
  prostiSodniki: ProstSodnikDto[]
  /* turnirji, ki si delijo mize, in kategorije v vrstnem redu kola (V78) */
  skupne: SkupneMizeDto
}

/* prostMinut = ocena do naslednje tekme (null = igralec nima več tekem). */
export interface ProstSodnikDto {
  oseba: OsebaMizeDto
  prostMinut: number | null
}

/* Skupne mize (V78; docs/pravila/mize.md): turnirji v isti dvorani na istih mizah
   (glavni prvi; en sam = brez povezave) in kategorije vseh v vrstnem redu kola. */
export interface SkupneMizeDto {
  turnirji: TurnirMizDto[]
  kategorije: KategorijaMizDto[]
  /* organizator je kategorije razvrstil sam (sicer po turnirju in nastanku) */
  redNastavljen: boolean
}

export interface TurnirMizDto {
  id: number
  ime: string
  datumZacetka: string | null
}

export interface KategorijaMizDto {
  idDogodka: number
  ime: string
  idTurnir: number
  imeTurnirja: string
  status: StatusTekmovanja
  ekipno: boolean
  /* Kola skupin v vrstnem redu igranja (V80); prazno, dokler kategorija ni v teku z
     žrebom skupin. */
  kola: number[]
  /* organizator je kola razvrstil sam (sicer 1, 2, 3 …) */
  redKolNastavljen: boolean
}

export interface NastavitveMizVnos {
  steviloMiz: number | null
  izklopljeneMize: number[]
  porazenecSodi: boolean
  pocitekMin: number
  /* način vodenja »naprave na mizah« (V81); izpuščeno = ostane, kot je */
  napraveNaMizah?: boolean
}

/* ---------- Naprave na mizah (digitalno vodenje, V81) ----------
   Stanje tekme na napravi mize: naprava ga pošlje v celoti ob vsaki spremembi z
   naraščajočo različico (zaledje: PotekDto, NapraveStoritev). Strani 1 in 2 sta
   prijava1 (levo) in prijava2 (desno). Časi so milisekunde od 1. 1. 1970; strežnik
   jih vrača v svoji uri (naprava jih prevede z zamikom). */
export type NacinVpisa = 'NIZ' | 'TOCKE'
export type VrstaCasovnika = 'OGREVANJE' | 'TIMEOUT_1' | 'TIMEOUT_2' | 'ODMOR'

export interface CasovnikPoteka {
  vrsta: VrstaCasovnika
  zacetekOb: number
  /* sekunde */
  trajanje: number
}

export interface PotekDto {
  nacin: NacinVpisa
  nizi: NizVnos[]
  /* točke niza, ki se igra (samo pri štetju točk) */
  tocke: NizVnos | null
  /* kdo je prvi serviral na tekmi; null = naprava servisa ne vodi */
  servisPrvi: 1 | 2 | null
  timeout1: boolean
  timeout2: boolean
  /* niz, v katerem je bil time-out vzet (listek, 8. 12. 2026); pri starejših zapisih
     na napravi manjka */
  timeoutNiz1: number | null
  timeoutNiz2: number | null
  rumeni1: boolean
  rumeni2: boolean
  rdeci1: number
  rdeci2: number
  casovnik: CasovnikPoteka | null
  /* sodnik je javil, da igralec te strani ni prišel (odloči organizator) */
  niPrisel: 1 | 2 | null
  /* začetek igre: ogrevanje ali prvi vpis */
  zacetekOb: number | null
  /* kolikokrat je sodnik javil »ni prišel« (V84): 1 = organizator naj ga pokliče znova,
     2 in več = tudi po klicu ga ni. Starejši zapisi ga nimajo (pomeni 1). */
  niPriselJavljen?: number | null
  /* kdaj je sodnik nazadnje javil »ni prišel« */
  niPriselOb?: number | null
  /* kdaj je sodnik poklical organizatorja k mizi, na katerega še čaka (null = ga ne
     kliče); starejši zapisi polja nimajo */
  organizatorOb?: number | null
  /* sodnik je zadnji klic preklical: organizatorju ni treba priti */
  organizatorPreklican?: boolean | null
}

export interface NapravaKodaDto {
  koda: string
  miza: number
  veljaDo: string
  /* isti trenutek v milisekundah (strežnik teče v UTC; uro izpiši iz tega) */
  veljaDoMs: number
}

export interface NapravaPovezanaDto {
  zeton: string
  miza: number
  imeTurnirja: string
  veljaDo: string
}

/* ime je prazno pri paru (priimek nosi oba: »Novak / Kos«) */
export interface IgralecNapraveDto {
  ime: string | null
  priimek: string
  klub: string | null
}

export interface TekmaNapraveDto {
  /* null = tekma ligaškega srečanja (V91), velja idIgre */
  id: number | null
  kategorija: string
  /* »Skupina 3 · 2. kolo«, »polfinale« */
  del: string
  steviloNizov: number
  nizovZaZmago: number
  dvojice: boolean
  igralec1: IgralecNapraveDto
  igralec2: IgralecNapraveDto
  sodnik: string | null
  poklicanaOb: string | null
  /* zadnje stanje na strežniku (null = sodnik še ni začel) in njegova različica */
  potek: PotekDto | null
  razlicica: number
  /* »Pokliči še enkrat« organizatorja med »ni prišel« (V84); tekme srečanja ga nimajo */
  ponovniKlici?: number
  /* potek je iz klica, ki ga je organizator preklical: sodnik izbere, ali nadaljuje */
  prejsnjiKlic?: boolean
  /* samo vmesnik: tekma ekipnega srečanja (V82); id je tedaj ekipna tekma turnirja */
  idIgre?: number | null
}

export interface ClanNapraveDto {
  id: number
  ime: string
  priimek: string
}

/* Mesta postave po formatu in kader obeh ekip (izbira postave na napravi). */
export interface PostavaIzbiraDto {
  mesta1: string[]
  mesta2: string[]
  imaDvojice: boolean
  /* par za dvojice je treba izbrati (sicer igrata oba igralca strani) */
  izbiraDvojice: boolean
  kader1: ClanNapraveDto[]
  kader2: ClanNapraveDto[]
}

export interface IgraNapraveDto {
  id: number
  zaporedje: number
  oznaka: string
  dvojice: boolean
  igralec1: IgralecNapraveDto
  igralec2: IgralecNapraveDto
  stanje: 'CAKA' | 'KONCANA' | 'NEODIGRANA'
  nizi1: number
  nizi2: number
  /* miza, ki tekmo vodi (null = še ni začeta) */
  miza: number | null
  potek: PotekDto | null
  razlicica: number
}

/* Ekipno srečanje na mizi (V82). Stran 1 je domača ekipa. */
export interface SrecanjeNapraveDto {
  /* ekipna tekma turnirja; ligaško srečanje (V91) je nima */
  idTekme: number | null
  idSrecanja: number
  kategorija: string
  del: string
  ekipa1: string
  ekipa2: string
  /* zmag za konec srečanja (null = odigrajo se vse) */
  prag: number | null
  dobljene1: number
  dobljene2: number
  steviloNizov: number
  nizovZaZmago: number
  miza: number | null
  miza2: number | null
  /* izbira postave; null = postava že je */
  postava: PostavaIzbiraDto | null
  igre: IgraNapraveDto[]
}

export interface ZadnjaTekmaNapraveDto {
  idTekme: number
  igralec1: string | null
  igralec2: string | null
  nizi1: number
  nizi2: number
  /* ekipno srečanje: števila so dobljene tekme */
  ekipno: boolean
  /* organizator jo je vpisal brez boja, ker igralca ni bilo (V84) */
  brezBoja?: boolean
  /* listek na zaslonu čakanja (lastnik 14. 12. 2026); pri ekipnem samo izid ekip */
  kategorija: string
  del: string
  prvi: IgralecNapraveDto
  drugi: IgralecNapraveDto
  /* uradne točke nizov (tudi po popravku organizatorja); pri ekipnem in brez boja prazno */
  tocke: NizVnos[]
  /* 1, 2; 0 = ni znan */
  zmagovalec: 0 | 1 | 2
  predaja: boolean
  rumeni1: boolean
  rumeni2: boolean
  rdeci1: number
  rdeci2: number
  /* kdaj je bil izid vpisan in koliko je tekma trajala (ms); null = ni znano */
  koncanaObMs: number | null
  trajanjeMs: number | null
}

export interface NapravaStanjeDto {
  miza: number
  imeTurnirja: string
  vklopljeno: boolean
  /* ura strežnika v milisekundah */
  casStreznika: number
  /* tekma na mizi; null = miza je prosta */
  tekma: TekmaNapraveDto | null
  /* ekipno srečanje na mizi (V82) */
  srecanje: SrecanjeNapraveDto | null
  /* zakaj tekme na mizi naprava ne vodi */
  opomba: string | null
  zadnja: ZadnjaTekmaNapraveDto | null
  /* prosta miza (zaslon čakanja): konec zadnje tekme na njej danes (ms) in poraženec, ki
     naj sodi naslednjo (»poraženec sodi«, kot na strani Mize); null = ni znano */
  prostaOdMs?: number | null
  sodnikNaslednje?: string | null
  /* turnir s tekmo na mizi ima vklopljeno »Poraženec sodi«: tekma začne z vpisom niza,
     sicer z načinom, ki ga je sodnik na tablici izbral zadnji (lastnik 14. 12. 2026) */
  porazenecSodi?: boolean
  /* tablica ligaškega večera (V91); pri turnirju null */
  liga?: NapravaLigaDto | null
}

/* ---------- Liga s tablicami (V91) ----------
   Ligaški večer: srečanja ene ali več lig na parih miz (par p = mizi 2p−1 in 2p). Načrt
   docs/NACRT-LIGA-TABLICE.md, pravila docs/pravila/lige.md (»Vodenje s tablicami«).
   Stran 1 je domača ekipa. */
export type NacinTablic = 'ZAPISNIK' | 'SODNIK'
export type VrstaKlica = 'IGRALEC' | 'PREDAJA' | 'DRUGO'

export interface KlicDto {
  vrsta: VrstaKlica
  stran: StranEkipe | null
  obMs: number
}

/* Tekma v osnutku zapisnika. Brez zapisanih točk nizi1 : nizi2 povesta samo izid;
   igralca1/2 = kdo igra po menjavi (null = kot v postavi). */
export interface TekmaOsnutka {
  id: number
  nizi: NizVnos[] | null
  nizi1: number | null
  nizi2: number | null
  koncanaOb: number | null
  igralca1: number[] | null
  igralca2: number[] | null
}

export interface StanjeOsnutka {
  tekme: TekmaOsnutka[]
  potrditev1: boolean
  potrditev2: boolean
}

export interface OdlocitevTekme {
  idTekme: number
  vrsta: 'PREDAJA' | 'BREZ_BOJA'
  zmagovalec: StranEkipe
  ob: number
}

export interface TekmaZapisnikaDto {
  id: number
  zaporedje: number
  oznaka: string
  dvojice: boolean
  igralca1: number[]
  igralca2: number[]
  /* izid je že uraden (vpisal ga je organizator) */
  uradna: boolean
  nizi1: number
  nizi2: number
  nizi: NizVnos[]
}

/* Zapisnik srečanja na tablici. postava1/2 = ekipa jo je vpisala; kdo je v njej, strežnik
   ne pove, dokler nista vpisani obe. */
export interface ZapisnikTabliceDto {
  idSrecanja: number
  liga: string
  kolo: string
  ekipa1: string
  ekipa2: string
  steviloNizov: number
  nizovZaZmago: number
  prag: number | null
  mesta1: string[]
  mesta2: string[]
  imaDvojice: boolean
  kader1: ClanNapraveDto[]
  kader2: ClanNapraveDto[]
  postava1: boolean
  postava2: boolean
  zacet: boolean
  tekme: TekmaZapisnikaDto[]
  stanje: StanjeOsnutka | null
  razlicica: number
  odlocitve: OdlocitevTekme[]
  razlicicaOdlocitev: number
  klic: KlicDto | null
}

export interface ZadnjeSrecanjeDto {
  idSrecanja: number
  ekipa1: string
  ekipa2: string
  dobljene1: number
  dobljene2: number
  koncanoObMs: number
  /* zapisnik nadaljuje organizator (izid ni končen) */
  prevzeto: boolean
}

export interface NapravaLigaDto {
  par: number
  miza1: number
  miza2: number
  /* null = na teh mizah ni nobenega srečanja več */
  nacin: NacinTablic | null
  /* ta tablica sme pisati; sicer piseMiza pove, katera piše */
  pise: boolean
  piseMiza: number | null
  zapisnik: ZapisnikTabliceDto | null
  nato: { idSrecanja: number; liga: string; ekipa1: string; ekipa2: string; ura: string | null } | null
  zadnje: ZadnjeSrecanjeDto | null
}

export type StanjeVecernega = 'CAKA' | 'POSTAVA' | 'IGRA' | 'POTRDITEV' | 'KONCANO' | 'PREVZETO'

export interface SrecanjeVeceraDto {
  idSrecanja: number
  idLiga: number
  liga: string
  kolo: number
  izvirnoKolo: number | null
  koncnica: boolean
  ekipa1: string
  ekipa2: string
  idEkipa1: number
  idEkipa2: number
  /* par miz; null = brez miz. vrstniRed = katero srečanje na teh mizah (1, 2 …) */
  par: number | null
  vrstniRed: number
  nacin: NacinTablic
  zacetek: string | null
  stanje: StanjeVecernega
  dobljene1: number
  dobljene2: number
  tekem: number
  vsehTekem: number
  postava1: boolean
  postava2: boolean
  potrditev1: boolean
  potrditev2: boolean
  klic: KlicDto | null
  zacetekObMs: number | null
  koncanoObMs: number | null
  brezBoja: boolean
}

export interface VecerDto {
  id: number
  datum: string
  ime: string | null
  steviloParov: number
  odprt: boolean
  casStreznika: string
  casStreznikaMs: number
  srecanja: SrecanjeVeceraDto[]
  naprave: NapravaMizeDto[]
}

export interface PovzetekVeceraDto {
  id: number
  datum: string
  ime: string | null
  odprt: boolean
  srecanj: number
  koncanih: number
  lige: string[]
}

export interface TekmaSrecanjaVZivoDto {
  id: number
  zaporedje: number
  oznaka: string
  dvojice: boolean
  ime1: string | null
  ime2: string | null
  stanje: 'CAKA' | 'IGRA' | 'KONCANA' | 'NEODIGRANA'
  nizi1: number
  nizi2: number
  nizi: NizVnos[]
  tocke: NizVnos | null
  servis: number | null
  /* false = izid je vpisan samo na tablici, zapisnik še ni potrjen */
  uradna: boolean
  izid: IzidTekme | null
  zmagovalec: StranEkipe | null
  miza: number | null
}

export interface SrecanjeVeceraPodrobnoDto {
  srecanje: SrecanjeVeceraDto
  tekme: TekmaSrecanjaVZivoDto[]
  kader1: ClanNapraveDto[]
  kader2: ClanNapraveDto[]
}

export interface KandidatVeceraDto {
  idSrecanja: number
  liga: string
  kolo: number
  ekipa1: string
  ekipa2: string
  zacetek: string | null
  cakaNaTermin: boolean
}

export interface DejanjeVeceraVnos {
  vrsta: 'PREDAJA' | 'BREZ_BOJA' | 'PREKLIC' | 'POTRDI' | 'PREVZEMI' | 'KLIC_OPRAVLJEN'
  idTekme?: number
  zmagovalec?: StranEkipe
}

/* Srečanje lige, ki se zdaj igra na tablicah (javno). uradno = izidi veljajo sproti
   (sodniki); false = zapisnik ekipi še potrdita. */
export interface SrecanjeVZivoDto {
  idVecer: number
  idSrecanja: number
  kolo: number
  ekipa1: string
  ekipa2: string
  idEkipa1: number
  idEkipa2: number
  dobljene1: number
  dobljene2: number
  miza1: number | null
  miza2: number | null
  uradno: boolean
  tekme: TekmaSrecanjaVZivoDto[]
}

export interface NapravaMizeDto {
  miza: number
  /* POVEZANA ali KODA (koda čaka na napravo) */
  stanje: 'POVEZANA' | 'KODA'
  opis: string | null
  povezanaOb: string | null
  zadnjiStikOb: string | null
  kodaVeljaDo: string | null
  /* kako je Turnirko odprt (V82) in od kdaj ni na zaslonu (null = na zaslonu) */
  prikaz: 'CEL_ZASLON' | 'APLIKACIJA' | 'BRSKALNIK' | null
  skritaOb: string | null
  /* zadnji javljeni odstotek baterije in ali se polni (V87; null = naprava ga ne pozna) */
  baterija: number | null
  polniSe: boolean | null
}

/* Tekma v igri za gledalce (javno). */
export interface TekmaVZivoDto {
  idTekme: number
  idDogodka: number
  kategorija: string
  del: string
  /* ekipno srečanje se igra na dveh mizah (miza2), sicer je druga null */
  miza: number | null
  miza2: number | null
  ime1: string | null
  ime2: string | null
  /* na mizi: »Novak«, pri dvojicah »Kokalj/Logar«, pri ekipi njeno ime */
  priimek1: string | null
  priimek2: string | null
  nizi: NizVnos[]
  tocke: NizVnos | null
  /* kdo servira zdaj (samo pri štetju točk) */
  servis: 1 | 2 | null
  /* sodnik je začel (ogrevanje ali prvi vpis) */
  igraSe: boolean
  poklicanaOb: string | null
  /* cele minute od klica po uri strežnika; null = tekma ni bila poklicana */
  minutOdKlica: number | null
  /* ekipno srečanje (V82): dobljene tekme in tekme, ki se zdaj igrajo (sicer null) */
  dobljene1: number | null
  dobljene2: number | null
  igre: IgraVZivoDto[] | null
}

export interface IgraVZivoDto {
  miza: number
  oznaka: string
  ime1: string
  ime2: string
  nizi: NizVnos[]
  tocke: NizVnos | null
  servis: 1 | 2 | null
}

/* Mize dvorane za gledalce (javno): brez imen in podatkov drugih turnirjev. */
export interface DvoranaDto {
  /* null = organizator števila miz ni vpisal */
  steviloMiz: number | null
  izklopljeneMize: number[]
  /* mize, na katerih zdaj igra drug turnir istih miz (V78) */
  zasedeneDrugje: number[]
}

export interface KlicTekmeVnos {
  miza: number
  miza2: number | null
  idSodnika: number | null
}

/* ---------- Ligaški zapisnik za bralnik (V79) ----------
   Postavitev lista pove strežnik (GeometrijaZapisnika.java), vmesnik po njej
   nariše list do milimetra natančno - bralnik išče kvadratke in celice na istih
   legah. Oblika VRSTICE = vrstica tekme (križci in točke v isti vrsti), KADER =
   tabela kadra nad tabelo točk (za večji kader). */
export type OblikaZapisnikaBralnika = 'VRSTICE' | 'KADER'

export interface PravokotnikMm {
  x: number
  y: number
  sirina: number
  visina: number
}

export interface PasZapisnika {
  levo: [number, number]
  desno: [number, number]
}

export interface KvadratekZapisnika {
  tekma: number
  domaci: boolean
  igralec: number
  pas: number
  p: PravokotnikMm
}

export interface CelicaZapisnika {
  tekma: number
  niz: number
  domaci: boolean
  pas: number
  p: PravokotnikMm
}

export type VrstaBesedilaZapisnika =
  | 'NASLOV' | 'EKIPE' | 'EKIPA' | 'IME' | 'OZNAKA_TEKME' | 'NIZ' | 'DVOPICJE' | 'NOV' | 'NAVODILO' | 'KODA'

export interface BesediloZapisnika {
  vrsta: VrstaBesedilaZapisnika
  domaci: boolean | null
  indeks: number | null
  p: PravokotnikMm
  kot: number
}

export interface PostavitevZapisnika {
  oblika: OblikaZapisnikaBralnika
  razlicica: number
  sirina: number
  visina: number
  stranicaOznake: number
  oznake: [number, number][]
  qr: PravokotnikMm
  stranicaOznakeVrste: number
  pasovi: PasZapisnika[]
  kvadratki: KvadratekZapisnika[]
  celice: CelicaZapisnika[]
  besedila: BesediloZapisnika[]
  crta: number
}

export interface IgralecNatisa {
  id: number
  ime: string
  priimek: string
}

export interface NatisZapisnikaDto {
  idSrecanje: number
  idNatis: number
  koda: string
  oznaka: string
  oblika: OblikaZapisnikaBralnika
  postavitev: PostavitevZapisnika
  tekme: { oznaka: string; dvojice: boolean }[]
  kaderDomaci: IgralecNatisa[]
  kaderGost: IgralecNatisa[]
  domaci: string
  gost: string
  tekmovanje: string
  sezona: string | null
  opis: string | null
  termin: string | null
  idLiga: number | null
}

export type StanjeBranjaZapisnika = 'V_VRSTI' | 'PREBRANO' | 'NAPAKA' | 'ZAPISANO' | 'ZAVRZENO'

export interface NizBranjaZapisnika {
  domaci: number | null
  gost: number | null
  negotovoDomaci: boolean
  negotovoGost: boolean
}

export type StanjeTekmeZapisnika = 'ODIGRANA' | 'NEODIGRANA' | 'NEPOPOLNA'

export interface TekmaBranjaZapisnika {
  oznaka: string
  dvojice: boolean
  /* id igralcev iz kadra; null = nov igralec, ki ga izbere organizator */
  domaci: (number | null)[]
  gost: (number | null)[]
  negotovoDomaci: boolean
  negotovoGost: boolean
  nizi: NizBranjaZapisnika[]
  stanje: StanjeTekmeZapisnika
  niziDomaci: number
  niziGost: number
}

export interface CeliceZapisnikaDto {
  sirina: number
  visina: number
  kvadratki: { tekma: number; domaci: boolean; igralec: number; x0: number; y0: number; x1: number; y1: number }[]
  celice: { tekma: number; niz: number; domaci: boolean; x0: number; y0: number; x1: number; y1: number }[]
}

export interface IgralecBranjaZapisnika {
  id: number
  ime: string
}

export interface BranjeZapisnikaDto {
  id: number
  stanje: StanjeBranjaZapisnika
  napaka: string | null
  opomba: string | null
  samodejno: boolean
  zapisanoSamodejno: boolean
  zanesljivo: boolean | null
  ustvarjenoOb: string
  obviselo: boolean
  slika: boolean
  srecanje: {
    id: number
    idLiga: number | null
    tekmovanje: string
    opis: string | null
    kolo: number | null
    domaci: string
    gost: string
    status: StatusSrecanja
    dobljeneDomaci: number
    dobljeneGost: number
    vpisano: boolean
  } | null
  predlog: {
    tekme: TekmaBranjaZapisnika[]
    zanesljiv: boolean
    opozorila: string[]
    negotovih: number
  } | null
  podrobnosti: {
    oblika: OblikaZapisnikaBralnika
    format: FormatSrecanja
    steviloNizov: number
    zmagZaSrecanje: number | null
    kaderNatisaDomaci: IgralecBranjaZapisnika[]
    kaderNatisaGost: IgralecBranjaZapisnika[]
    kaderDomaci: IgralecBranjaZapisnika[]
    kaderGost: IgralecBranjaZapisnika[]
    celice: CeliceZapisnikaDto | null
    poravnana: boolean
    /* zapis, ki je šel v srečanje (zapisano branje): popravek začne iz njega */
    potrjeno: ZapisZapisnikaVnos | null
  } | null
}

export interface TekmaZapisaZapisnika {
  domaci: number[]
  gost: number[]
  nizi: NizVnos[]
  izidTip: IzidTekme | null
  zmagovalecStran: StranEkipe | null
}

export interface ZapisZapisnikaVnos {
  tekme: TekmaZapisaZapisnika[]
  prepisi: boolean
  casPregledaMs: number | null
}
