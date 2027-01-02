/* Ligaški večer s tablicami (V91): kaj piše na kartici srečanja in kako se urnik zloži v
   vrste. Vrsta = katero srečanje na paru miz po vrsti (1, 2 …); ob enakih urah nosi uro. */
import type { NapravaMizeDto, SrecanjeVeceraDto, StranEkipe, VecerDto } from '../api/tipi'
import { uraStreznika } from './uraStreznika'

/* Par miz p obsega mizi 2p−1 in 2p. */
export const mizePara = (par: number): [number, number] => [2 * par - 1, 2 * par]
export const oznakaPara = (par: number) => mizePara(par).join(' + ')

export const jeZaceto = (s: SrecanjeVeceraDto) => s.stanje !== 'CAKA' && s.stanje !== 'POSTAVA'

/* Ura termina (»19:45«); polnoč pomeni, da ura ni določena. */
export function uraTermina(zacetek: string | null): string | null {
  const ura = zacetek?.slice(11, 16)
  return !ura || ura === '00:00' ? null : ura
}

const kdaj = (s: SrecanjeVeceraDto) => (s.koncanoObMs === null ? '' : ` ${uraStreznika(s.koncanoObMs)}`)

/* Mono vrstica na kartici. */
export function opisStanja(s: SrecanjeVeceraDto): string {
  if (s.klic) {
    return s.klic.vrsta === 'IGRALEC' ? 'Kliče: nov igralec' : s.klic.vrsta === 'PREDAJA' ? 'Kliče: predaja' : 'Kliče te'
  }
  switch (s.stanje) {
    case 'CAKA':
      if (s.izvirnoKolo !== null) return `Prestavljeno iz ${s.izvirnoKolo}. kola`
      return s.nacin === 'SODNIK' ? 'S sodniki' : 'Čaka'
    case 'POSTAVA':
      return `Postava ${Number(s.postava1) + Number(s.postava2)} od 2`
    case 'IGRA':
      return `${s.tekem} od ${s.vsehTekem} tekem`
    case 'POTRDITEV':
      return s.potrditev1 || s.potrditev2 ? 'Potrdila 1 od 2 ekip' : 'Čaka na potrditev'
    case 'KONCANO':
      return s.brezBoja ? 'Brez boja' : `Končano${kdaj(s)}`
    case 'PREVZETO':
      return 'Vpisuješ ti'
  }
}

/* Barva kartice: klic ima prednost pred stanjem. */
export function razredStanja(s: SrecanjeVeceraDto): 'caka' | 'igra' | 'klic' | 'podpis' | 'konec' {
  if (s.klic) return 'klic'
  if (s.stanje === 'KONCANO') return 'konec'
  if (s.stanje === 'POTRDITEV') return 'podpis'
  return s.stanje === 'IGRA' || s.stanje === 'PREVZETO' || s.stanje === 'POSTAVA' ? 'igra' : 'caka'
}

/* Izid na kartici; pred začetkom ga ni. */
export const izidVecera = (s: SrecanjeVeceraDto) =>
  jeZaceto(s) ? `${s.dobljene1} : ${s.dobljene2}` : '–'

/* Kaj ekipa želi, za rdečo vrstico in predal. */
export function besediloKlica(s: SrecanjeVeceraDto): string {
  if (!s.klic) return ''
  const ekipa = s.klic.stran === null ? null : imeStrani(s, s.klic.stran)
  if (s.klic.vrsta === 'IGRALEC') return `${ekipa ? `${ekipa}: ` : ''}igralca ni na seznamu.`
  if (s.klic.vrsta === 'PREDAJA') return `${ekipa ? `${ekipa}: ` : ''}igralec predaja ali ga ni.`
  return 'Pridi k mizi.'
}

export const imeStrani = (s: { ekipa1: string; ekipa2: string }, stran: StranEkipe) =>
  stran === 'DOMACI' ? s.ekipa1 : s.ekipa2

export interface VrstaUrnika {
  vrsta: number
  /* skupna ura srečanj vrste; null = ure se razlikujejo ali niso določene */
  ura: string | null
  srecanj: number
}

/* Vrste urnika po vrsti. Vedno vsaj ena, tudi v praznem večeru. */
export function vrsteUrnika(srecanja: SrecanjeVeceraDto[]): VrstaUrnika[] {
  const naMizah = srecanja.filter((s) => s.par !== null)
  const zadnja = Math.max(1, ...naMizah.map((s) => s.vrstniRed))
  return Array.from({ length: zadnja }, (_, i) => {
    const v = naMizah.filter((s) => s.vrstniRed === i + 1)
    const ure = new Set(v.map((s) => uraTermina(s.zacetek)))
    return { vrsta: i + 1, ura: ure.size === 1 ? [...ure][0] : null, srecanj: v.length }
  })
}

export const naMestu = (srecanja: SrecanjeVeceraDto[], par: number, vrsta: number) =>
  srecanja.find((s) => s.par === par && s.vrstniRed === vrsta) ?? null

/* Števci glave: pred začetkom razpored in tablice, med večerom potek. */
export function stevciVecera(v: VecerDto): { stevilo: string; oznaka: string }[] {
  const koncanih = v.srecanja.filter((s) => s.stanje === 'KONCANO').length
  const zacetih = v.srecanja.filter((s) => jeZaceto(s) && s.stanje !== 'KONCANO').length
  if (koncanih + zacetih === 0) {
    const pari = new Set(v.naprave.filter((n) => n.stanje === 'POVEZANA').map((n) => Math.ceil(n.miza / 2)))
    return [
      { stevilo: String(v.srecanja.length), oznaka: 'srečanj' },
      { stevilo: `${pari.size} / ${v.steviloParov}`, oznaka: 'parov ima tablico' },
    ]
  }
  return [
    { stevilo: String(zacetih), oznaka: 'v igri' },
    { stevilo: String(koncanih), oznaka: 'končano' },
    { stevilo: String(v.srecanja.length - koncanih - zacetih), oznaka: 'še čaka' },
  ]
}

/* Tablice para: pri zapisniku zadošča ena, pri sodnikih po ena na mizi. */
export function tablicePara(v: VecerDto, par: number): { povezane: NapravaMizeDto[]; manjka: number | null } {
  const mizi = mizePara(par)
  const povezane = v.naprave.filter((n) => mizi.includes(n.miza) && n.stanje === 'POVEZANA')
  const sodniki = v.srecanja.some((s) => s.par === par && s.nacin === 'SODNIK' && s.stanje !== 'KONCANO')
  if (povezane.length === 0) return { povezane, manjka: mizi[0] }
  return { povezane, manjka: sodniki ? mizi.find((m) => !povezane.some((n) => n.miza === m)) ?? null : null }
}
