/* Tekme v živo za gledalce (digitalno vodenje, V81): nizi in točke, ki jih sodnik vpisuje
   na napravi mize. Odločitev lastnika 29. 11. 2026: gledalec vidi blok »Zdaj na mizah« pod
   dogodki turnirja in izid v živo pri tekmi v skupini oz. mreži. Strežnik odgovor predpomni
   3 s; stran sprašuje na 5 s samo, dokler turnir teče. */
import { createContext, useContext, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'

import type { DvoranaDto, TekmaVZivoDto } from '../api/tipi'
import { mizeApi } from '../api/zahteve'
import { dobljeni } from './naprava'

export const OSVEZEVANJE_V_ZIVO_MS = 5000

export function useVZivo(idTurnir: number | null | undefined, vTeku: boolean): TekmaVZivoDto[] {
  const poizvedba = useQuery({
    queryKey: ['turnir', idTurnir, 'v-zivo'],
    queryFn: () => mizeApi.vZivo(idTurnir!),
    enabled: idTurnir != null && vTeku,
    refetchInterval: OSVEZEVANJE_V_ZIVO_MS,
  })
  return poizvedba.data ?? []
}

/* Mize dvorane za tloris: samo dokler gledalec gleda odprt zavihek. null = še ni znano ali
   strežnik ni odgovoril; tloris takrat pokaže samo mize s tekmami. */
export function useDvorana(idTurnir: number, odprt: boolean): DvoranaDto | null {
  const poizvedba = useQuery({
    queryKey: ['turnir', idTurnir, 'dvorana'],
    queryFn: () => mizeApi.dvorana(idTurnir),
    enabled: odprt,
    refetchInterval: OSVEZEVANJE_V_ZIVO_MS,
  })
  return poizvedba.data ?? null
}

export const VZivoKontekst = createContext<Map<number, TekmaVZivoDto>>(new Map())

export function useMapaVZivo(idTurnir: number | null | undefined, vTeku: boolean): Map<number, TekmaVZivoDto> {
  const tekme = useVZivo(idTurnir, vTeku)
  return useMemo(() => new Map(tekme.map((t) => [t.idTekme, t])), [tekme])
}

/* Tekma v živo, če jo sodnik vodi na napravi in je že začel. */
export function useTekmaVZivo(idTekme: number): TekmaVZivoDto | null {
  const v = useContext(VZivoKontekst).get(idTekme)
  return v && v.igraSe ? v : null
}

/* »2 : 1 · 6 : 4« (nizi, točke niza, ki se igra); pri ekipnem srečanju dobljene tekme. */
export function izidVZivo(v: TekmaVZivoDto): string {
  if (v.dobljene1 !== null && v.dobljene2 !== null) return `${v.dobljene1} : ${v.dobljene2}`
  const d = dobljeni(v.nizi)
  return `${d[1]} : ${d[2]}` + (v.tocke ? ` · ${v.tocke.tocke1} : ${v.tocke.tocke2}` : '')
}
