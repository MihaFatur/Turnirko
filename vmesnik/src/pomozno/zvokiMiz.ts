/* Zvoka strani Mize in ligaškega večera (lastnik 13. 12. 2026): gong razglasa (visok–nizek,
   dvakrat) = miza je prosta; kratek dvojni pisk = opozorilo s tablice, ki čaka
   organizatorja. Brskalnik dovoli zvok šele po dejanju uporabnika, zato se zvočni kontekst
   ustvari ob prvem kliku ali tipki na strani. */
import { useEffect, useMemo, useRef } from 'react'

export function useZvokiMiz(): { gong: (zamik?: number) => void; pisk: () => void } {
  const kontekst = useRef<AudioContext | null>(null)
  useEffect(() => {
    const obDotiku = () => {
      try {
        if (!kontekst.current) kontekst.current = new AudioContext()
        else void kontekst.current.resume()
      } catch {
        // brez zvoka
      }
    }
    window.addEventListener('pointerdown', obDotiku)
    window.addEventListener('keydown', obDotiku)
    return () => {
      window.removeEventListener('pointerdown', obDotiku)
      window.removeEventListener('keydown', obDotiku)
    }
  }, [])
  return useMemo(() => {
    /* En ton: hiter nastop, nato bodisi enakomerno (pisk) bodisi izzveni (gong). */
    const ton = (frekvenca: number, zacetek: number, trajanje: number, jakost: number, izzveni: boolean) => {
      const k = kontekst.current
      if (!k) return
      const o = k.createOscillator()
      const g = k.createGain()
      o.frequency.value = frekvenca
      const t = k.currentTime + zacetek
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(jakost, t + 0.01)
      if (!izzveni) g.gain.setValueAtTime(jakost, t + trajanje - 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + trajanje)
      o.connect(g).connect(k.destination)
      o.start(t)
      o.stop(t + trajanje + 0.02)
    }
    return {
      gong: (zamik = 0) => {
        for (const r of [zamik, zamik + 1.3]) {
          ton(659, r, 0.6, 0.35, true)
          ton(523, r + 0.45, 0.8, 0.35, true)
        }
      },
      pisk: () => {
        for (const z of [0, 0.25]) ton(880, z, 0.15, 0.15, false)
      },
    }
  }, [])
}
