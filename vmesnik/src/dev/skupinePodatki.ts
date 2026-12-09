/* Stalni vzorčni podatki za posnetke prenove skupin (design_handoff_skupine_matrika,
   prototip/skupine-podatki.js, prepisano dobesedno): 18 izmišljenih igralcev v petih
   skupinah, krogi A (2.–4.), C (1. in 2., 3. in 4.), skupina D v teku s tekmo v igri,
   skupina E še ni začeta; posebej ekipni dogodek z eno skupino. Samo za razvoj
   (harness /dev/skupine). Lestvice in krogi so zapisani tako, kot bi jih vrnil strežnik
   (RazvrstitevStoritev), da se okno izračuna izriše iz pravih KrogDto. */
import type {
  DogodekDto,
  KrogDto,
  MrezaDto,
  PrijavaDto,
  SkupinaDto,
  StatusTekme,
  TekmaDto,
  TekmaVZivoDto,
  VrsticaLestviceDto,
} from '../api/tipi'

type Kljuc = string

const IG: Record<Kljuc, [string, string, string, number]> = {
  kranjc: ['Jure', 'Kranjc', 'Fužinar', 1642],
  zupan: ['Matic', 'Zupan', 'Sobota', 1518],
  golob: ['Anže', 'Golob', 'Olimpija', 1490],
  hribar: ['Luka', 'Hribar', 'Krka', 1544],
  abraham: ['Žiga', 'Abraham', 'Fužinar', 1712],
  golnar: ['Filip', 'Golnar', 'Sobota', 1563],
  ovsenik: ['Tevž', 'Ovsenik Eržen', 'Namiznoteniški klub B2', 1398],
  kos: ['Nejc', 'Kos', 'Arrigoni', 1588],
  zagar: ['Tim', 'Žagar', 'Maribor', 1601],
  petek: ['Gal', 'Petek', 'Krka', 1455],
  mlakar: ['Rok', 'Mlakar', 'Ilirija', 1470],
  turk: ['Blaž', 'Turk', 'Celje', 1622],
  bizjak: ['Jan', 'Bizjak', 'Kajuh', 1504],
  vidmar: ['Aljaž', 'Vidmar', 'Ljubljana', 1530],
  kovacic: ['Miha', 'Kovačič', 'Vesna', 1480],
  rozman: ['Nik', 'Rozman', 'Ptuj', 1502],
  pavlic: ['Erik', 'Pavlič', 'Tempo', 1410],
  kralj: ['Svit', 'Kralj', 'Fužinar', 1388],
}

const EKIPE: Record<Kljuc, [string, string[]]> = {
  fuz: ['NTK Fužinar 1', ['Abraham', 'Kranjc', 'Kralj']],
  krk: ['NTK Krka 2', ['Hribar', 'Petek']],
  sob: ['NTK Sobota', ['Golnar', 'Zupan', 'Rozman']],
}

/* [kolo, a, b, nizi a, nizi b, stanje] */
type Tekma = [number, Kljuc, Kljuc, number, number, ('vigri' | 'ni')?]

interface Krog {
  clani: Kljuc[]
  odlocilo: KrogDto['odlocilo']
  enakeZmage: number | null
}

interface Skupina {
  oznaka: string
  red: Kljuc[]
  tekme: Tekma[]
  krogi?: Krog[]
}

