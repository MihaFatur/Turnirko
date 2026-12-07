/* Naprava mize (digitalno vodenje, V81; docs/NACRT-DIGITALNO-VODENJE.md): pravila
   tekme na napravi sodnika in shramba na napravi.

   Naprava drži celotno stanje tekme (PotekDto) in ga ob vsaki spremembi pošlje v
   celoti z naraščajočo različico. Vsaka sprememba je NAJPREJ zapisana v localStorage
   (sinhrono: preživi izpad baterije takoj po dotiku), šele nato poslana. Strežnik
   shrani samo novejšo različico, zato je ponovitev varna, brez povezave pa se po
   vrnitvi pošlje samo zadnje stanje.

   Strani sta 1 (prijava1, levo) in 2 (prijava2, desno). */
import type {
  IgraNapraveDto,
  NizVnos,
  PotekDto,
  SrecanjeNapraveDto,
  TekmaNapraveDto,
  VrstaCasovnika,
} from '../api/tipi'

export type Stran = 1 | 2

export const STRANI: Stran[] = [1, 2]

export const druga = (s: Stran): Stran => (s === 1 ? 2 : 1)

/* Trajanje časovnikov v sekundah (odločitev lastnika 29. 11. 2026). */
export const TRAJANJE: Record<VrstaCasovnika, number> = {
  OGREVANJE: 120,
  TIMEOUT_1: 60,
  TIMEOUT_2: 60,
  ODMOR: 60,
}

export function prazenPotek(nacin: PotekDto['nacin'] = 'NIZ'): PotekDto {
  return {
    nacin,
    nizi: [],
    tocke: nacin === 'TOCKE' ? { tocke1: 0, tocke2: 0 } : null,
    servisPrvi: null,
    timeout1: false,
    timeout2: false,
    rumeni1: false,
    rumeni2: false,
    rdeci1: 0,
    rdeci2: 0,
    casovnik: null,
    niPrisel: null,
    zacetekOb: null,
  }
}

export const tockeStrani = (n: NizVnos, s: Stran) => (s === 1 ? n.tocke1 : n.tocke2)

/* Končan niz po pravilih: do 11 z razliko vsaj 2, nad 11 razlika natanko 2. */
export function konecNizaVeljaven(n: NizVnos): boolean {
  const vec = Math.max(n.tocke1, n.tocke2)
  const manj = Math.min(n.tocke1, n.tocke2)
  return manj >= 0 && ((vec === 11 && manj <= 9) || (vec > 11 && vec - manj === 2))
}

/* Izid niza je določen z zmagovalcem in točkami poraženca: do 9 točk je 11, od 10
   naprej dve več. Sodnik zato vpiše samo dve stvari. */
export function nizIzPorazenca(zmagovalec: Stran, tockePorazenca: number): NizVnos {
  const vec = tockePorazenca <= 9 ? 11 : tockePorazenca + 2
  return zmagovalec === 1 ? { tocke1: vec, tocke2: tockePorazenca } : { tocke1: tockePorazenca, tocke2: vec }
}

export function dobljeni(nizi: NizVnos[]): { 1: number; 2: number } {
  const d = { 1: 0, 2: 0 }
  for (const n of nizi) d[n.tocke1 > n.tocke2 ? 1 : 2]++
  return d
}

export function zmagovalecTekme(nizi: NizVnos[], zaZmago: number): Stran | null {
  const d = dobljeni(nizi)
  if (d[1] >= zaZmago) return 1
  if (d[2] >= zaZmago) return 2
  return null
}

/* Kdo servira zdaj: menjava na dve točki, od 10 : 10 na vsako; v naslednjem nizu
   začne drugi. Isto pravilo ima strežnik (NapraveStoritev.kdoServira). */
export function kdoServira(p: PotekDto): Stran | null {
  if (p.nacin !== 'TOCKE' || !p.servisPrvi || !p.tocke) return null
  const prvi: Stran = p.nizi.length % 2 === 0 ? p.servisPrvi : druga(p.servisPrvi)
  const tock = p.tocke.tocke1 + p.tocke.tocke2
  const menjav = tock >= 20 ? 10 + (tock - 20) : Math.floor(tock / 2)
  return menjav % 2 === 0 ? prvi : druga(prvi)
}

