/* Stanja bloka »Zdaj na mizah« za razvojno pot /dev/zdaj-na-mizah in za teste. Tekme, števila
   in ključi stanj so prepis predaje design_handoff_zdaj_na_mizah (prototip.js), da se posnetek
   lahko primerja z njenim. */
import type { DvoranaDto, IgraVZivoDto, NizVnos, TekmaVZivoDto, TurnirDto } from '../api/tipi'
import { STANJA as STANJA_GLAVE } from './glavaTurnirjaPodatki'

type Izid = [number, number]
const niz = ([tocke1, tocke2]: Izid): NizVnos => ({ tocke1, tocke2 })

const priimek = (ime: string) =>
  ime.split(' / ').map((i) => i.split(' ').slice(1).join(' ') || i).join('/')

let zaporedje = 0
export function tekma(
  miza: number,
  ime1: string,
  ime2: string,
  kategorija: string,
  del: string,
  nizi: Izid[],
  tocke: Izid | null,
  servis: 1 | 2 | null,
  polja: Partial<TekmaVZivoDto> = {},
): TekmaVZivoDto {
  return {
    idTekme: ++zaporedje,
    idDogodka: 1,
    kategorija,
    del,
    miza,
    miza2: null,
    ime1,
    ime2,
    priimek1: priimek(ime1),
    priimek2: priimek(ime2),
    nizi: nizi.map(niz),
    tocke: tocke && niz(tocke),
    servis,
    igraSe: true,
    poklicanaOb: '2026-11-28T10:00:00',
    minutOdKlica: 15,
    dobljene1: null,
    dobljene2: null,
    igre: null,
    ...polja,
  }
}

function igra(
  miza: number,
  oznaka: string,
  ime1: string,
  ime2: string,
  nizi: Izid[],
  tocke: Izid,
  servis: 1 | 2,
): IgraVZivoDto {
  return { miza, oznaka, ime1, ime2, nizi: nizi.map(niz), tocke: niz(tocke), servis }
}

const caka = (minutOdKlica: number) => ({ igraSe: false, minutOdKlica })

export const TEKME: TekmaVZivoDto[] = [
  tekma(1, 'Luka Vrhovnik', 'Jan Zupan', 'Člani', 'Skupina 3', [[11, 8], [9, 11], [11, 6]], [6, 4], 1),
  tekma(2, 'Matic Potočnik', 'Žan Kos', 'Člani', 'Skupina 1', [[11, 5], [11, 9]], [3, 7], 2),
  tekma(4, 'Sara Bajc', 'Eva Pirc', 'Članice', 'Skupina A', [[8, 11]], [5, 5], 1),
  tekma(5, 'Rok Kavčič', 'Tim Petek', 'Kadeti', 'Skupina 2', [[11, 9], [7, 11], [12, 10], [9, 11]], [8, 9], 2),
  tekma(6, 'Blaž Hribar', 'Nejc Žagar', 'Člani', 'Skupina 2', [[11, 7]], [9, 6], 1),
  tekma(8, 'Filip Bizjak', 'Lovro Medved', 'Mladinci', 'Osmina finala', [], null, null, caka(3)),
  tekma(9, 'Aljaž Sever', 'Miha Jereb', 'Člani', 'Skupina 3', [[11, 13], [11, 8]], null, null),
  tekma(11, 'NTK Savinja', 'ŠD Ptuj', 'Ekipe', 'Skupina B', [], null, null, {
    miza2: 12,
    priimek1: 'NTK Savinja',
    priimek2: 'ŠD Ptuj',
    dobljene1: 2,
    dobljene2: 1,
    igre: [
      igra(11, 'A-X', 'Krajnc', 'Golob', [[11, 9], [6, 11]], [7, 5], 1),
      igra(12, 'B-Y', 'Turk', 'Bezjak', [[8, 11], [9, 11]], [3, 6], 2),
    ],
  }),
  tekma(13, 'Nika Furlan', 'Lana Hočevar', 'Članice', 'Skupina B', [], [4, 2], 2),
  tekma(14, 'Luka Kokalj / Jan Logar', 'Tine Rebec / Vid Fras', 'Dvojice', 'Četrtfinale', [[11, 6], [9, 11]], [10, 10], 1),
  tekma(16, 'Leon Majcen', 'Oskar Rems', 'Kadeti', 'Skupina 3', [], null, null, caka(1)),
  tekma(17, 'Gal Vrečko', 'Urban Zorko', 'Člani', 'Skupina 4', [[6, 11], [11, 4]], [2, 5], 1),
  tekma(19, 'Matej Hren', 'Rok Ferk', 'Mladinci', 'Osmina finala', [[11, 9], [11, 13]], [7, 3], 2),
  tekma(20, 'David Ribič', 'Jaka Lah', 'Kadeti', 'Skupina 2', [[5, 11]], [10, 8], 1),
]

