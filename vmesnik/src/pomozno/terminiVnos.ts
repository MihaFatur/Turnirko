/* Stanje okna »Termini kol« od odprtja do shranjevanja: branje s strežnika,
   dejanja organizatorja, seznam sprememb in vnos za strežnik.

   Vse je čista funkcija nad `StanjeTerminov`, ker se mora seznam »Kaj boš
   shranil« ujemati s tem, kar se res pošlje. Spremembe zato vedno izhajajo iz
   primerjave s stanjem ob odprtju (po številki kola in id-ju srečanja, nikoli po
   mestu v tabeli) in ne iz dnevnika klikov: kar organizator sam vrne na staro, v
   seznamu ni več. */
import type { DodatnoKoloDto, SrecanjeDto, TerminiVnos } from '../api/tipi'
import { terminKola } from './prestavitve'
import {
  CAKA,
  danSrecanja,
  jePrestavljeno,
  najdiKolo,
  odigranoKolo,
  oznakaSrecanja,
  seVraca,
  uraKroga,
  uraSrecanja,
  type OsnutekPrestavitve,
  type StanjeTerminov,
  type UreLige,
  type VnosKola,
  type VnosSrecanja,
} from './srecanjaPoKolih'
import { danKratica, kratkoDatum, najpogostejsa, prestej, razlikaDni } from './terminiKola'

/* Ura iz ISO datuma-časa za polje obrazca. 00:00 pomeni »ura ni določena«,
   zato se v polje ne vpiše nazaj — sicer bi shranjevanje iz nje naredilo
   vpisano polnoč in razpored bi jo začel izpisovati. */
export function vpisanaUra(iso: string | null | undefined): string {
  const ura = (iso?.split('T')[1] ?? '').slice(0, 5)
  return ura === '00:00' ? '' : ura
}

/* Ure iz pravil lige v obliki polja obrazca. */
export function ureLige(ureSrecanj: string[] | null | undefined): UreLige {
  return ureSrecanj ? ureSrecanj.map((u) => vpisanaUra(`T${u}`)) : null
}

/* ---------- branje ---------- */

/* Kola iz razporeda s termini, kot so zdaj, in stanje vsakega srečanja. Kolo
   obstaja tudi, če so se vsa njegova srečanja izselila — vanj se da vrniti.
   Termin kola vzamemo iz srečanj, ki v njem sodijo (pomozno/prestavitve):
   srečanje, prestavljeno semkaj, se sme igrati na svoj dan. Dodano kolo pa ima
   termin v svojem zapisu, saj srečanj, ki bi ga nosila, morda še nima. */
export function zacetnoStanje(
  srecanja: SrecanjeDto[],
  dodatna: DodatnoKoloDto[],
  ure: UreLige,
): StanjeTerminov {
  const dodana = new Set(dodatna.map((k) => k.kolo))
  const izZreba = [...new Set(srecanja.flatMap((s) => [s.kolo, s.izvirnoKolo ?? s.kolo]))]
    .filter((kolo) => !dodana.has(kolo))
    .map((kolo): VnosKola => {
      const zacetek = terminKola(srecanja, kolo)
      return { kolo, datum: zacetek?.slice(0, 10) ?? '', ura: ure ? '' : vpisanaUra(zacetek), dodano: false }
    })
  const kola = [
    ...izZreba,
    ...dodatna.map((k): VnosKola => ({
      kolo: k.kolo, datum: k.zacetek.slice(0, 10), ura: vpisanaUra(k.zacetek), dodano: true,
    })),
  ].sort((a, b) => a.kolo - b.kolo)

  const dnevi = new Map(kola.map((k) => [k.kolo, k.datum]))
  return {
    kola,
    srecanja: srecanja.map((s): VnosSrecanja => {
      const kolo = s.cakaNaTermin ? null : s.kolo
      const izvirnoKolo = s.izvirnoKolo ?? s.kolo
      const prestavljeno = kolo !== izvirnoKolo
      const dan = s.predvidenZacetek?.slice(0, 10) ?? ''
      /* Lasten dan ima samo tisto prestavljeno srečanje, ki se igra drug dan kot
         njegovo kolo; sicer sledi kolu in ga sprememba termina kola premakne. */
      const lastniDan = kolo !== null && prestavljeno && dan !== (dnevi.get(kolo) ?? '')
      return {
        id: s.id,
        domaci: s.domaci,
        gost: s.gost,
        izvirnoKolo,
        kolo,
        datum: lastniDan ? dan : null,
        /* Pri ligi brez ur neprestavljeno srečanje svoje ure nima: sledi kolu. */
        ura: kolo !== null && (ure || prestavljeno) ? vpisanaUra(s.predvidenZacetek) : '',
        uraVKolu: s.uraVKolu ?? 0,
        razlog: s.razlogPrestavitve ?? '',
        odigrano: s.status === 'KONCANO',
        smeCakati: s.status === 'RAZPORED',
      }
    }),
  }
}