const SKUPINE: Skupina[] = [
  {
    oznaka: 'A',
    red: ['kranjc', 'zupan', 'golob', 'hribar'],
    tekme: [
      [1, 'kranjc', 'hribar', 3, 2], [1, 'zupan', 'golob', 2, 3], [2, 'kranjc', 'golob', 3, 0],
      [2, 'zupan', 'hribar', 3, 1], [3, 'kranjc', 'zupan', 3, 0], [3, 'hribar', 'golob', 3, 2],
    ],
    krogi: [{ clani: ['zupan', 'golob', 'hribar'], odlocilo: 'NIZI', enakeZmage: 1 }],
  },
  {
    oznaka: 'B',
    red: ['abraham', 'golnar', 'ovsenik'],
    tekme: [[1, 'golnar', 'ovsenik', 3, 1], [2, 'abraham', 'ovsenik', 3, 1], [3, 'abraham', 'golnar', 3, 0]],
  },
  {
    oznaka: 'C',
    red: ['kos', 'zagar', 'petek', 'mlakar'],
    tekme: [
      [1, 'kos', 'mlakar', 1, 3], [1, 'zagar', 'petek', 3, 0], [2, 'kos', 'petek', 3, 1],
      [2, 'zagar', 'mlakar', 3, 1], [3, 'kos', 'zagar', 3, 2], [3, 'petek', 'mlakar', 3, 1],
    ],
    krogi: [
      { clani: ['kos', 'zagar'], odlocilo: 'ZMAGE', enakeZmage: null },
      { clani: ['petek', 'mlakar'], odlocilo: 'ZMAGE', enakeZmage: null },
    ],
  },
  {
    oznaka: 'D',
    red: ['turk', 'bizjak', 'vidmar', 'kovacic'],
    tekme: [
      [1, 'turk', 'kovacic', 3, 0], [1, 'vidmar', 'bizjak', 2, 3], [2, 'turk', 'bizjak', 3, 1],
      [2, 'vidmar', 'kovacic', 2, 1, 'vigri'], [3, 'turk', 'vidmar', 0, 0, 'ni'], [3, 'kovacic', 'bizjak', 0, 0, 'ni'],
    ],
  },
  {
    oznaka: 'E',
    red: ['rozman', 'pavlic', 'kralj'],
    tekme: [[1, 'pavlic', 'kralj', 0, 0, 'ni'], [2, 'rozman', 'kralj', 0, 0, 'ni'], [3, 'rozman', 'pavlic', 0, 0, 'ni']],
  },
]

const EKIPNA: Skupina = {
  oznaka: 'A',
  red: ['fuz', 'krk', 'sob'],
  tekme: [[1, 'krk', 'sob', 4, 3], [2, 'fuz', 'sob', 4, 1], [3, 'fuz', 'krk', 4, 2]],
}

interface Oseba {
  id: number
  polno: string
  ime: string | null
  priimek: string
  klub: string | null
  rating: number | null
  kader: string[]
}

function osebe(ekipno: boolean): Map<Kljuc, Oseba> {
  const m = new Map<Kljuc, Oseba>()
  if (ekipno) {
    Object.entries(EKIPE).forEach(([k, [ime, kader]], i) =>
      m.set(k, { id: 101 + i, polno: ime, ime: null, priimek: ime, klub: null, rating: null, kader }),
    )
  } else {
    Object.entries(IG).forEach(([k, [ime, priimek, klub, rating]], i) =>
      m.set(k, { id: i + 1, polno: `${ime} ${priimek}`, ime, priimek, klub, rating, kader: [] }),
    )
  }
  return m
}

function prijava(o: Oseba, ekipno: boolean): PrijavaDto {
  return {
    id: o.id,
    idIgralca: ekipno ? null : o.id,
    polnoIme: o.polno,
    ime: o.ime,
    priimek: ekipno ? null : o.priimek,
    klub: o.klub,
    idIgralca2: null,
    polnoIme2: null,
    ime2: null,
    priimek2: null,
    klub2: null,
    status: 'PRIJAVLJEN',
    stNosilca: null,
    ratingObZrebu: o.rating,
    ratingObZrebu2: null,
    koncnoMesto: null,
    rating: o.rating,
    rating2: null,
    idSkupina: null,
    mestoVSkupini: null,
    idEkipa: null,
    kader: o.kader,
  } as unknown as PrijavaDto
}

interface Izkupicek {
  z: number
  p: number
  za: number
  proti: number
  odigrane: number
}

