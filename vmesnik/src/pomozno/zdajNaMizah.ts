/* Pravila bloka »Zdaj na mizah« (predaja design_handoff_zdaj_na_mizah, DESIGN.md 5n):
   kaj kaže miza, povzetek ob naslovu in iskanje igralca. Vse je izpeljano iz odgovorov
   /v-zivo in /dvorana; komponente (ZdajNaMizah, Dvorana, VelikaMiza) samo izrišejo. */
import type { DvoranaDto, IgraVZivoDto, TekmaVZivoDto } from '../api/tipi'
import { ustrezaBesedam } from './iskanje'
import { dobljeni } from './naprava'
import { sklon, sklonTekem } from './oblikovanje'

/* Tekma na papirnatem listku nikoli ne dobi `igraSe`. Brez meje bi bila vso tekmo zelena in
   bi igralca klicala na mizo, na kateri že igra. */
export const MEJA_POKLICANE_MIN = 5

export type VrstaTekme = 'POKLICANA' | 'BREZ_IZIDA' | 'EKIPNO' | 'TOCKE' | 'NIZI'

/* Prvo pravilo, ki velja, odloči. */
export function vrstaTekme(t: TekmaVZivoDto): VrstaTekme {
  if (!t.igraSe) {
    return t.minutOdKlica !== null && t.minutOdKlica < MEJA_POKLICANE_MIN ? 'POKLICANA' : 'BREZ_IZIDA'
  }
  if (t.dobljene1 !== null) return 'EKIPNO'
  return t.tocke !== null ? 'TOCKE' : 'NIZI'
}

/* »12 tekem v igri, 2 poklicani«; del, ki je 0, odpade. Tekma brez izida se igra. */
export function povzetekMiz(tekme: TekmaVZivoDto[]): string {
  const poklicanih = tekme.filter((t) => vrstaTekme(t) === 'POKLICANA').length
  const vIgri = tekme.length - poklicanih
  return [
    vIgri > 0 && `${vIgri} ${sklonTekem(vIgri)} v igri`,
    poklicanih > 0 && `${poklicanih} ${sklon(poklicanih, 'poklicana', 'poklicani', 'poklicane', 'poklicanih')}`,
  ]
    .filter(Boolean)
    .join(', ')
}

/* ---------- mize ---------- */

/* Ekipno srečanje zasede dve mizi. */
export function mizeTekme(t: TekmaVZivoDto): number[] {
  return [t.miza, t.miza2].filter((m): m is number => m !== null)
}

const prvaMiza = (t: TekmaVZivoDto) => Math.min(...mizeTekme(t))

export function poMizah(tekme: TekmaVZivoDto[]): TekmaVZivoDto[] {
  return [...tekme].sort((a, b) => prvaMiza(a) - prvaMiza(b))
}

/* Vse mize dvorane po številkah. Dokler dvorana ni znana (ali turnir nima vpisanega števila
   miz), samo mize s tekmami; miza s tekmo zunaj vpisanega števila ne sme izginiti. */
export function stevilkeMiz(dvorana: DvoranaDto | null, tekme: TekmaVZivoDto[]): number[] {
  const stevilke = new Set(tekme.flatMap(mizeTekme))
  for (let st = 1; st <= (dvorana?.steviloMiz ?? 0); st++) stevilke.add(st)
  return [...stevilke].sort((a, b) => a - b)
}

export type VrstaPrazneMize = 'izklopljena' | 'drugje' | 'prosta'

export function vrstaPrazneMize(dvorana: DvoranaDto | null, miza: number): VrstaPrazneMize {
  if (dvorana?.izklopljeneMize.includes(miza)) return 'izklopljena'
  if (dvorana?.zasedeneDrugje.includes(miza)) return 'drugje'
  return 'prosta'
}

/* Ekipno srečanje: tekma, ki se igra na tej mizi (null = na njej se ta hip nobena). */
export function igraNaMizi(t: TekmaVZivoDto, miza: number): IgraVZivoDto | null {
  return t.igre?.find((i) => i.miza === miza) ?? null
}

/* Naslednja (+1) ali prejšnja (−1) tekma po številki mize, v krogu. */
export function sosednjaTekma(tekme: TekmaVZivoDto[], idTekme: number, za: 1 | -1): TekmaVZivoDto {
  const vse = poMizah(tekme)
  const i = vse.findIndex((t) => t.idTekme === idTekme)
  return vse[(i + za + vse.length) % vse.length]
}

/* ---------- napisi ---------- */

/* Dobljene tekme srečanja oziroma dobljeni nizi. */
export function dobljeno(t: TekmaVZivoDto): [number, number] {
  if (t.dobljene1 !== null && t.dobljene2 !== null) return [t.dobljene1, t.dobljene2]
  const d = dobljeni(t.nizi)
  return [d[1], d[2]]
}