/* Kazen rdečega kartona po ITTF: prvi = 1 točka nasprotniku, drugi = 2, tretji =
   poziv organizatorju (vrhovni sodnik); naslednji je n-ti karton te strani. */
export function kazenRdecega(n: number): number {
  return n === 1 ? 1 : n === 2 ? 2 : 0
}

export const rdeci = (p: PotekDto, s: Stran) => (s === 1 ? p.rdeci1 : p.rdeci2)
export const rumeni = (p: PotekDto, s: Stran) => (s === 1 ? p.rumeni1 : p.rumeni2)
export const timeout = (p: PotekDto, s: Stran) => (s === 1 ? p.timeout1 : p.timeout2)

/* ---------- spremembe (vsaka vrne nov potek) ---------- */

const zacetek = (p: PotekDto, zdaj: number) => p.zacetekOb ?? zdaj

export function zacniOgrevanje(p: PotekDto, zdaj: number): PotekDto {
  return { ...p, zacetekOb: zacetek(p, zdaj), casovnik: { vrsta: 'OGREVANJE', zacetekOb: zdaj, trajanje: TRAJANJE.OGREVANJE } }
}

export function zacni(p: PotekDto, zdaj: number): PotekDto {
  return { ...p, zacetekOb: zacetek(p, zdaj) }
}

export function vzemiTimeout(p: PotekDto, s: Stran, zdaj: number): PotekDto {
  if (timeout(p, s)) return p
  const vrsta: VrstaCasovnika = s === 1 ? 'TIMEOUT_1' : 'TIMEOUT_2'
  return {
    ...p,
    ...(s === 1 ? { timeout1: true } : { timeout2: true }),
    casovnik: { vrsta, zacetekOb: zdaj, trajanje: TRAJANJE[vrsta] },
  }
}

export function dajRumeni(p: PotekDto, s: Stran): PotekDto {
  return { ...p, ...(s === 1 ? { rumeni1: true } : { rumeni2: true }) }
}

/* Rdeči karton: pri štetju točk kazen prišteje sama, pri vpisu niza jo sodnik
   upošteva v izidu (vmesnik ga opomni). */
export function dajRdeci(p: PotekDto, s: Stran): PotekDto {
  const n = rdeci(p, s) + 1
  const kazen = kazenRdecega(n)
  let tocke = p.tocke
  if (p.nacin === 'TOCKE' && tocke && kazen > 0) {
    tocke = druga(s) === 1 ? { ...tocke, tocke1: tocke.tocke1 + kazen } : { ...tocke, tocke2: tocke.tocke2 + kazen }
  }
  return { ...p, tocke, ...(s === 1 ? { rdeci1: n } : { rdeci2: n }) }
}

export function dodajTocko(p: PotekDto, s: Stran, zdaj: number): PotekDto {
  const t = p.tocke ?? { tocke1: 0, tocke2: 0 }
  return {
    ...p,
    zacetekOb: zacetek(p, zdaj),
    tocke: s === 1 ? { ...t, tocke1: t.tocke1 + 1 } : { ...t, tocke2: t.tocke2 + 1 },
  }
}

export function odvzemiTocko(p: PotekDto, s: Stran): PotekDto {
  const t = p.tocke ?? { tocke1: 0, tocke2: 0 }
  return { ...p, tocke: s === 1 ? { ...t, tocke1: Math.max(0, t.tocke1 - 1) } : { ...t, tocke2: Math.max(0, t.tocke2 - 1) } }
}

/* Konec niza: niz gre med odigrane; če tekma ni odločena, steče odmor 1 min. */
export function dodajNiz(p: PotekDto, niz: NizVnos, zaZmago: number, zdaj: number): PotekDto {
  const nizi = [...p.nizi, niz]
  const odloceno = zmagovalecTekme(nizi, zaZmago) !== null
  return {
    ...p,
    zacetekOb: zacetek(p, zdaj),
    nizi,
    tocke: p.nacin === 'TOCKE' && !odloceno ? { tocke1: 0, tocke2: 0 } : null,
    casovnik: odloceno ? null : { vrsta: 'ODMOR', zacetekOb: zdaj, trajanje: TRAJANJE.ODMOR },
  }
}