export const DVORANA: DvoranaDto = { steviloMiz: 20, izklopljeneMize: [10], zasedeneDrugje: [] }

export interface StanjeMiz {
  tekme: TekmaVZivoDto[]
  dvorana: DvoranaDto
  odprt: boolean
  iskanje?: string
  /* povečana miza */
  miza?: number
  /* tekma na povečani mizi se po toliko sekundah konča */
  konecCez?: number
}

const sSpremembo = (miza: number, polja: Partial<TekmaVZivoDto>) =>
  TEKME.map((t) => (t.miza === miza ? { ...t, ...polja } : t))
const naListku = sSpremembo(6, { ...caka(18), tocke: null, nizi: [], servis: null })
const odprto = { tekme: TEKME, dvorana: DVORANA, odprt: true }

export const STANJA: Record<string, StanjeMiz> = {
  zaprto: { ...odprto, odprt: false },
  odprto,
  iskanje: { ...odprto, iskanje: 'krajnc' },
  'stanja-miz': { ...odprto, tekme: naListku, dvorana: { ...DVORANA, zasedeneDrugje: [15, 18] } },
  tocke: { ...odprto, miza: 1 },
  nizi: { ...odprto, miza: 9 },
  dvojice: { ...odprto, miza: 14 },
  ekipno: { ...odprto, miza: 11 },
  poklicana: { ...odprto, miza: 16 },
  'brez-izida': { ...odprto, tekme: naListku, miza: 6 },
  skrajnosti: {
    ...odprto,
    tekme: sSpremembo(5, {
      ime1: 'Anastazija Kastelic-Novak',
      priimek1: 'Kastelic-Novak',
      ime2: 'Aleksander Podgoršek',
      priimek2: 'Podgoršek',
      tocke: niz([12, 13]),
    }),
    miza: 5,
  },
  /* Stanja, ki jih predaja nima na posnetkih. */
  'malo-miz': { ...odprto, tekme: TEKME.slice(0, 2), dvorana: { ...DVORANA, steviloMiz: 4 } },
  konec: { ...odprto, miza: 1, konecCez: 6 },
}

/* Turnir s tremi dogodki v teku in dovolj odigranimi tekmami za zavihek Zanimivosti. */
const [vzorec] = STANJA_GLAVE.gledalec.dogodki as Exclude<typeof STANJA_GLAVE.gledalec.dogodki, string>
const dogodek = (id: number, ime: string, odigranihTekem: number, vsehTekem: number, polja = {}) => ({
  ...vzorec,
  id,
  ime,
  starostnaKategorija: null,
  sistemTekmovanja: 'SKUPINE_IZLOCILNI' as const,
  steviloSkupin: 8,
  velikostSkupine: null,
  odigranihTekem,
  vsehTekem,
  ...polja,
})
export const DOGODKI = [
  dogodek(1, 'Člani', 41, 72, { spolKategorija: 'MOSKI' }),
  dogodek(2, 'Članice', 18, 34, { spolKategorija: 'ZENSKE' }),
  dogodek(3, 'Kadeti', 37, 78, { starostnaKategorija: 'U15' }),
]
export const TURNIR: TurnirDto = {
  ...STANJA_GLAVE.gledalec.turnir,
  ime: 'Odprto prvenstvo Celja',
  kraj: { postnaSt: 3000, ime: 'Celje' },
  datumZacetka: '2026-11-28',
  steviloDogodkov: DOGODKI.length,
  dogodkovVTeku: DOGODKI.length,
  odigranihTekem: 96,
  vsehTekem: 184,
}
