/* Ligaški zapisnik na tablici (V91, način ZAPISNIK): pravila vpisa in shramba na tablici.
   Ekipi sami vpisujeta nize vseh tekem srečanja na eno tablico med mizama.

   Kot pri poteku tekme (pomozno/naprava.ts) tablica drži CELOTNO stanje, vsako spremembo
   najprej zapiše v localStorage in nato pošlje z naraščajočo različico. Skupaj s stanjem
   hrani zadnji zapisnik s strežnika (imena, kadra), zato ga brez povezave pokaže tudi po
   ponovnem odprtju strani. Isto štetje tekem ima strežnik (OsnutekZapisnika).

   Stran 1 je domača ekipa. */
import type {
  ClanNapraveDto, NizVnos, OdlocitevTekme, StanjeOsnutka, StranEkipe, TekmaOsnutka, TekmaZapisnikaDto, ZapisnikTabliceDto,
} from '../api/tipi'
import { dobljeni, zamenjajNiz, type Stran } from './naprava'

export const PRAZNO_STANJE: StanjeOsnutka = { tekme: [], potrditev1: false, potrditev2: false }

export const stranEkipe = (s: Stran): StranEkipe => (s === 1 ? 'DOMACI' : 'GOST')

/* ---------- branje ---------- */

export const vpisTekme = (st: StanjeOsnutka, id: number): TekmaOsnutka | null =>
  st.tekme.find((t) => t.id === id) ?? null

export const odlocitevTekme = (z: ZapisnikTabliceDto, id: number): OdlocitevTekme | null =>
  z.odlocitve.find((o) => o.idTekme === id) ?? null

/* Tekma, ki je na tablici ni mogoče spreminjati: izid je že uraden ali je o njej odločil
   organizator (predaja, brez boja). */
export const jeZaklenjena = (z: ZapisnikTabliceDto, t: TekmaZapisnikaDto) =>
  t.uradna || odlocitevTekme(z, t.id) !== null

/* Odigrani nizi s točkami; prazno, ko jih ekipi nista zapisali. */
export function niziTekme(z: ZapisnikTabliceDto, st: StanjeOsnutka, t: TekmaZapisnikaDto): NizVnos[] {
  if (t.uradna) return t.nizi
  return odlocitevTekme(z, t.id) ? [] : vpisTekme(st, t.id)?.nizi ?? []
}

/* Izid v nizih. */
export function izidTekme(z: ZapisnikTabliceDto, st: StanjeOsnutka, t: TekmaZapisnikaDto): { 1: number; 2: number } {
  if (t.uradna) return { 1: t.nizi1, 2: t.nizi2 }
  const o = odlocitevTekme(z, t.id)
  if (o) return o.zmagovalec === 'DOMACI' ? { 1: z.nizovZaZmago, 2: 0 } : { 1: 0, 2: z.nizovZaZmago }
  const v = vpisTekme(st, t.id)
  if (v?.nizi?.length) return dobljeni(v.nizi)
  return { 1: v?.nizi1 ?? 0, 2: v?.nizi2 ?? 0 }
}

/* Vpisan je samo izid v nizih, brez točk. */
export const jeSamoIzid = (st: StanjeOsnutka, id: number) => {
  const v = vpisTekme(st, id)
  return v !== null && !v.nizi?.length && v.nizi1 !== null && v.nizi2 !== null
}

export function zmagovalecIgre(z: ZapisnikTabliceDto, st: StanjeOsnutka, t: TekmaZapisnikaDto): Stran | null {
  const d = izidTekme(z, st, t)
  return d[1] >= z.nizovZaZmago ? 1 : d[2] >= z.nizovZaZmago ? 2 : null
}

/* Tekme, ki v srečanju štejejo. Brez praga vse odločene; s pragom zmag po času konca do
   odločitve: na dveh mizah se sedma tekma lahko konča pred šesto in srečanje odloči. */
export function steteTekme(z: ZapisnikTabliceDto, st: StanjeOsnutka): Set<number> {
  const uradne = z.tekme.filter((t) => t.uradna)
  const odlocene = z.tekme.filter((t) => !t.uradna && zmagovalecIgre(z, st, t) !== null)
  const stete = new Set(uradne.map((t) => t.id))
  if (z.prag === null) {
    for (const t of odlocene) stete.add(t.id)
    return stete
  }
  const ob = (t: TekmaZapisnikaDto) =>
    odlocitevTekme(z, t.id)?.ob ?? vpisTekme(st, t.id)?.koncanaOb ?? Number.MAX_SAFE_INTEGER
  const d = { 1: 0, 2: 0 }
  for (const t of uradne) {
    const zm = zmagovalecIgre(z, st, t)
    if (zm) d[zm]++
  }
  for (const t of [...odlocene].sort((a, b) => ob(a) - ob(b) || a.zaporedje - b.zaporedje)) {
    if (Math.max(d[1], d[2]) >= z.prag) break
    stete.add(t.id)
    d[zmagovalecIgre(z, st, t)!]++
  }
  return stete
}

