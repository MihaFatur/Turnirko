/* Ligaško srečanje na tablicah, kot ga vidi gledalec (V91): kar je vpisano na tablici,
   v uradnem zapisniku pa tega še ni. Sodnikov izid postane uraden takoj, zapisnik ekip
   šele, ko ga potrdita obe. */
import { useQuery } from '@tanstack/react-query'

import type { NizVnos, SrecanjeVZivoDto, TekmaSrecanjaDto, TekmaSrecanjaVZivoDto } from '../api/tipi'
import { ligeApi } from '../api/zahteve'
import { oznakaPara } from './vecer'
import { OSVEZEVANJE_V_ZIVO_MS } from './vZivo'

const BREZ: SrecanjeVZivoDto[] = []

/* Srečanja lige, ki se zdaj igrajo na tablicah; samo dokler liga oz. srečanje teče. */
export function useLigaVZivo(idLiga: number | null | undefined, vTeku: boolean): SrecanjeVZivoDto[] {
  const poizvedba = useQuery({
    queryKey: ['liga', idLiga, 'v-zivo'],
    queryFn: () => ligeApi.vZivo(idLiga!),
    enabled: idLiga != null && vTeku,
    refetchInterval: OSVEZEVANJE_V_ZIVO_MS,
  })
  return (vTeku ? poizvedba.data : null) ?? BREZ
}

/* Tekma s tablice, dokler je uradni zapisnik še nima; null = velja uradni zapis. */
export function zTablice(t: TekmaSrecanjaDto, zivo: SrecanjeVZivoDto | null): TekmaSrecanjaVZivoDto | null {
  if (!zivo || t.status !== 'CAKA') return null
  return zivo.tekme.find((z) => z.id === t.id) ?? null
}

export const jeVpisana = (z: TekmaSrecanjaVZivoDto | null): z is TekmaSrecanjaVZivoDto =>
  z !== null && (z.stanje === 'IGRA' || z.stanje === 'KONCANA')

/* Mono napis ob tekmi. */
export function stanjeZTablice(z: TekmaSrecanjaVZivoDto): string {
  if (z.stanje === 'IGRA') return z.miza === null ? 'Se igra' : `Miza ${z.miza}`
  return z.uradna ? 'Končana' : 'Ni potrjeno'
}

/* Nizi z nizom, ki se igra (»11:5, 4:3«). */
export const nizniZapis = (z: TekmaSrecanjaVZivoDto): string[] =>
  [...z.nizi, ...(z.tocke ? [z.tocke] : [])].map((n: NizVnos) => `${n.tocke1}:${n.tocke2}`)

/* »1 + 2«; srečanje brez miz nima oznake. */
export const mizeSrecanja = (s: SrecanjeVZivoDto): string | null =>
  s.miza1 === null ? null : oznakaPara((s.miza1 + 1) / 2)

/* Vrstica pod izidom: tekme, ki se igrajo, sicer kako daleč je srečanje. */
export function potekSrecanja(s: SrecanjeVZivoDto): string[] {
  const igra = s.tekme.filter((t) => t.stanje === 'IGRA')
  if (igra.length) {
    return igra.map((t) => {
      const tocke = t.tocke ? ` · ${t.tocke.tocke1} : ${t.tocke.tocke2}` : ''
      return `${t.dvojice ? 'Dvojice' : t.oznaka} ${t.ime1} – ${t.ime2} ${t.nizi1} : ${t.nizi2}${tocke}`
    })
  }
  const koncanih = s.tekme.filter((t) => t.stanje === 'KONCANA').length
  return [`${koncanih} od ${s.tekme.length} tekem`]
}