/* Popravek zadnjega niza: pri štetju točk se niz vrne v števec (sodnik odvzame točko),
   pri vpisu se vpiše znova. */
export function odstraniZadnjiNiz(p: PotekDto): { potek: PotekDto; niz: NizVnos | null } {
  const niz = p.nizi[p.nizi.length - 1] ?? null
  if (!niz) return { potek: p, niz: null }
  return {
    potek: { ...p, nizi: p.nizi.slice(0, -1), tocke: p.nacin === 'TOCKE' ? niz : null, casovnik: null },
    niz,
  }
}

export function nastaviNacin(p: PotekDto, nacin: PotekDto['nacin']): PotekDto {
  if (p.nacin === nacin) return p
  return { ...p, nacin, tocke: nacin === 'TOCKE' ? { tocke1: 0, tocke2: 0 } : null }
}

/* ---------- ekipno srečanje (V82) ---------- */

/* Ključ tekme na napravi: tekma turnirja ali tekma ekipnega srečanja (id-ja sta iz
   različnih tabel, zato ne smeta trčiti). */
export const kljucTekme = (t: TekmaNapraveDto) => (t.idIgre ? `i${t.idIgre}` : `t${t.id}`)

/* Tekma srečanja v obliki tekme na napravi: isti koraki kot pri posamični tekmi. */
export function tekmaIgre(s: SrecanjeNapraveDto, igra: IgraNapraveDto): TekmaNapraveDto {
  return {
    id: s.idTekme,
    idIgre: igra.id,
    kategorija: s.kategorija,
    del: `${s.del} · ${igra.zaporedje}. tekma (${igra.oznaka === 'dvojice' ? 'dvojice' : igra.oznaka})`,
    steviloNizov: s.steviloNizov,
    nizovZaZmago: s.nizovZaZmago,
    dvojice: igra.dvojice,
    igralec1: igra.igralec1,
    igralec2: igra.igralec2,
    sodnik: null,
    poklicanaOb: null,
    potek: igra.potek,
    razlicica: igra.razlicica,
  }
}

/* Tekma srečanja, ki jo ta miza lahko vodi zdaj: prva po vrsti, ki čaka in je ne vodi
   druga miza (pri srečanju na dveh mizah vsaka vzame naslednjo prosto). Tekma, ki jo
   že vodi ta miza (zamenjana naprava), ima prednost. */
export function naslednjaIgra(s: SrecanjeNapraveDto, miza: number): IgraNapraveDto | null {
  const cakajo = s.igre.filter((i) => i.stanje === 'CAKA')
  return cakajo.find((i) => i.miza === miza) ?? cakajo.find((i) => i.miza === null) ?? null
}

/* Kartoni, dani v srečanju (po ITTF opomin velja za celo ekipno srečanje: naslednji
   prekršek istega igralca je rdeči karton). */
export function kartoniSrecanja(s: SrecanjeNapraveDto, lokalni: Map<number, PotekDto>):
  { igra: string; priimek: string; barva: 'rumen' | 'rdec'; stevilo: number }[] {
  const kartoni: { igra: string; priimek: string; barva: 'rumen' | 'rdec'; stevilo: number }[] = []
  for (const igra of s.igre) {
    const p = lokalni.get(igra.id) ?? igra.potek
    if (!p) continue
    for (const st of STRANI) {
      const i = st === 1 ? igra.igralec1 : igra.igralec2
      const r = rdeci(p, st)
      if (r > 0) kartoni.push({ igra: igra.oznaka, priimek: i.priimek, barva: 'rdec', stevilo: r })
      else if (rumeni(p, st)) kartoni.push({ igra: igra.oznaka, priimek: i.priimek, barva: 'rumen', stevilo: 1 })
    }
  }
  return kartoni
}

/* ---------- prikaz ---------- */

export function imeStrani(t: TekmaNapraveDto, s: Stran): { ime: string | null; priimek: string } {
  const i = s === 1 ? t.igralec1 : t.igralec2
  return { ime: i.ime, priimek: i.priimek }
}

export const priimek = (t: TekmaNapraveDto, s: Stran) => (s === 1 ? t.igralec1 : t.igralec2).priimek

export function sklonTock(n: number): string {
  if (n === 1) return 'točko'
  if (n === 2) return 'točki'
  if (n === 3 || n === 4) return 'točke'
  return 'točk'
}