/* Dobljene tekme obeh ekip; z `doTekme` samo do vključno te tekme po vrsti (stolpec Stanje). */
export function dobljeneTekme(z: ZapisnikTabliceDto, st: StanjeOsnutka, doTekme = Infinity): { 1: number; 2: number } {
  const stete = steteTekme(z, st)
  const d = { 1: 0, 2: 0 }
  for (const t of z.tekme) {
    if (!stete.has(t.id) || t.zaporedje > doTekme) continue
    const zm = zmagovalecIgre(z, st, t)
    if (zm) d[zm]++
  }
  return d
}

/* Srečanje s pragom je odločeno: preostale tekme se ne igrajo. */
export function jeOdloceno(z: ZapisnikTabliceDto, st: StanjeOsnutka): boolean {
  if (z.prag === null) return false
  const d = dobljeneTekme(z, st)
  return Math.max(d[1], d[2]) >= z.prag
}

/* Koliko tekem do popolnega zapisnika; 0 = pripravljen za potrditev. */
export function manjkaTekem(z: ZapisnikTabliceDto, st: StanjeOsnutka): number {
  return jeOdloceno(z, st) ? 0 : z.tekme.filter((t) => zmagovalecIgre(z, st, t) === null).length
}

/* ---------- igralci ---------- */

export const kaderStrani = (z: ZapisnikTabliceDto, s: Stran): ClanNapraveDto[] => (s === 1 ? z.kader1 : z.kader2)

const NEZNAN = (id: number): ClanNapraveDto => ({ id, ime: '', priimek: '?' })

/* Kdo igra tekmo: postava ali menjava, vpisana na tablici. */
export function igralciTekme(z: ZapisnikTabliceDto, st: StanjeOsnutka, t: TekmaZapisnikaDto, s: Stran): ClanNapraveDto[] {
  const v = t.uradna ? null : vpisTekme(st, t.id)
  const idji = (s === 1 ? v?.igralca1 : v?.igralca2) ?? (s === 1 ? t.igralca1 : t.igralca2)
  return idji.map((id) => kaderStrani(z, s).find((c) => c.id === id) ?? NEZNAN(id))
}

export const priimki = (igralci: ClanNapraveDto[]) => igralci.map((i) => i.priimek).join(' / ')

/* Postava ekipe iz razkritih tekem: mesto (A, B, X …) in kdo je na njem, nato par. */
export function razkritaPostava(z: ZapisnikTabliceDto, s: Stran): { mesto: string | null; igralci: ClanNapraveDto[] }[] {
  const mesta = s === 1 ? z.mesta1 : z.mesta2
  const posamicno = mesta.flatMap((mesto) => {
    const t = z.tekme.find((x) => !x.dvojice && x.oznaka.split('-')[s - 1] === mesto)
    return t ? [{ mesto, igralci: igralciTekme(z, PRAZNO_STANJE, t, s) }] : []
  })
  const par = z.tekme.find((x) => x.dvojice)
  return par ? [...posamicno, { mesto: null, igralci: igralciTekme(z, PRAZNO_STANJE, par, s) }] : posamicno
}

/* ---------- spremembe (vsaka vrne novo stanje in izbriše potrditvi) ---------- */

const PRAZNA_TEKMA = (id: number): TekmaOsnutka =>
  ({ id, nizi: null, nizi1: null, nizi2: null, koncanaOb: null, igralca1: null, igralca2: null })

function spremeniTekmo(st: StanjeOsnutka, id: number, f: (t: TekmaOsnutka) => TekmaOsnutka): StanjeOsnutka {
  const nova = f(vpisTekme(st, id) ?? PRAZNA_TEKMA(id))
  return {
    tekme: [...st.tekme.filter((t) => t.id !== id), nova].sort((a, b) => a.id - b.id),
    potrditev1: false,
    potrditev2: false,
  }
}

/* Čas konca nastane z odločilnim nizom in ostane ob popravku točk (vrstni red koncev
   določa, katera tekma je srečanje s pragom odločila). */
const casKonca = (t: TekmaOsnutka, odlocena: boolean, zdaj: number) => (odlocena ? t.koncanaOb ?? zdaj : null)

export function vpisiNizTekme(st: StanjeOsnutka, id: number, i: number, niz: NizVnos, zaZmago: number, zdaj: number): StanjeOsnutka {
  return spremeniTekmo(st, id, (t) => {
    const nizi = zamenjajNiz(t.nizi ?? [], i, niz, zaZmago)
    const d = dobljeni(nizi)
    return { ...t, nizi, nizi1: null, nizi2: null, koncanaOb: casKonca(t, Math.max(d[1], d[2]) >= zaZmago, zdaj) }
  })
}

export function vpisiSamoIzid(st: StanjeOsnutka, id: number, nizi1: number, nizi2: number, zdaj: number): StanjeOsnutka {
  return spremeniTekmo(st, id, (t) => ({ ...t, nizi: null, nizi1, nizi2, koncanaOb: casKonca(t, true, zdaj) }))
}