function izkupicki(s: Skupina, med?: Kljuc[]): Map<Kljuc, Izkupicek> {
  const m = new Map<Kljuc, Izkupicek>((med ?? s.red).map((k) => [k, { z: 0, p: 0, za: 0, proti: 0, odigrane: 0 }]))
  for (const [, a, b, na, nb, stanje] of s.tekme) {
    if (stanje) continue
    const A = m.get(a)
    const B = m.get(b)
    if (!A || !B) continue
    A.za += na
    A.proti += nb
    B.za += nb
    B.proti += na
    A.odigrane++
    B.odigrane++
    if (na > nb) {
      A.z++
      B.p++
    } else {
      B.z++
      A.p++
    }
  }
  return m
}

function zgradi(sk: Skupina[], ekipno: boolean, prviId: number): { skupine: SkupinaDto[]; tekme: TekmaDto[] } {
  const os = osebe(ekipno)
  const skupine: SkupinaDto[] = []
  const tekme: TekmaDto[] = []
  sk.forEach((s, g) => {
    const idSkupina = prviId + g
    const cela = izkupicki(s)
    const krogi: KrogDto[] = (s.krogi ?? []).map((kr) => {
      const med = izkupicki(s, kr.clani)
      const dveh = kr.clani.length === 2
      const odMesta = s.red.indexOf(kr.clani[0]) + 1
      const medTekme = s.tekme.filter(([, a, b, , , st]) => !st && kr.clani.includes(a) && kr.clani.includes(b))
      return {
        odMesta,
        doMesta: odMesta + kr.clani.length - 1,
        odlocilo: kr.odlocilo,
        enakeZmage: kr.enakeZmage,
        vseTekmeOdigrane: true,
        tockeManjkajo: false,
        clani: kr.clani.map((k) => ({
          idPrijave: os.get(k)!.id,
          ime: os.get(k)!.polno,
          mesto: s.red.indexOf(k) + 1,
          zmage: kr.odlocilo === 'ZMAGE' ? med.get(k)!.z : null,
          nizi: kr.odlocilo === 'NIZI' || kr.odlocilo === 'TOCKE' ? { za: med.get(k)!.za, proti: med.get(k)!.proti } : null,
          tocke: null,
          medNjimi: [],
        })),
        opombe: [],
        tekme: medTekme.map(([, a, b, na, nb]) => {
          /* Pri krogu dveh je prvi v tekmi kroga višje uvrščeni (kot v strežniku). */
          const obrni = dveh && a !== kr.clani[0]
          return {
            ime1: os.get(obrni ? b : a)!.polno,
            ime2: os.get(obrni ? a : b)!.polno,
            nizi1: obrni ? nb : na,
            nizi2: obrni ? na : nb,
            prviZmagal: obrni ? nb > na : na > nb,
            izid: null,
          }
        }),
      }
    })
    const krogPo = new Map<Kljuc, number>()
    krogi.forEach((kr, i) => (s.krogi ?? [])[i].clani.forEach((k) => krogPo.set(k, kr.odMesta)))
    const lestvica: VrsticaLestviceDto[] = s.red.map((k, i) => {
      const o = os.get(k)!
      const x = cela.get(k)!
      return {
        idPrijave: o.id,
        idIgralca: ekipno ? null : o.id,
        polnoIme: o.polno,
        klub: o.klub,
        odigrane: x.odigrane,
        zmage: x.z,
        porazi: x.p,
        niziZa: x.za,
        niziProti: x.proti,
        mesto: i + 1,
        krog: krogPo.get(k) ?? null,
      }
    })
    skupine.push({
      id: idSkupina,
      oznaka: s.oznaka,
      stopnja: 1,
      ime: null,
      prvoMesto: null,
      nivo: 1,
      lestvica,
      krogi,
    } as SkupinaDto)

    const poKolih = new Map<number, number>()
    s.tekme.forEach(([kolo, a, b, na, nb, stanje]) => {
      const pozicija = (poKolih.get(kolo) ?? 0) + 1
      poKolih.set(kolo, pozicija)
      const A = os.get(a)!
      const B = os.get(b)!
      const status: StatusTekme = stanje === 'vigri' ? 'V_IGRI' : stanje === 'ni' ? 'PRIPRAVLJENA' : 'KONCANA'
      const koncana = status === 'KONCANA'
      const udelezenec = (o: Oseba) => ({
        idPrijave: o.id,
        polnoIme: o.polno,
        klub: o.klub,
        polnoIme2: null,
        klub2: null,
        priimek: o.priimek,
        priimek2: null,
      })
      tekme.push({
        id: idSkupina * 10 + tekme.filter((t) => t.idSkupina === idSkupina).length + 1,
        faza: 'SKUPINA',
        idSkupina,
        kolo,
        pozicija,
        status,
        izidTip: null,
        steviloNizov: 5,
        udelezenec1: udelezenec(A),
        udelezenec2: udelezenec(B),
        dobljeniNizi1: koncana ? na : 0,
        dobljeniNizi2: koncana ? nb : 0,
        nizi: [],
        idZmagovalcaPrijave: koncana ? (na > nb ? A.id : B.id) : null,
        miza: null,
        spremembaElo1: null,
        spremembaElo2: null,
        ratingPred1: null,
        ratingPred2: null,
        idSrecanje: null,
        idPrenesena: null,
        idZreb: null,
        razponOd: null,
        razponDo: null,
        idIzvorZmagovalca1: null,
        idIzvorZmagovalca2: null,
        listekNatisnjenOb: null,
      } as TekmaDto)
    })
  })
  return { skupine, tekme }
}