/* ---------- pisanje ---------- */

/* Vnos, kakršnega pričakuje strežnik.

   Kolo dobi termin kola; prestavljeno srečanje pa vedno nosi SVOJ začetek, da
   ga kasnejša sprememba termina kola ne pogazi in da ga strežnik ne zadene ob
   uro, ob kateri obe ekipi v kolu že igrata. Srečanje brez termina gre kot
   čakajoče. Razlog nosijo samo prestavljena: pri drugih strežnik razloga ne
   bere in ga ne briše.

   Dodana kola gredo v svoj seznam, ki je celotno novo stanje: kolo, ki ga v njem
   ni, strežnik odstrani. */
export function sestaviVnos(stanje: StanjeTerminov, zacetno: StanjeTerminov, ure: UreLige): TerminiVnos {
  const prej = new Map(zacetno.srecanja.map((s) => [s.id, s]))
  const zacetek = (dan: string, ura: string) => `${dan}T${ura || '00:00'}`
  /* Pri ligi z urami uro kola nosi prvo srečanje, ki v kolu sodi. */
  const uraKola = (k: VnosKola) =>
    ure ? (stanje.srecanja.find((s) => s.kolo === k.kolo && !jePrestavljeno(s))?.ura ?? '') : k.ura

  return {
    kola: stanje.kola.filter((k) => !k.dodano).map((k) => ({
      kolo: k.kolo,
      zacetek: k.datum ? zacetek(k.datum, uraKola(k)) : null,
    })),
    srecanja: stanje.srecanja.flatMap((s): NonNullable<TerminiVnos['srecanja']> => {
      if (s.kolo === null) {
        return [{ id: s.id, zacetek: null, cakaNaTermin: true, razlog: s.razlog.trim() }]
      }
      const prestavljeno = jePrestavljeno(s)
      /* Liga brez ur kolo ureja s terminom kola; posamezno srečanje šteje le,
         če je prestavljeno ali pravkar vrnjeno. */
      if (!ure && !prestavljeno && s.kolo === prej.get(s.id)?.kolo) return []
      const dan = danSrecanja(s, stanje)
      return [{
        id: s.id,
        zacetek: dan ? zacetek(dan, uraSrecanja(s, stanje, ure)) : null,
        kolo: s.kolo,
        razlog: prestavljeno ? s.razlog.trim() : undefined,
      }]
    }),
    dodatnaKola: stanje.kola.filter((k) => k.dodano)
      .map((k) => ({ kolo: k.kolo, zacetek: zacetek(k.datum, k.ura) })),
  }
}

/* ---------- pregled kol ---------- */

/* Kolo prvega neodigranega srečanja, ki ga termin še ni prehitel. Isto pravilo kot
   `PotekLige` v zaledju: nad oknom piše »naslednje kolo 22. 12.« in okno ne sme
   kazati prvega samo zato, ker izid iz njega še ni vpisan. Tukaj se računa znova,
   ker sledi nepotrjenim premikom. Prazno kolo ni naslednje, v njem se ne igra nič. */
export function naslednjeKolo(stanje: StanjeTerminov, danes: string): number | null {
  let izbrano: { kolo: number; dan: string } | null = null
  for (const k of stanje.kola) {
    for (const s of stanje.srecanja) {
      if (s.kolo !== k.kolo || s.odigrano) continue
      const dan = danSrecanja(s, stanje)
      if (dan && dan < danes) continue
      if (!izbrano || (dan && izbrano.dan && dan < izbrano.dan)) izbrano = { kolo: k.kolo, dan }
    }
  }
  return izbrano?.kolo ?? null
}