export const mmss = (sek: number) => `${Math.floor(sek / 60)}:${String(sek % 60).padStart(2, '0')}`

/* Opis naprave za organizatorja (»Android · Chrome«): samo vrsta naprave in brskalnik,
   brez različic in drugih podatkov iz brskalnika. */
export function opisNaprave(ua: string): string | null {
  const sistem = /iPad/.test(ua) ? 'iPad'
    : /iPhone/.test(ua) ? 'iPhone'
    : /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Android telefon' : 'Android tablica')
    : /Windows/.test(ua) ? 'Windows'
    : /Mac OS X/.test(ua) ? 'Mac'
    : /Linux/.test(ua) ? 'Linux' : null
  const brskalnik = /SamsungBrowser/.test(ua) ? 'Samsung'
    : /Edg\//.test(ua) ? 'Edge'
    : /Firefox|FxiOS/.test(ua) ? 'Firefox'
    : /Chrome|CriOS/.test(ua) ? 'Chrome'
    : /Safari/.test(ua) ? 'Safari' : null
  const deli = [sistem, brskalnik].filter(Boolean)
  return deli.length ? deli.join(' · ') : null
}

/* ---------- shramba na napravi ---------- */

const KLJUC_NAPRAVE = 'turnirko-naprava'
const KLJUC_TEKEM = 'turnirko-naprava-tekme'

export interface ZapisNaprave {
  zeton: string
  miza: number
  imeTurnirja: string
  veljaDo: string
}

/* Tekma na napravi. poslana = zadnja različica, ki jo je strežnik sprejel. konec =
   sodnik je tekmo končal (izid se pošilja, dokler ni poslan). zavrnjeno = strežnik je
   stanje zavrnil (tekma ni več na mizi ...): ostane za prikaz, ne pošilja se več. */
export interface TekmaNaNapravi {
  tekma: TekmaNapraveDto
  potek: PotekDto
  razlicica: number
  poslana: number
  konec: null | { vrsta: 'IGRANO' | 'PREDAJA'; predal: Stran | null; poslan: boolean }
  zavrnjeno: string | null
  shranjenoOb: number
}

export function preberiNapravo(): ZapisNaprave | null {
  try {
    const z = JSON.parse(localStorage.getItem(KLJUC_NAPRAVE) ?? 'null')
    return z && typeof z.zeton === 'string' ? (z as ZapisNaprave) : null
  } catch {
    return null
  }
}

export function zapisiNapravo(z: ZapisNaprave | null) {
  if (z) localStorage.setItem(KLJUC_NAPRAVE, JSON.stringify(z))
  else localStorage.removeItem(KLJUC_NAPRAVE)
}

export function preberiTekme(): TekmaNaNapravi[] {
  try {
    const t = JSON.parse(localStorage.getItem(KLJUC_TEKEM) ?? '[]')
    return Array.isArray(t) ? (t as TekmaNaNapravi[]) : []
  } catch {
    return []
  }
}

/* Zapiše tekme naprave; obdrži samo, kar še ni poslano, in zadnji dve končani
   (za prikaz zadnje tekme). */
export function zapisiTekme(tekme: TekmaNaNapravi[]) {
  const neposlane = tekme.filter((t) => !jePoslana(t))
  const poslane = tekme.filter(jePoslana).sort((a, b) => b.shranjenoOb - a.shranjenoOb).slice(0, 2)
  localStorage.setItem(KLJUC_TEKEM, JSON.stringify([...neposlane, ...poslane]))
}

export function jePoslana(t: TekmaNaNapravi): boolean {
  if (t.zavrnjeno) return true
  if (t.konec) return t.konec.poslan
  return t.poslana >= t.razlicica
}

/* Zamik ure: strežnik vrača čase v svoji uri, naprava jih prevede v svojo. */
export function vUroNaprave(p: PotekDto, zamikStreznika: number): PotekDto {
  return {
    ...p,
    zacetekOb: p.zacetekOb === null ? null : p.zacetekOb - zamikStreznika,
    casovnik: p.casovnik ? { ...p.casovnik, zacetekOb: p.casovnik.zacetekOb - zamikStreznika } : null,
  }
}