function dogodek(ekipno: boolean, steviloSkupin: number): DogodekDto {
  return {
    id: 1,
    idTurnir: 1,
    ime: ekipno ? 'Ekipno' : 'Kadeti',
    disciplina: ekipno ? 'EKIPNO' : 'POSAMEZNO',
    spolKategorija: 'MOSKI',
    starostnaKategorija: null,
    sistemTekmovanja: 'SKUPINE_IZLOCILNI',
    privzetoSteviloNizov: 5,
    steviloSkupin,
    velikostSkupine: 4,
    status: 'V_TEKU',
    dejanskiStatus: 'V_TEKU',
    steviloPrijav: 18,
    vir: null,
  } as unknown as DogodekDto
}

export function mrezaSkupin(ekipno: boolean): MrezaDto {
  const { skupine, tekme } = ekipno ? zgradi([EKIPNA], true, 600) : zgradi(SKUPINE, false, 500)
  const os = osebe(ekipno)
  return {
    dogodek: dogodek(ekipno, skupine.length),
    prijave: [...os.values()].map((o) => prijava(o, ekipno)),
    tekme,
    skupine,
    lestvica: [],
    krogi: [],
    izbor: null,
    svRegija: null,
  }
}

/* Tekma Vidmar–Kovačič v skupini D teče na napravi mize: 2:1 v nizih. */
export function tekmeVZivo(podatki: MrezaDto): Map<number, TekmaVZivoDto> {
  const tekma = podatki.tekme.find((t) => t.status === 'V_IGRI')
  if (!tekma) return new Map()
  const v: TekmaVZivoDto = {
    idTekme: tekma.id,
    idDogodka: 1,
    kategorija: 'Kadeti',
    del: 'Skupina D',
    miza: 3,
    ime1: tekma.udelezenec1?.polnoIme ?? null,
    ime2: tekma.udelezenec2?.polnoIme ?? null,
    nizi: [
      { tocke1: 11, tocke2: 7 },
      { tocke1: 9, tocke2: 11 },
      { tocke1: 11, tocke2: 8 },
    ],
    tocke: null,
    servis: null,
    igraSe: true,
    poklicanaOb: null,
    dobljene1: null,
    dobljene2: null,
    igre: null,
  }
  return new Map([[tekma.id, v]])
}
