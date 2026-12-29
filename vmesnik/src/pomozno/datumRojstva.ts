/* Datum rojstva igralca iz šifranta: kaj o njem res vemo.

   Uvoz s stare strani NTZS je poznal samo letnik in ga zapisal kot 1. januar
   (zaledje: Igralec.jeZnanSamoLetnik), 1. 1. 1900 pa pomeni, da datuma ni. Tak
   zapis se ne sme brati kot pravi datum — admin ga primerja z navedenim. */
import type { NatancnostDatuma } from '../api/tipi'
import { oblikujDatum } from './oblikovanje'

export function natancnostDatuma(datum: string | null | undefined, ugiban: boolean): NatancnostDatuma {
  if (!datum || datum === '1900-01-01') return 'NEZNAN'
  if (ugiban) return 'UGIBAN'
  return datum.endsWith('-01-01') ? 'SAMO_LETNIK' : 'TOCEN'
}

/* »15. 3. 2006«, »samo letnik 2006«, »ugiban letnik 2012«, »datum ni znan«. */
export function opisDatumaRojstva(datum: string | null, natancnost: NatancnostDatuma): string {
  if (!datum || natancnost === 'NEZNAN') return 'datum ni znan'
  const letnik = datum.slice(0, 4)
  if (natancnost === 'SAMO_LETNIK') return `samo letnik ${letnik}`
  if (natancnost === 'UGIBAN') {
    return datum.endsWith('-01-01') ? `ugiban letnik ${letnik}` : `${oblikujDatum(datum)} (ugiban)`
  }
  return oblikujDatum(datum)
}