export function napisMize(t: TekmaVZivoDto): string {
  const mize = mizeTekme(t)
  return mize.length === 2 ? `Mizi ${mize[0]} in ${mize[1]}` : `Miza ${mize[0]}`
}

/* Ob številki mize. */
export function opombaMize(t: TekmaVZivoDto): string {
  const vrsta = vrstaTekme(t)
  if (vrsta === 'POKLICANA') return 'na mizo!'
  if (vrsta === 'BREZ_IZIDA') return 'brez izida'
  const [a, b] = dobljeno(t)
  return `${vrsta === 'EKIPNO' ? 'ekipno' : 'nizi'} ${a} : ${b}`
}

/* Celo stanje mize za bralnik zaslona. */
export function opisMize(t: TekmaVZivoDto): string {
  const vrsta = vrstaTekme(t)
  const [a, b] = dobljeno(t)
  const izid =
    vrsta === 'POKLICANA' ? 'poklicana'
    : vrsta === 'BREZ_IZIDA' ? 'brez izida v živo'
    : vrsta === 'EKIPNO' ? `dobljene tekme ${a} proti ${b}`
    : `nizi ${a} proti ${b}`
      + (t.tocke ? `, točke ${t.tocke.tocke1} proti ${t.tocke.tocke2}` : '')
  return `${napisMize(t)}, ${t.ime1 ?? '?'} proti ${t.ime2 ?? '?'}, ${izid}`
}

/* »Poklicana pred 3 min«; null, če klica ni. */
export function casKlica(t: TekmaVZivoDto): { oznaka: string; vrednost: string } | null {
  if (t.minutOdKlica === null) return null
  return t.minutOdKlica === 0
    ? { oznaka: 'Poklicana', vrednost: 'pravkar' }
    : { oznaka: 'Poklicana pred', vrednost: `${t.minutOdKlica} min` }
}

/* ---------- imena ---------- */

/* Priimka dvojice ločeno; pri posamezniku in ekipi en sam del. Strežnik piše »Kokalj/Logar«
   (prijava) in »Kokalj / Logar« (tekma srečanja). */
export function deliPriimka(priimek: string | null): string[] {
  return (priimek ?? '?').split(/\s*\/\s*/)
}

export interface ImeNaVelikiMizi {
  /* osebno ime nad priimkom; samo pri posameznikih */
  ime: string | null
  priimek: string
  /* dvojica ali dolgo ime: manjša pisava, sicer se v polovici mize lomi */
  dolg: boolean
}

const NAJDALJSI_VELIK_PRIIMEK = 11

export function imeNaVelikiMizi(t: TekmaVZivoDto, stran: 1 | 2): ImeNaVelikiMizi {
  const polno = (stran === 1 ? t.ime1 : t.ime2) ?? '?'
  const deli = deliPriimka((stran === 1 ? t.priimek1 : t.priimek2) ?? polno)
  const priimek = deli.join(' / ')
  const posameznik = t.dobljene1 === null && deli.length === 1
  return {
    ime: posameznik && polno.endsWith(` ${priimek}`) ? polno.slice(0, -priimek.length - 1) : null,
    priimek,
    dolg: deli.length > 1 || priimek.length > NAJDALJSI_VELIK_PRIIMEK,
  }
}

/* ---------- iskanje igralca ---------- */

/* Ali tekma ustreza iskanim besedam; pri srečanju štejejo tudi igralci na mizah. */
export function tekmaUstreza(t: TekmaVZivoDto, besede: string[]): boolean {
  const imena = [t.ime1, t.ime2, ...(t.igre ?? []).flatMap((i) => [i.ime1, i.ime2])]
  return ustrezaBesedam(imena.filter(Boolean).join(' '), besede)
}

const NAJVEC_IZPISANIH_ZADETKOV = 3

/* Odgovor ob iskalnem polju: do trije zadetki z mizo, sicer število; brez iskanja prazno. */
export function odgovorIskanja(tekme: TekmaVZivoDto[], besede: string[]): string {
  if (besede.length === 0) return ''
  const zadetki = poMizah(tekme).filter((t) => tekmaUstreza(t, besede))
  if (zadetki.length === 0) return 'Tega igralca zdaj ni na nobeni mizi.'
  if (zadetki.length > NAJVEC_IZPISANIH_ZADETKOV) {
    return `${zadetki.length} ${sklon(zadetki.length, 'zadetek', 'zadetka', 'zadetki', 'zadetkov')}`
  }
  return zadetki
    .map((t) => `${t.ime1 ?? '?'} – ${t.ime2 ?? '?'}: ${napisMize(t).toLocaleLowerCase('sl')}`)
    .join(', ')
}