export interface Ritem {
  /* Kratica običajnega dneva kol (»sob«); null = ni podatka. */
  dan: string | null
  razmik: number | null
  /* Dni od prejšnjega kola z datumom, po številki kola. */
  razmikPrej: Map<number, number>
}

/* Običajni dan in razmik kol, po katerih se pozna odstopanje. Dodana kola ne
   štejejo: so posamezen nadomestni termin in ritma lige ne povedo. */
export function ritemKol(kola: VnosKola[]): Ritem {
  const zDatumom = kola.filter((k) => k.datum && !k.dodano)
  const razmikPrej = new Map<number, number>()
  zDatumom.forEach((k, i) => {
    if (i > 0) razmikPrej.set(k.kolo, razlikaDni(zDatumom[i - 1].datum, k.datum))
  })
  return {
    dan: najpogostejsa(zDatumom.map((k) => danKratica(k.datum))),
    razmik: najpogostejsa([...razmikPrej.values()]),
    razmikPrej,
  }
}

/* Ure krogov kola; brez krogov, v katerih srečanj ni (prazno ali dodano kolo). */
export function ureKrogov(stanje: StanjeTerminov, kolo: number, ure: UreLige): { krog: number; ura: string }[] {
  return (ure ?? []).flatMap((_, krog) => {
    const ura = uraKroga(stanje, kolo, krog)
    return ura === null ? [] : [{ krog, ura }]
  })
}

/* Vpisane ure kola za izpis; prazna ura se izpusti. */
export function ureKolaZaIzpis(stanje: StanjeTerminov, kolo: number, ure: UreLige): string[] {
  if (!ure) return [najdiKolo(stanje, kolo)?.ura ?? ''].filter(Boolean)
  return ureKrogov(stanje, kolo, ure).map((k) => k.ura).filter(Boolean)
}

/* ---------- dejanja ---------- */

function spremeniSrecanje(
  stanje: StanjeTerminov, id: number, popravek: Partial<VnosSrecanja>,
): StanjeTerminov {
  return { ...stanje, srecanja: stanje.srecanja.map((s) => (s.id === id ? { ...s, ...popravek } : s)) }
}

/* Potrjena prestavitev. Vrnitev v kolo iz žreba povrne dan in uro kola ter
   zbriše razlog (uro kroga sme organizator pri ligi z urami še popraviti);
   srečanju, ki je v svojem kolu, pa se popravi samo ura. */
export function prestaviSrecanje(
  stanje: StanjeTerminov, id: number, osnutek: OsnutekPrestavitve, ure: UreLige,
): StanjeTerminov {
  const s = stanje.srecanja.find((x) => x.id === id)
  if (!s || osnutek.cilj === null) return stanje
  const razlog = osnutek.razlog.trim()
  if (osnutek.cilj === CAKA) {
    return spremeniSrecanje(stanje, id, { kolo: null, datum: null, ura: '', razlog })
  }
  if (seVraca(s, osnutek.cilj)) {
    return spremeniSrecanje(stanje, id, {
      kolo: osnutek.cilj, datum: null, ura: ure ? osnutek.ura : '', razlog: '',
    })
  }
  if (osnutek.cilj === s.izvirnoKolo) return ure ? spremeniSrecanje(stanje, id, { ura: osnutek.ura }) : stanje
  const danKola = najdiKolo(stanje, osnutek.cilj)?.datum ?? ''
  return spremeniSrecanje(stanje, id, {
    kolo: osnutek.cilj, datum: osnutek.dan === danKola ? null : osnutek.dan, ura: osnutek.ura, razlog,
  })
}

/* Nov datum in ure kola. `ureKrogov` (null = krog brez srečanj) se zapišejo
   neprestavljenim srečanjem kroga, prestavljeno ima svojo uro in je ne prepiše.
   Krog, ki mu ure nihče ni spremenil, ostane, kot je: nov datum kola ne sme
   zbrisati ure, popravljene enemu srečanju. */
export interface TerminKolaVnos {
  datum: string
  ura: string
  ureKrogov: (string | null)[]
}

