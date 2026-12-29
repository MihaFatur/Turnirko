/* Zakaj turnirja še ni mogoče zaključiti: katere kategorije ga držijo odprtega in kaj
   organizator naredi z njimi. Prazen seznam pomeni, da je zaključek mogoč.

   Brez žreba in neodigrano sta ločena, ker potrebujeta različno dejanje. Odvečna
   kategorija se brez tekem ne zaključi nikoli in jo je treba izbrisati, česar samo
   pravilo »vse morajo biti zaključene« ne pove.

   Ista navodila da strežnik ob zavrnitvi (TurnirjiStoritev.zaporaZakljucka). */
import type { DogodekDto } from '../api/tipi'

type Kategorija = Pick<DogodekDto, 'ime' | 'dejanskiStatus' | 'sistemTekmovanja'>

const PRAVILO = 'Mogoče šele, ko so zaključene vse kategorije.'

/* `dogodki` so undefined, dokler se nalagajo ali če nalaganje ni uspelo. */
export function zaporaZakljucka(dogodki: Kategorija[] | undefined): string[] {
  if (dogodki === undefined) return [PRAVILO]
  if (dogodki.length === 0) return ['Turnir nima nobene kategorije.']

  /* Dejanski status in ne prikazni: žreb pred datumom turnirja kaže »V pripravi«,
     izbrisati pa take kategorije ni več mogoče. */
  const brezZreba = dogodki.filter((dogodek) => dogodek.dejanskiStatus === 'PRIPRAVA')
  const neodigrani = dogodki.filter((dogodek) => dogodek.dejanskiStatus === 'V_TEKU')
  const vrstice: string[] = []
  if (brezZreba.length > 0) {
    vrstice.push(
      `Brez žreba: ${imena(brezZreba)}. `
        + (brezZreba.length === 1
          ? 'Če je kategorija odveč, jo odpri in pod »Uredi dogodek« izbriši, sicer izvedi žreb in jo odigraj.'
          : 'Odvečne odpri in pod »Uredi dogodek« izbriši, za druge izvedi žreb in jih odigraj.'),
    )
  }
  if (neodigrani.length > 0) {
    /* Po odigranih skupinah izidi ne manjkajo: izločilni del izbere organizator. */
    const poSkupinah = neodigrani.some((d) => d.sistemTekmovanja === 'SKUPINE_IZLOCILNI')
    vrstice.push(
      `Ni še odigrano: ${imena(neodigrani)}. Vpiši manjkajoče izide`
        + (poSkupinah ? ', po skupinah pa izberi izločilni del.' : '.'),
    )
  }
  return vrstice.length > 0 ? [PRAVILO, ...vrstice] : []
}

const imena = (dogodki: Kategorija[]) => dogodki.map((dogodek) => dogodek.ime).join(', ')
