/* Datumska računica in besede za termine kol: skupno oknu »Termini kol« in polju
   v obrazcu nove lige, da predogled in razpored računata isti datum.

   Računamo v UTC, ker bi lokalni čas ob prehodu na poletni/zimski čas datum
   premaknil za dan. */
import { sklon } from './oblikovanje'

const DNEVI = ['ned', 'pon', 'tor', 'sre', 'čet', 'pet', 'sob'] as const
const DNEVI_DOLGO = ['nedelja', 'ponedeljek', 'torek', 'sreda', 'četrtek', 'petek', 'sobota'] as const

function danVTednu(datum: string): number | null {
  const [leto, mesec, dan] = datum.split('-').map(Number)
  if (!leto || !mesec || !dan) return null
  return new Date(Date.UTC(leto, mesec - 1, dan)).getUTCDay()
}

/* Datum + n dni, oboje kot "YYYY-MM-DD". */
export function prestej(datum: string, dni: number): string {
  const [leto, mesec, dan] = datum.split('-').map(Number)
  if (!leto || !mesec || !dan) return datum
  const cas = new Date(Date.UTC(leto, mesec - 1, dan))
  cas.setUTCDate(cas.getUTCDate() + dni)
  return cas.toISOString().slice(0, 10)
}

/* Kratica dneva v tednu (»sob«) za datum "YYYY-MM-DD"; prazno, če datuma ni. */
export function danKratica(datum: string): string {
  const dan = danVTednu(datum)
  return dan === null ? '' : DNEVI[dan]
}

/* Polno ime dneva (»sobota«); prazno, če datuma ni. */
export function danDolgo(datum: string): string {
  const dan = danVTednu(datum)
  return dan === null ? '' : DNEVI_DOLGO[dan]
}

/* Polno ime iz kratice — običajni dan kol je zapisan kot kratica. */
export function polnoImeDneva(kratica: string): string {
  const mesto = DNEVI.indexOf(kratica as (typeof DNEVI)[number])
  return mesto < 0 ? '' : DNEVI_DOLGO[mesto]
}

/* Kratek zapis datuma za pregled (»3. 10.«) — brez letnice in brez ničel. */
export function kratkoDatum(datum: string): string {
  const [, mesec, dan] = datum.split('-').map(Number)
  if (!mesec || !dan) return ''
  return `${dan}. ${mesec}.`
}

/* Razlika v dneh med dvema datumoma (b − a). */
export function razlikaDni(a: string, b: string): number {
  const [la, ma, da] = a.split('-').map(Number)
  const [lb, mb, db] = b.split('-').map(Number)
  return Math.round((Date.UTC(lb, mb - 1, db) - Date.UTC(la, ma - 1, da)) / 86400000)
}

/* Minute od polnoči za uro "HH:MM"; null, če ura ni vpisana. */
export function minuteUre(ura: string): number | null {
  const [h, m] = ura.split(':').map(Number)
  return ura === '' || Number.isNaN(h) || Number.isNaN(m) ? null : h * 60 + m
}

/* Ura "HH:MM" iz minut od polnoči. */
export function uraIzMinut(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
}

/* Najpogostejša vrednost (modus); pri izenačenju prva, ki se pojavi. Prazen
   seznam vrne null, kar pomeni »ni podatka, ni primerjave«. */
export function najpogostejsa<T>(vrednosti: T[]): T | null {
  const stevci = new Map<T, number>()
  for (const v of vrednosti) stevci.set(v, (stevci.get(v) ?? 0) + 1)
  let najboljsa: T | null = null
  let najvec = 0
  for (const [v, n] of stevci) {
    if (n > najvec) {
      najboljsa = v
      najvec = n
    }
  }
  return najboljsa
}

/* Sklanjanje gre skozi hišni `sklon` (oblikovanje.ts): 21–24 so rodilnik množine. */
export const kolTekst = (n: number): string => sklon(n, 'kolo', 'koli', 'kola', 'kol')

export const srecanjTekst = (n: number): string => sklon(n, 'srečanje', 'srečanji', 'srečanja', 'srečanj')

/* »1 dan«, »6 dni«; predznak doda klicatelj. */
export function dniTekst(n: number): string {
  const dni = Math.abs(n)
  return `${dni} ${dni === 1 ? 'dan' : 'dni'}`
}

/* Kola v stavku: »6. kolo«, zaporedna »6.–10. kolo«, sicer našteta
   »6., 8. in 9. kolo« — razpon bi pri vrzeli obljubil tudi kolo vmes. */
export function obsegKol(stevilke: number[]): string {
  if (stevilke.length === 0) return ''
  const prvo = stevilke[0]
  const zadnje = stevilke[stevilke.length - 1]
  if (stevilke.length === 1) return `${prvo}. kolo`
  if (zadnje - prvo === stevilke.length - 1) return `${prvo}.–${zadnje}. kolo`
  return `${stevilke.slice(0, -1).map((n) => `${n}.`).join(', ')} in ${zadnje}. kolo`
}

/* Naslov zložene vrstice odigranih kol. Pri nezaporednih številke ne povedo
   ničesar koristnega (»1., 2., 5. in 7.«), zato samo koliko jih je. */
export function odigranaKolaTekst(stevilke: number[]): string {
  const n = stevilke.length
  if (n > 0 && stevilke[n - 1] - stevilke[0] === n - 1) return `${obsegKol(stevilke)} odigrano`
  return `${n} ${sklon(n, 'kolo odigrano', 'koli odigrani', 'kola odigrana', 'kol odigranih')}`
}

/* Stanje noge okna: koliko sprememb še ni na strežniku. */
export function neshranjenoTekst(n: number): string {
  return `${n} ${sklon(n, 'sprememba ni shranjena', 'spremembi nista shranjeni',
    'spremembe niso shranjene', 'sprememb ni shranjenih')}`
}