export function nastaviTerminKola(stanje: StanjeTerminov, kolo: number, vnos: TerminKolaVnos): StanjeTerminov {
  const brez = vnos.datum === ''
  return {
    kola: stanje.kola.map((k) =>
      (k.kolo === kolo ? { ...k, datum: vnos.datum, ura: brez ? '' : vnos.ura } : k)),
    srecanja: stanje.srecanja.map((s) => {
      const ura = vnos.ureKrogov[s.uraVKolu]
      if (s.kolo !== kolo || jePrestavljeno(s) || ura == null) return s
      if (brez) return { ...s, ura: '' }
      return ura === uraKroga(stanje, kolo, s.uraVKolu) ? s : { ...s, ura }
    }),
  }
}

/* Kola, ki jih »Zamakni tudi …« premakne: poznejša iz žreba, ki imajo datum in še
   niso odigrana. Datum odigranega kola je dejstvo, ne načrt. */
export function kolaZaZamik(stanje: StanjeTerminov, kolo: number): number[] {
  return stanje.kola
    .filter((k) => k.kolo > kolo && k.datum && !k.dodano && !odigranoKolo(stanje.srecanja, k.kolo))
    .map((k) => k.kolo)
}

export function zamakniKola(stanje: StanjeTerminov, kola: number[], dni: number): StanjeTerminov {
  const izbrana = new Set(kola)
  return {
    ...stanje,
    kola: stanje.kola.map((k) => (izbrana.has(k.kolo) ? { ...k, datum: prestej(k.datum, dni) } : k)),
  }
}

export function stevilkaNovegaKola(stanje: StanjeTerminov): number {
  return Math.max(0, ...stanje.kola.map((k) => k.kolo)) + 1
}

/* Predlog datuma novega kola: za zadnjim kolom z datumom po običajnem razmiku. */
export function predlogNovegaKola(stanje: StanjeTerminov, razmik: number): { datum: string; ura: string } {
  const zadnje = stanje.kola.filter((k) => k.datum).at(-1)
  return zadnje ? { datum: prestej(zadnje.datum, razmik), ura: zadnje.ura } : { datum: '', ura: '' }
}

export function dodajKolo(stanje: StanjeTerminov, datum: string, ura: string): StanjeTerminov {
  return {
    ...stanje,
    kola: [...stanje.kola, { kolo: stevilkaNovegaKola(stanje), datum, ura, dodano: true }],
  }
}

/* Odstrani se lahko samo zadnje dodano kolo in samo prazno: številke tečejo brez
   vrzeli, srečanje pa bi ostalo brez kola. */
export function smeOdstraniti(stanje: StanjeTerminov, kolo: number): boolean {
  return najdiKolo(stanje, kolo)?.dodano === true
    && kolo === stevilkaNovegaKola(stanje) - 1
    && !stanje.srecanja.some((s) => s.kolo === kolo)
}

export function odstraniKolo(stanje: StanjeTerminov, kolo: number): StanjeTerminov {
  if (!smeOdstraniti(stanje, kolo)) return stanje
  return { ...stanje, kola: stanje.kola.filter((k) => k.kolo !== kolo) }
}

/* ---------- datumi vseh kol ---------- */

export interface VnosVsehKol {
  /* Prvo kolo, ki se spremeni. */
  od: number
  datum: string
  ura: string
  ureKrogov: string[]
  razmik: number
}

/* Stanje po »Datumi vseh kol«: kola od izbranega naprej dobijo datume po razmiku.
   Prestavljena srečanja ostanejo, kakršna so (z njimi se je organizator ukvarjal
   posebej), dodana kola pa tudi — so nadomestni termin zunaj ritma lige. */
export function napolniKola(stanje: StanjeTerminov, vnos: VnosVsehKol, ure: UreLige): StanjeTerminov {
  if (vnos.datum === '') return stanje
  const izbrana = stanje.kola.filter((k) => k.kolo >= vnos.od && !k.dodano)
  return izbrana.reduce((prej, k, i) => nastaviTerminKola(prej, k.kolo, {
    datum: prestej(vnos.datum, i * vnos.razmik),
    ura: ure ? k.ura : vnos.ura,
    ureKrogov: ure ? vnos.ureKrogov : [],
  }), stanje)
}

/* »Zbriši vse datume«: kola iz žreba in srečanja v njih ostanejo brez termina.
   Dodano kolo datum obdrži, ker ga brez njega ni. */
