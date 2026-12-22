/* Dejanja v glavi strani turnirja (DESIGN.md 4f).

   Glava ima en sam glavni gumb, ki se menja po fazi turnirja: organizator v
   vsakem trenutku dela eno stvar (dodaja kategorije, vodi mize, zaključuje) in
   ta mora biti prva pod prstom. Vse drugo je v predalu »Uredi turnir«.

   Čista funkcija, da se pravila preizkusijo brez izrisa. */
import type { DogodekDto } from '../api/tipi'

export type FazaTurnirja = 'BREZ' | 'PRAZEN' | 'PRIPRAVA' | 'IGRA' | 'KONEC'

export type DejanjeTurnirja = 'NOV_DOGODEK' | 'MIZE' | 'ZAKLJUCI'

export interface DejanjaGlave {
  faza: FazaTurnirja
  /* Modri gumb; null pomeni, da ga v glavi ni. */
  glavno: DejanjeTurnirja | null
  /* Navadni gumbi za glavnim, v vrstnem redu izpisa. */
  druga: DejanjeTurnirja[]
}

const DEJANJA: Record<FazaTurnirja, Omit<DejanjaGlave, 'faza'>> = {
  BREZ: { glavno: null, druga: [] },
  PRAZEN: { glavno: 'NOV_DOGODEK', druga: [] },
  PRIPRAVA: { glavno: 'NOV_DOGODEK', druga: ['MIZE'] },
  IGRA: { glavno: 'MIZE', druga: ['NOV_DOGODEK'] },
  KONEC: { glavno: 'ZAKLJUCI', druga: ['MIZE', 'NOV_DOGODEK'] },
}

interface Vhod {
  /* Sme urejati in turnir ni ne uvožen ne zaključen. */
  seUreja: boolean
  /* undefined, dokler se dogodki prvič nalagajo ali če nalaganje ni uspelo. */
  dogodki: Pick<DogodekDto, 'dejanskiStatus'>[] | undefined
  vsiDogodkiZakljuceni: boolean
}

/* Prvo pravilo, ki velja, odloči. */
function fazaTurnirja({ seUreja, dogodki, vsiDogodkiZakljuceni }: Vhod): FazaTurnirja {
  if (!seUreja) return 'BREZ'
  /* Brez dogodkov faze ne poznamo: začasen gumb bi po nalaganju zamenjal pomen
     pod miško. */
  if (dogodki === undefined) return 'BREZ'
  if (dogodki.length === 0) return 'PRAZEN'
  if (vsiDogodkiZakljuceni) return 'KONEC'
  /* Dejanski status in ne prikazni: žreb pred datumom turnirja kaže »Priprava«,
     mize pa organizator postavlja že takrat. */
  if (dogodki.some((dogodek) => dogodek.dejanskiStatus === 'V_TEKU')) return 'IGRA'
  return 'PRIPRAVA'
}

export function dejanjaGlaveTurnirja(vhod: Vhod): DejanjaGlave {
  const faza = fazaTurnirja(vhod)
  return { faza, ...DEJANJA[faza] }
}