/* Zadnji niz (ali izid brez točk) je vpisan pri napačni tekmi. */
export function izbrisiZadnjiNiz(st: StanjeOsnutka, id: number): StanjeOsnutka {
  return spremeniTekmo(st, id, (t) =>
    ({ ...t, nizi: t.nizi?.length ? t.nizi.slice(0, -1) : null, nizi1: null, nizi2: null, koncanaOb: null }))
}

/* Menjava: novi igralec namesto igralca na mestu `ven` (0 ali 1). V dvojicah gre ven
   kateri koli iz para. Vrnitev prvotnih igralcev je spet »kot v postavi«. */
export function zamenjajIgralca(z: ZapisnikTabliceDto, st: StanjeOsnutka, t: TekmaZapisnikaDto, s: Stran, ven: number,
                                novi: number): StanjeOsnutka {
  const zdaj = igralciTekme(z, st, t, s).map((i) => i.id)
  const idji = zdaj.map((id, k) => (k === ven ? novi : id))
  const izPostave = s === 1 ? t.igralca1 : t.igralca2
  const enako = idji.length === izPostave.length && idji.every((id) => izPostave.includes(id))
  const vrednost = enako ? null : idji
  return spremeniTekmo(st, t.id, (x) => (s === 1 ? { ...x, igralca1: vrednost } : { ...x, igralca2: vrednost }))
}

/* ---------- zapis na tablici in uskladitev s strežnikom ---------- */

export interface ZapisSrecanja {
  idSrecanja: number
  /* zadnji zapisnik s strežnika: z njim ga tablica pokaže tudi brez povezave */
  zapisnik: ZapisnikTabliceDto
  mizi: string
  stanje: StanjeOsnutka
  razlicica: number
  /* različica, ki jo strežnik že ima */
  poslana: number
  razlicicaOdlocitev: number
  /* ekipi sta videli razkriti postavi in začeli */
  zacel: boolean
  /* strežnik zapisa ni sprejel (npr. zapisnik je prevzel organizator) */
  zavrnjeno: string | null
}

const KLJUC = 'turnirko-naprava-zapisniki'
/* Zapisnikov na tablici: trenutni in morebitni zavrnjeni prejšnji. */
const NAJVEC_ZAPISOV = 3

export function preberiZapise(): ZapisSrecanja[] {
  try {
    const z = JSON.parse(localStorage.getItem(KLJUC) ?? '[]')
    return Array.isArray(z) ? (z as ZapisSrecanja[]) : []
  } catch {
    return []
  }
}

export function zapisiZapise(zapisi: ZapisSrecanja[]) {
  localStorage.setItem(KLJUC, JSON.stringify(zapisi.slice(0, NAJVEC_ZAPISOV)))
}

export const jePoslanZapis = (z: ZapisSrecanja) => z.poslana >= z.razlicica

/* Časi koncev iz ure strežnika v uro tablice. */
function vUroTablice(st: StanjeOsnutka | null, zamik: number): StanjeOsnutka {
  if (!st) return PRAZNO_STANJE
  return { ...st, tekme: st.tekme.map((t) => ({ ...t, koncanaOb: t.koncanaOb === null ? null : t.koncanaOb - zamik })) }
}

/* Zapis tablice, usklajen z odgovorom strežnika. Čista funkcija: kliče se ob izrisu in
   pred vsako spremembo.
   - zapisnik še ni odprt (ali ga je organizator razveljavil): začne se na novo;
   - strežnik ima novejšo različico (zamenjana tablica): velja strežnikova;
   - organizator je odločil o tekmi: dani potrditvi ne veljata več. */
export function uskladiZapis(prej: ZapisSrecanja | null, z: ZapisnikTabliceDto, mizi: string, zamik: number): ZapisSrecanja {
  const nov: ZapisSrecanja = {
    idSrecanja: z.idSrecanja, zapisnik: z, mizi, stanje: PRAZNO_STANJE, razlicica: 0, poslana: 0,
    razlicicaOdlocitev: z.razlicicaOdlocitev, zacel: false, zavrnjeno: null,
  }
  let x = prej && z.zacet ? { ...prej, zapisnik: z, mizi } : nov
  if (z.razlicica > x.razlicica) {
    x = { ...x, stanje: vUroTablice(z.stanje, zamik), razlicica: z.razlicica, poslana: z.razlicica, zacel: true }
  }
  if (z.razlicicaOdlocitev > x.razlicicaOdlocitev) {
    x = { ...x, razlicicaOdlocitev: z.razlicicaOdlocitev }
    if (x.stanje.potrditev1 || x.stanje.potrditev2) x = brezPotrditev(x)
  }
  return x
}

export const brezPotrditev = (x: ZapisSrecanja): ZapisSrecanja =>
  ({ ...x, razlicica: x.razlicica + 1, stanje: { ...x.stanje, potrditev1: false, potrditev2: false } })