export function pobrisiDatume(stanje: StanjeTerminov): StanjeTerminov {
  const dodana = new Set(stanje.kola.filter((k) => k.dodano).map((k) => k.kolo))
  return {
    kola: stanje.kola.map((k) => (k.dodano ? k : { ...k, datum: '', ura: '' })),
    srecanja: stanje.srecanja.map((s) => {
      if (s.kolo === null || dodana.has(s.kolo)) return s
      return { ...s, ura: '', datum: null }
    }),
  }
}

/* ---------- seznam sprememb ---------- */

export type Sprememba = {
  kljuc: string
  naslov: string
  prej: string
  zdaj: string
} & (
  | { vrsta: 'kolo' | 'novo-kolo' | 'odstranjeno-kolo'; kolo: number }
  | { vrsta: 'srecanje'; id: number }
)

/* »sob 14. 11. · 18:00«; brez datuma ure ni, prazna ura se izpusti. */
export function opisKola(stanje: StanjeTerminov, kolo: number, ure: UreLige): string {
  const datum = najdiKolo(stanje, kolo)?.datum
  if (!datum) return 'brez datuma'
  return [`${danKratica(datum)} ${kratkoDatum(datum)}`, ureKolaZaIzpis(stanje, kolo, ure).join(', ')]
    .filter(Boolean).join(' · ')
}

function opisMesta(s: VnosSrecanja, stanje: StanjeTerminov, ure: UreLige): string {
  if (s.kolo === null) return 'brez termina'
  const dan = danSrecanja(s, stanje)
  return [
    `${s.kolo}. kolo`,
    dan ? `${danKratica(dan)} ${kratkoDatum(dan)}` : 'brez datuma',
    dan ? uraSrecanja(s, stanje, ure) : '',
  ].filter(Boolean).join(' · ')
}

/* Srečanja kola, ki sta mu tako ob odprtju kot zdaj sledila — po njih se vidi,
   ali je organizator spremenil uro kroga ali uro enega samega srečanja. */
function pariKroga(stanje: StanjeTerminov, prej: Map<number, VnosSrecanja>, kolo: number, krog: number) {
  return stanje.srecanja.flatMap((s) => {
    const z = prej.get(s.id)
    return z && s.kolo === kolo && z.kolo === kolo && s.uraVKolu === krog && !jePrestavljeno(s) ? [{ s, z }] : []
  })
}

/* Krogi kola, ki jim je ura spremenjena v celoti. Sprememba celega kroga je v
   seznamu ena vrstica pri kolu in ne po ena za vsako srečanje. */
function spremenjeniKrogi(
  stanje: StanjeTerminov, prej: Map<number, VnosSrecanja>, kolo: number, ure: UreLige,
): Set<number> {
  const krogi = new Set<number>()
  ure?.forEach((_, krog) => {
    const pari = pariKroga(stanje, prej, kolo, krog)
    if (pari.length === 0) return
    const nova = pari[0].s.ura
    if (pari.every((p) => p.s.ura === nova) && najpogostejsa(pari.map((p) => p.z.ura)) !== nova) krogi.add(krog)
  })
  return krogi
}

