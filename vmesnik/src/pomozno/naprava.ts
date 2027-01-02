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
    timeoutNiz1: null,
    timeoutNiz2: null,
    rumeni1: false,
    rumeni2: false,
    rdeci1: 0,
    rdeci2: 0,
    casovnik: null,
    niPrisel: null,
    zacetekOb: null,
    niPriselJavljen: null,
    niPriselOb: null,
    organizatorOb: null,
    organizatorPreklican: null,
  }
}

export const tockeStrani = (n: NizVnos, s: Stran) => (s === 1 ? n.tocke1 : n.tocke2)

/* Končan niz po pravilih: do 11 z razliko vsaj 2, nad 11 razlika natanko 2. */
export function konecNizaVeljaven(n: NizVnos): boolean {
  const vec = Math.max(n.tocke1, n.tocke2)
  const manj = Math.min(n.tocke1, n.tocke2)
  return manj >= 0 && ((vec === 11 && manj <= 9) || (vec > 11 && vec - manj === 2))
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

/* Kdo začne niz i (0 = 1. niz) s servisom: v vsakem naslednjem nizu začne drugi
   (ITTF 2.13.3), zato zadošča prvi serviser tekme. Pri vpisu niza je to samo opomnik
   sodniku; null = sodnik ga ni označil. */
export function servisNiza(p: PotekDto, i: number): Stran | null {
  if (!p.servisPrvi) return null
  return i % 2 === 0 ? p.servisPrvi : druga(p.servisPrvi)
}

/* Sodnik označi (ali popravi), kdo je začel niz i s servisom: zapiše se prvi serviser
   tekme, iz katerega sledijo vsi nizi. */
export function nastaviServisNiza(p: PotekDto, i: number, s: Stran): PotekDto {
  const prvi: Stran = i % 2 === 0 ? s : druga(s)
  return p.servisPrvi === prvi ? p : { ...p, servisPrvi: prvi }
}

/* »na 3 dobljene nize« s pravo dvojino in rodilnikom (imen oseb ne sklanjamo, števnikov pa). */
export function naDobljeneNize(n: number): string {
  if (n === 1) return 'na 1 dobljen niz'
  if (n === 2) return 'na 2 dobljena niza'
  if (n === 3 || n === 4) return `na ${n} dobljene nize`
  return `na ${n} dobljenih nizov`
}

/* Kazen rdečega kartona po ITTF: prvi = 1 točka nasprotniku, drugi = 2, tretji =
   poziv organizatorju (vrhovni sodnik); naslednji je n-ti karton te strani. */
export function kazenRdecega(n: number): number {
  return n === 1 ? 1 : n === 2 ? 2 : 0
}

/* Kartoni igralca: potek tekme ali listek zadnje tekme na zaslonu čakanja. */
export type Kartoni = Pick<PotekDto, 'rumeni1' | 'rumeni2' | 'rdeci1' | 'rdeci2'>
export const rdeci = (p: Kartoni, s: Stran) => (s === 1 ? p.rdeci1 : p.rdeci2)
export const rumeni = (p: Kartoni, s: Stran) => (s === 1 ? p.rumeni1 : p.rumeni2)
export const timeout = (p: PotekDto, s: Stran) => (s === 1 ? p.timeout1 : p.timeout2)
/* Niz, v katerem je bil time-out vzet (null tudi pri zapisih pred listkom, 8. 12. 2026). */
export const timeoutNiz = (p: PotekDto, s: Stran): number | null => (s === 1 ? p.timeoutNiz1 : p.timeoutNiz2) ?? null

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
  const niz = p.nizi.length + 1
  return {
    ...p,
    ...(s === 1 ? { timeout1: true, timeoutNiz1: niz } : { timeout2: true, timeoutNiz2: niz }),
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

/* Karton, dan po pomoti, se pri štetju točk odvzame (lastnik 14. 12. 2026). Rdeči je
   nasprotniku prištel kazen v nizu, ki je takrat tekel; strežnik tega ne hrani, zato si
   naprava zapomni niz vsakega rdečega (strani → zaporedna številka kartona → niz, 0 = 1.
   niz). Brez zapisa (prevzem z druge naprave, karton z Listka) kazen ostane. */
export type RdeciVNizih = Partial<Record<Stran, Record<number, number>>>

export function zapisiRdeci(z: RdeciVNizih | undefined, p: PotekDto, s: Stran): RdeciVNizih {
  return { ...z, [s]: { ...z?.[s], [rdeci(p, s) + 1]: p.nizi.length } }
}

/* Koliko točk odvzem zadnjega rdečega kartona strani odšteje nasprotniku: kazen tega
   kartona, če je bil dan pri štetju točk v nizu, ki še teče (tudi po »Popravi zadnji
   niz«, ki niz vrne v števec), največ toliko, kolikor jih nasprotnik ima. */
export function kazenOdvzema(p: PotekDto, s: Stran, z: RdeciVNizih | undefined): number {
  const n = rdeci(p, s)
  const kazen = kazenRdecega(n)
  if (p.nacin !== 'TOCKE' || !p.tocke || kazen === 0 || z?.[s]?.[n] !== p.nizi.length) return 0
  return Math.min(kazen, tockeStrani(p.tocke, druga(s)))
}

export function odvzemiRdeci(p: PotekDto, s: Stran, odstej: number): PotekDto {
  const n = rdeci(p, s)
  if (n === 0) return p
  let tocke = p.tocke
  if (tocke && odstej > 0) {
    tocke = druga(s) === 1 ? { ...tocke, tocke1: tocke.tocke1 - odstej } : { ...tocke, tocke2: tocke.tocke2 - odstej }
  }
  return { ...p, tocke, ...(s === 1 ? { rdeci1: n - 1 } : { rdeci2: n - 1 }) }
}

/* Zapis po odvzemu zadnjega rdečega: niz tega kartona se pozabi. */
export function pozabiRdeci(z: RdeciVNizih | undefined, p: PotekDto, s: Stran): RdeciVNizih {
  const strani = { ...z?.[s] }
  delete strani[rdeci(p, s)]
  return { ...z, [s]: strani }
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

/* ---------- listek: sodnik natipka točke obeh igralcev (predaja 3a, 8. 12. 2026) ----------
   Zaslon je papirnati sodniški listek: vsak niz je vrstica, sodnik v polji niza natipka
   točke obeh igralcev, kot bi jih napisal na papir. Vpis je lokalno stanje vmesnika
   (VnosListka), v potek gre šele potrjen niz. */

export interface VnosListka {
  /* niz, ki se vpisuje (0 = 1. niz) */
  i: number
  1: string
  2: string
  polje: Stran
  /* polje je pravkar izbrano: prva števka zamenja njegovo vsebino */
  svez: boolean
  /* popravek že vpisanega niza (brez odmora) */
  popravek: boolean
}

export const prazenVnos = (i: number, polje: Stran = 1): VnosListka =>
  ({ i, 1: '', 2: '', polje, svez: true, popravek: false })

/* Konec niza: steče odmor, niz se še ne doda (sodnik ga vpisuje med odmorom). */
export function odpriOdmor(p: PotekDto, zdaj: number): PotekDto {
  return { ...p, zacetekOb: zacetek(p, zdaj), casovnik: { vrsta: 'ODMOR', zacetekOb: zdaj, trajanje: TRAJANJE.ODMOR } }
}

/* Vpiše niz i (doda ali zamenja) in zapre časovnik (odmor se s tem konča). Če popravek
   odloči tekmo prej, nizi za odločilnim odpadejo: strežnik po odločenem nizu nobenega
   ne sprejme (NiziPravila). */
export function vpisiNiz(p: PotekDto, i: number, niz: NizVnos, zaZmago: number): PotekDto {
  return { ...p, nizi: zamenjajNiz(p.nizi, i, niz, zaZmago), casovnik: null }
}

/* Nizi z novim ali popravljenim nizom i, odrezani za odločilnim. */
export function zamenjajNiz(prej: NizVnos[], i: number, niz: NizVnos, zaZmago: number): NizVnos[] {
  const nizi = [...prej]
  nizi[i] = niz
  const d = { 1: 0, 2: 0 }
  let konec = nizi.length
  for (let k = 0; k < nizi.length; k++) {
    d[nizi[k].tocke1 > nizi[k].tocke2 ? 1 : 2]++
    if (d[1] >= zaZmago || d[2] >= zaZmago) {
      konec = k + 1
      break
    }
  }
  return nizi.slice(0, konec)
}

/* Tipka s števko. Prva števka svežega polja zamenja vsebino, vodilna 0 se zamenja, tretja
   števka začne znova. Ko polje ne more več rasti (dve števki ali števka, ki ne začne
   10–29) in je drugo polje prazno, gre vpis na drugo polje. */
export function tipka(v: VnosListka, stevka: string): VnosListka {
  const p = v.polje
  const o = druga(p)
  let zdaj = v.svez ? '' : v[p]
  if (zdaj.length >= 2) zdaj = ''
  const nova = zdaj === '0' ? stevka : zdaj + stevka
  const x: VnosListka = { ...v, [p]: nova, svez: false }
  if ((nova.length === 2 || (stevka !== '1' && stevka !== '2')) && v[o] === '') {
    x.polje = o
    x.svez = true
  }
  return x
}

/* ⌫: zadnja števka; prazno polje B vrne vpis na A. */
export function brisi(v: VnosListka): VnosListka {
  const p = v.polje
  if (v[p] === '') return { ...v, polje: p === 2 ? 1 : p, svez: false }
  return { ...v, [p]: v.svez ? '' : v[p].slice(0, -1), svez: false }
}

/* →: na drugo polje. */
export const naprej = (v: VnosListka): VnosListka => ({ ...v, polje: druga(v.polje), svez: true })

/* Natipkan izid niza; null, dokler eno polje manjka. */
export function nizIzVnosa(v: VnosListka): NizVnos | null {
  if (v[1] === '' || v[2] === '') return null
  return { tocke1: Number(v[1]), tocke2: Number(v[2]) }
}

/* Kartoni na listku se vklapljajo z dotikom, brez kazni v točkah: sodnik jih upošteva v
   izidu, ki ga natipka. */
export function nastaviRumeni(p: PotekDto, s: Stran, dan: boolean): PotekDto {
  return { ...p, ...(s === 1 ? { rumeni1: dan } : { rumeni2: dan }) }
}

export function nastaviRdeci(p: PotekDto, s: Stran, n: number): PotekDto {
  return { ...p, ...(s === 1 ? { rdeci1: n } : { rdeci2: n }) }
}

/* Okence rdečega »+n«: prižgano ga ugasne (ostanejo nižji), sicer prižge do n. Tretjega
   (poziv vrhovnemu sodniku) v okencih ni. */
/* ---------- igralec ni prišel (V84, lastnik 13. 12. 2026) ----------
   Sodnik javi, da igralec ni prišel: organizator ga pokliče znova, sodnik čaka. Ko
   igralec pride, se tekma začne; če ga tudi po klicu ni, sodnik to javi še enkrat in
   odloči organizator (pokliče ga še enkrat ali vpiše tekmo brez boja). Javljanja šteje
   naprava (potek), klice organizatorja strežnik (ponovniKlici): tako si ne prepisujeta. */

/* Kolikokrat je sodnik javil »ni prišel« (0 = igralca ne pogrešajo). */
export function javljenNiPrisel(p: PotekDto): number {
  if (!p.niPrisel) return 0
  return p.niPriselJavljen ?? 1
}

/* Igralca ni niti po ponovnem klicu: sodnik čaka na odločitev organizatorja. Vsak klic
   organizatorja odgovori na eno javljanje po prvem. */
export const cakaOdlocitev = (p: PotekDto, ponovniKlici: number) =>
  javljenNiPrisel(p) >= 2 && ponovniKlici < javljenNiPrisel(p) - 1

export const javiNiPrisel = (p: PotekDto, s: Stran, zdaj: number): PotekDto =>
  ({ ...p, niPrisel: s, niPriselJavljen: 1, niPriselOb: zdaj, casovnik: null })

export const seVednoNiPrisel = (p: PotekDto, zdaj: number): PotekDto =>
  ({ ...p, niPriselJavljen: javljenNiPrisel(p) + 1, niPriselOb: zdaj })

export const igralecPrisel = (p: PotekDto): PotekDto =>
  ({ ...p, niPrisel: null, niPriselJavljen: null, niPriselOb: null })

/* ---------- klic organizatorja (lastnik 22. 12. 2026) ----------
   Sodnik ga pokliče k mizi in čaka. Časovnik (odmor, time-out) in začeti vpis niza
   ostaneta, da se tekma po klicu nadaljuje, kjer je bila. Preklic je svoj podatek, ker
   ga organizator na strani Mize izve (»ni treba priti«), prihoda pa ne: takrat je pri mizi. */

export const pokliciOrganizatorja = (p: PotekDto, zdaj: number): PotekDto =>
  ({ ...p, organizatorOb: zdaj, organizatorPreklican: null })

export const prekliciOrganizatorja = (p: PotekDto): PotekDto =>
  ({ ...p, organizatorOb: null, organizatorPreklican: true })

export const organizatorPrisel = (p: PotekDto): PotekDto =>
  ({ ...p, organizatorOb: null, organizatorPreklican: null })

export const preklopiRdeci = (trenutno: number, n: 1 | 2) => (trenutno >= n ? n - 1 : n)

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
   že vodi ta miza (zamenjana naprava), ima prednost. Tekma igralca, ki še igra na drugi
   mizi, se preskoči (V91): vrstni red tekem ni tako pomemben kot prazna miza. */
export function naslednjaIgra(s: SrecanjeNapraveDto, miza: number): IgraNapraveDto | null {
  const cakajo = s.igre.filter((i) => i.stanje === 'CAKA')
  const teceDrugje = cakajo.filter((i) => i.miza !== null && i.miza !== miza)
  return cakajo.find((i) => i.miza === miza)
    ?? cakajo.find((i) => i.miza === null && !teceDrugje.some((t) => imataSkupnegaIgralca(i, t))) ?? null
}

/* Ali v obeh tekmah srečanja nastopi isti igralec. Dvojice nosijo samo priimka, zato se
   par primerja po priimku; soimenjaka v paru zato počakata, ne igrata dvakrat. */
function imataSkupnegaIgralca(a: IgraNapraveDto, b: IgraNapraveDto): boolean {
  return ([1, 2] as const).some((st) => {
    const x = st === 1 ? a.igralec1 : a.igralec2
    const y = st === 1 ? b.igralec1 : b.igralec2
    if (x.ime && y.ime) return x.ime === y.ime && x.priimek === y.priimek
    const priimka = y.priimek.split(' / ')
    return x.priimek.split(' / ').some((p) => priimka.includes(p))
  })
}

export interface KartonSrecanja { igra: string; priimek: string; barva: 'rumen' | 'rdec'; stevilo: number }

/* Kartoni, dani v srečanju (po ITTF opomin velja za celo ekipno srečanje: naslednji
   prekršek istega igralca je rdeči karton). Igralec je naveden enkrat, z najtežjim
   kartonom in tekmo, v kateri ga je dobil (prenos na listek naslednje tekme ga ne
   podvoji). */
export function kartoniSrecanja(s: SrecanjeNapraveDto, lokalni: Map<number, PotekDto>): KartonSrecanja[] {
  const teza = (k: KartonSrecanja) => (k.barva === 'rumen' ? 0 : k.stevilo)
  const kartoni = new Map<string, KartonSrecanja>()
  for (const igra of s.igre) {
    const p = lokalni.get(igra.id) ?? igra.potek
    if (!p) continue
    for (const st of STRANI) {
      const i = st === 1 ? igra.igralec1 : igra.igralec2
      const r = rdeci(p, st)
      const k: KartonSrecanja | null = r > 0 ? { igra: igra.oznaka, priimek: i.priimek, barva: 'rdec', stevilo: r }
        : rumeni(p, st) ? { igra: igra.oznaka, priimek: i.priimek, barva: 'rumen', stevilo: 1 }
        : null
      const prej = k && kartoni.get(k.priimek)
      if (k && (!prej || teza(k) > teza(prej))) kartoni.set(k.priimek, k)
    }
  }
  return [...kartoni.values()]
}

/* Listek nove tekme srečanja začne s kartoni, ki so jih njeni igralci dobili v prejšnjih
   tekmah (rdeči pomeni tudi opomin). Par dvojic se ujema po kateremkoli priimku. */
export function prenesiKartone(p: PotekDto, t: TekmaNapraveDto, kartoni: KartonSrecanja[]): PotekDto {
  let x = p
  for (const s of STRANI) {
    const imena = (s === 1 ? t.igralec1 : t.igralec2).priimek.split(' / ')
    for (const k of kartoni) {
      if (!k.priimek.split(' / ').some((pr) => imena.includes(pr))) continue
      x = nastaviRumeni(x, s, true)
      if (k.barva === 'rdec') x = nastaviRdeci(x, s, Math.max(rdeci(x, s), Math.min(2, k.stevilo)))
    }
  }
  return x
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
  /* niz vsakega rdečega kartona pri štetju točk (odvzem kartona s kaznijo vred) */
  rdeciVNizih?: RdeciVNizih
  /* organizator je klic preklical in tekmo poklical znova: sodnik izbere, ali nadaljuje
     od zapisanega ali začne znova; do izbire se nič ne pošlje */
  nadaljevanje?: boolean
}

/* Način vpisa, ki ga je sodnik izbral zadnji (lastnik 14. 12. 2026): sodnik, ki šteje
   točke, ne preklaplja pri vsaki tekmi. Privzeto vpis niza. Ko sodi poraženec, vsaka
   tekma začne z vpisom niza (sodnik je vsakič drug) in njegova izbira se ne zapomni. */
const KLJUC_NACINA = 'turnirko-naprava-nacin'

export function zapomnjenNacin(): PotekDto['nacin'] {
  try {
    return localStorage.getItem(KLJUC_NACINA) === 'TOCKE' ? 'TOCKE' : 'NIZ'
  } catch {
    return 'NIZ'
  }
}

export function zapomniNacin(nacin: PotekDto['nacin']) {
  try {
    localStorage.setItem(KLJUC_NACINA, nacin)
  } catch {
    // brez shrambe tekma začne z vpisom niza
  }
}

export const zacetniNacin = (porazenecSodi: boolean): PotekDto['nacin'] =>
  (porazenecSodi ? 'NIZ' : zapomnjenNacin())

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
  // tudi prazno sporočilo ('') je zavrnitev: tekma se ne pošilja več
  if (t.zavrnjeno !== null) return true
  if (t.konec) return t.konec.poslan
  return t.poslana >= t.razlicica
}

/* Nova tekma na napravi iz stanja strežnika (prevzem potek druge naprave iste mize).
   Tekma, ki je sodnik še ni začel, dobi način, s katerim tablica začne (zacetniNacin). */
export function novaLokalna(t: TekmaNapraveDto, zamik: number, nacin: PotekDto['nacin']): TekmaNaNapravi {
  const nova: TekmaNaNapravi = {
    tekma: t,
    potek: t.potek ? vUroNaprave(t.potek, zamik) : prazenPotek(nacin),
    razlicica: t.razlicica,
    poslana: t.razlicica,
    konec: null,
    zavrnjeno: null,
    shranjenoOb: Date.now(),
  }
  return t.potek && t.prejsnjiKlic ? izPrejsnjegaKlica(nova, nacin) : nova
}

/* Ali je v poteku kaj, kar bi sodnik izgubil z novim začetkom. */
const imaIgro = (p: PotekDto) => p.nizi.length > 0 || (p.tocke !== null && p.tocke.tocke1 + p.tocke.tocke2 > 0)
  || STRANI.some((s) => rumeni(p, s) || rdeci(p, s) > 0 || timeout(p, s))

/* Potek klica, ki ga je organizator preklical. Časovnik, »ni prišel« in klic organizatorja
   veljajo samo za tisti klic. Brez odigranega ni kaj izbirati, tekma se začne na novo. */
function izPrejsnjegaKlica(x: TekmaNaNapravi, nacin: PotekDto['nacin']): TekmaNaNapravi {
  if (!imaIgro(x.potek)) return { ...x, potek: prazenPotek(nacin), poslana: x.razlicica }
  const potek = { ...igralecPrisel(organizatorPrisel(x.potek)), casovnik: null }
  return { ...x, potek, poslana: x.razlicica, nadaljevanje: true }
}

/* Sodnikova izbira po ponovnem klicu: višja različica povozi stari zapis na strežniku. */
export function izberiNadaljevanje(x: TekmaNaNapravi, nadaljuj: boolean, nacin: PotekDto['nacin'],
                                   zdaj: number): TekmaNaNapravi {
  const { nadaljevanje: _izbrano, rdeciVNizih, ...ostalo } = x
  return {
    ...ostalo,
    ...(nadaljuj && rdeciVNizih ? { rdeciVNizih } : {}),
    potek: nadaljuj ? x.potek : prazenPotek(nacin),
    razlicica: x.razlicica + 1,
    shranjenoOb: zdaj,
  }
}

const istaIgralca = (a: TekmaNapraveDto, b: TekmaNapraveDto) =>
  STRANI.every((s) => priimek(a, s) === priimek(b, s) && imeStrani(a, s).ime === imeStrani(b, s).ime)

/* Kaj naprava naredi s tekmo, ki jo strežnik pokaže na mizi. Zapis na napravi velja naprej,
   razen ko
   - ga ni, je bil zavrnjen ali je tekma na njem že oddana (organizator je izid izbrisal in
     tekmo poklical znova; sicer bi zaslon obstal na »Pošiljam izid …«),
   - sta v tekmi druga igralca (popravek prejšnje tekme),
   - je tekma poklicana znova: potek prejšnjega klica čaka na sodnikovo izbiro.
   Druga naprava (zamenjava ob izpadu) z višjo različico ima prednost pred zapisom. */
export function prevzemiTekmo(lokalna: TekmaNaNapravi | undefined, t: TekmaNapraveDto, zamik: number,
                              nacin: PotekDto['nacin']): TekmaNaNapravi {
  if (!lokalna || lokalna.konec?.poslan || !istaIgralca(lokalna.tekma, t)) return novaLokalna(t, zamik, nacin)
  if (lokalna.zavrnjeno !== null) {
    // klic preklican še pred sodnikovo izbiro: na napravi je lahko več kot na strežniku
    return lokalna.nadaljevanje && lokalna.razlicica > t.razlicica && (!t.potek || t.prejsnjiKlic)
      ? izPrejsnjegaKlica({ ...lokalna, tekma: t, zavrnjeno: null }, nacin)
      : novaLokalna(t, zamik, nacin)
  }
  // izid prejšnjega klica, ki še čaka na povezavo, je izid te tekme in gre naprej
  if (lokalna.tekma.poklicanaOb !== t.poklicanaOb && !lokalna.konec && (!t.potek || t.prejsnjiKlic)) {
    // na napravi je lahko več kot na strežniku (tekma brez povezave)
    return lokalna.razlicica > t.razlicica
      ? izPrejsnjegaKlica({ ...lokalna, tekma: t }, nacin)
      : novaLokalna(t, zamik, nacin)
  }
  if (t.razlicica > lokalna.razlicica && t.potek) {
    return { ...lokalna, tekma: t, potek: vUroNaprave(t.potek, zamik), razlicica: t.razlicica, poslana: t.razlicica }
  }
  return { ...lokalna, tekma: t }
}

/* Zamik ure: strežnik vrača čase v svoji uri, naprava jih prevede v svojo. */
export function vUroNaprave(p: PotekDto, zamikStreznika: number): PotekDto {
  return {
    ...p,
    zacetekOb: p.zacetekOb === null ? null : p.zacetekOb - zamikStreznika,
    casovnik: p.casovnik ? { ...p.casovnik, zacetekOb: p.casovnik.zacetekOb - zamikStreznika } : null,
    niPriselOb: p.niPriselOb == null ? null : p.niPriselOb - zamikStreznika,
    organizatorOb: p.organizatorOb == null ? null : p.organizatorOb - zamikStreznika,
  }
}
