/* Časovniki naprave mize (V81): preostanek časa, tiktakanje za prikaz in zvok ob izteku.
   Skupno zaslonu Listek (vpis nizov) in zaslonom štetja točk. */
import { useEffect, useReducer } from 'react'

import type { PotekDto } from '../api/tipi'

let zvok: AudioContext | null = null

/* Brskalnik zvok dovoli šele po dotiku: kontekst nastane ob prvem dotiku strani. */
export function odkleniZvok() {
  if (!zvok && typeof window.AudioContext === 'function') zvok = new window.AudioContext()
  if (zvok?.state === 'suspended') void zvok.resume()
}

export function piskni(tonov = 1) {
  try {
    if (zvok) {
      for (let i = 0; i < tonov; i++) {
        const o = zvok.createOscillator()
        const g = zvok.createGain()
        o.frequency.value = i % 2 === 0 ? 880 : 660
        g.gain.value = 0.25
        o.connect(g).connect(zvok.destination)
        const z = zvok.currentTime + i * 0.45
        o.start(z)
        o.stop(z + 0.35)
      }
    }
  } catch {
    /* brez zvoka */
  }
  navigator.vibrate?.(tonov > 1 ? [200, 120, 200, 120, 200] : [200, 100, 200])
}

/* Osveži izris na 250 ms, dokler je aktivno (ura tekme, časovnik). */
export function useTik(aktivno: boolean) {
  const [, osvezi] = useReducer((x: number) => x + 1, 0)
  useEffect(() => {
    if (!aktivno) return
    const id = window.setInterval(osvezi, 250)
    return () => window.clearInterval(id)
  }, [aktivno])
}

/* Preostanek časovnika v celih sekundah (0 = potekel). */
export function ostane(c: PotekDto['casovnik'], zdaj: number): number {
  if (!c) return 0
  return Math.max(0, Math.ceil(c.trajanje - (zdaj - c.zacetekOb) / 1000))
}

export function useOstane(c: PotekDto['casovnik']): number {
  useTik(c !== null)
  return ostane(c, Date.now())
}