/* Vse, kar se od odprtja razlikuje. Prazen seznam pomeni, da ni česa shraniti. */
export function spremembe(stanje: StanjeTerminov, zacetno: StanjeTerminov, ure: UreLige): Sprememba[] {
  const seznam: Sprememba[] = []
  const prej = new Map(zacetno.srecanja.map((s) => [s.id, s]))
  const krogi = new Map(stanje.kola.map((k) => [k.kolo, spremenjeniKrogi(stanje, prej, k.kolo, ure)]))

  for (const k of stanje.kola) {
    const z = najdiKolo(zacetno, k.kolo)
    if (!z) {
      seznam.push({
        kljuc: `kolo-${k.kolo}`, vrsta: 'novo-kolo', kolo: k.kolo,
        naslov: `${k.kolo}. kolo — dodano`, prej: 'ga ni bilo', zdaj: opisKola(stanje, k.kolo, ure),
      })
    } else if (k.datum !== z.datum || k.ura !== z.ura || (krogi.get(k.kolo)?.size ?? 0) > 0) {
      seznam.push({
        kljuc: `kolo-${k.kolo}`, vrsta: 'kolo', kolo: k.kolo,
        naslov: `${k.kolo}. kolo — vsa srečanja`,
        prej: opisKola(zacetno, k.kolo, ure), zdaj: opisKola(stanje, k.kolo, ure),
      })
    }
  }
  for (const z of zacetno.kola) {
    if (najdiKolo(stanje, z.kolo)) continue
    seznam.push({
      kljuc: `kolo-${z.kolo}`, vrsta: 'odstranjeno-kolo', kolo: z.kolo,
      naslov: `${z.kolo}. kolo — odstranjeno`, prej: opisKola(zacetno, z.kolo, ure), zdaj: 'ga ne bo več',
    })
  }
  for (const s of stanje.srecanja) {
    const z = prej.get(s.id)
    if (!z) continue
    const mesto = s.kolo !== z.kolo || s.datum !== z.datum
    const zKrogom = !mesto && s.kolo !== null && !jePrestavljeno(s) && krogi.get(s.kolo)?.has(s.uraVKolu)
    const ura = s.ura !== z.ura && !zKrogom
    if (!mesto && !ura && s.razlog === z.razlog) continue
    const samoRazlog = !mesto && !ura
    seznam.push({
      kljuc: `srecanje-${s.id}`, vrsta: 'srecanje', id: s.id, naslov: oznakaSrecanja(s),
      prej: samoRazlog ? z.razlog || 'brez razloga' : opisMesta(z, zacetno, ure),
      zdaj: samoRazlog ? s.razlog || 'brez razloga' : opisMesta(s, stanje, ure),
    })
  }
  return seznam
}

/* Vrne odstranjena shranjena kola do vključno `doKola`: številke morajo teči brez
   vrzeli, srečanje pa se ne more vrniti v kolo, ki ga ni. */
function vrniKola(stanje: StanjeTerminov, zacetno: StanjeTerminov, doKola: number): StanjeTerminov {
  const manjka = zacetno.kola.filter((k) => k.kolo <= doKola && !najdiKolo(stanje, k.kolo))
  if (manjka.length === 0) return stanje
  return { ...stanje, kola: [...stanje.kola, ...manjka].sort((a, b) => a.kolo - b.kolo) }
}

export function razveljavi(
  stanje: StanjeTerminov, zacetno: StanjeTerminov, sprememba: Sprememba, ure: UreLige,
): StanjeTerminov {
  const prej = new Map(zacetno.srecanja.map((s) => [s.id, s]))

  if (sprememba.vrsta === 'srecanje') {
    const z = prej.get(sprememba.id)
    if (!z) return stanje
    return spremeniSrecanje(vrniKola(stanje, zacetno, z.kolo ?? 0), sprememba.id, z)
  }

  const { kolo } = sprememba
  if (sprememba.vrsta === 'odstranjeno-kolo') return vrniKola(stanje, zacetno, kolo)

  if (sprememba.vrsta === 'kolo') {
    const z = najdiKolo(zacetno, kolo)
    if (!z) return stanje
    const krogi = spremenjeniKrogi(stanje, prej, kolo, ure)
    const vrnjena = new Map([...krogi].flatMap((krog) =>
      pariKroga(stanje, prej, kolo, krog).map((p): [number, string] => [p.s.id, p.z.ura])))
    return {
      kola: stanje.kola.map((k) => (k.kolo === kolo ? z : k)),
      srecanja: stanje.srecanja.map((s) => ({ ...s, ura: vrnjena.get(s.id) ?? s.ura })),
    }
  }

  /* Neshranjeno kolo izgine; srečanja iz njega se vrnejo v shranjeno stanje,
     poznejša neshranjena kola pa zapolnijo njegovo številko. */
  const vKolu = stanje.srecanja.filter((s) => s.kolo === kolo)
  const najvisje = Math.max(0, ...vKolu.map((s) => prej.get(s.id)?.kolo ?? 0))
  const brez: StanjeTerminov = {
    kola: stanje.kola.filter((k) => k.kolo !== kolo)
      .map((k) => (k.kolo > kolo ? { ...k, kolo: k.kolo - 1 } : k)),
    srecanja: stanje.srecanja.map((s) => {
      if (s.kolo === kolo) return prej.get(s.id) ?? s
      return s.kolo !== null && s.kolo > kolo ? { ...s, kolo: s.kolo - 1 } : s
    }),
  }
  return vrniKola(brez, zacetno, najvisje)
}
