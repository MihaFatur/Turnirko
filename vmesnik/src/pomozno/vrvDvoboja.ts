/* Vrv »1 na 1«: potek razlike v zmagah med dvema igralcema.

   Vsaka tekma premakne vrv za korak k zmagovalcu: levo je prvi, desno drugi
   igralec. Najnovejša tekma je zgoraj (tak je tudi vrstni red strežnika),
   razlika pa se mora šteti od najstarejše naprej — zato izračun teče od konca
   seznama proti začetku. */
import type { DvobojTekma } from '../api/tipi'
import { sklonTekem } from './oblikovanje'

/* Koliko tekem pokaže vrv, dokler gledalec ne odpre vseh. */
export const TEKEM_NA_VRVI = 10

export interface MereVrvi {
  /* Največji odmik ene zmage od osi (px). */
  najvecjiKorak: number
  /* Najdlje, do koder sme vrv seči od osi (px); pri veliki razliki se korak
     zmanjša, da ostane na strani. */
  doseg: number
}

export interface Vrv {
  /* Razlika PO vsaki prikazani tekmi, v vrstnem redu tekem (najnovejša prva);
     pozitivna = vodi prvi igralec. */
  razlike: number[]
  /* Izid pred najstarejšo prikazano tekmo; 0 : 0, kadar so prikazane vse. */
  prej: { prvi: number; drugi: number }
  /* Odmik ene zmage od osi. Decimalen: zaokrožen bi pri veliki razliki padel
     na 0 in vrv bi bila ravna črta. */
  korak: number
}

export function izracunajVrv(
  tekme: Pick<DvobojTekma, 'zmagalPrvi'>[],
  prikazanih: number,
  mere: MereVrvi,
): Vrv {
  const starejse = tekme.slice(prikazanih)
  const prvi = starejse.filter((t) => t.zmagalPrvi).length
  const prej = { prvi, drugi: starejse.length - prvi }

  const vidne = tekme.slice(0, prikazanih)
  const razlike = new Array<number>(vidne.length)
  let razlika = prej.prvi - prej.drugi
  let najvecja = Math.abs(razlika)
  for (let i = vidne.length - 1; i >= 0; i--) {
    razlika += vidne[i].zmagalPrvi ? 1 : -1
    razlike[i] = razlika
    najvecja = Math.max(najvecja, Math.abs(razlika))
  }

  return { razlike, prej, korak: korakVrvi(najvecja, mere) }
}

export function korakVrvi(razlika: number, { najvecjiKorak, doseg }: MereVrvi): number {
  return razlika === 0 ? najvecjiKorak : Math.min(najvecjiKorak, doseg / Math.abs(razlika))
}

/* Del tekmovanja ob vrvi. Pri ligaški tekmi strežnik pošlje »4. kolo · Domači –
   Gostje«; ekipi ob vrvi nimata prostora in o dvoboju ne povesta ničesar. */
export function delObVrvi(tekma: Pick<DvobojTekma, 'ligaska' | 'del'>): string {
  return tekma.ligaska ? tekma.del.split(' · ')[0] : tekma.del
}

/* »Vseh 6 tekem«, a »Obe tekmi« in »Vse 3 tekme«. */
export function vseTekme(n: number): string {
  if (n === 1) return '1 tekma'
  if (n === 2) return 'Obe tekmi'
  const zaimek = { 1: 'Vsa', 2: 'Vsi', 3: 'Vse', 4: 'Vse' }[n % 100] ?? 'Vseh'
  return `${zaimek} ${n} ${sklonTekem(n)}`
}

/* Verjetnost v odstotkih za izpis. Strežnik zaokroži na celo število, zato
   bi 0 in 100 trdila gotovost, ki je v športu ni. */
export function izpisVerjetnosti(odstotek: number): string {
  if (odstotek <= 0) return 'manj kot 1\u00a0%'
  if (odstotek >= 100) return 'več kot 99\u00a0%'
  return `${odstotek}\u00a0%`
}

/* Ista verjetnost s predlogom: »z 58 %«, a »s 63 %«. Predlog določa prva
   IZGOVORJENA beseda: pri 58 je to »osem«, pri 60 »šestdeset«. */
export function zVerjetnostjo(odstotek: number): string {
  const izpis = izpisVerjetnosti(odstotek)
  if (odstotek <= 0 || odstotek >= 100) return `z ${izpis}`
  /* Števka, s katero se število začne izgovarjati: enice (tudi pri 11–19),
     pri okroglih deseticah pa desetica; »deset« se začne na zveneči d. */
  const stevka = odstotek % 10 || (odstotek === 10 ? 1 : Math.floor(odstotek / 10))
  return `${stevka >= 3 && stevka <= 7 ? 's' : 'z'} ${izpis}`
}
