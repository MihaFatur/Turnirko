/* Časovniki naprave mize (V81): preostanek časa, tiktakanje za prikaz in zvok ob izteku.
   Skupno zaslonu Listek (vpis nizov) in zaslonom štetja točk. */
import { useEffect, useReducer, useState } from 'react'

import type { PotekDto } from '../api/tipi'

/* Zvok tablice med piskoma SPI (suspend): tekoč AudioContext tudi v tišini ves čas izrisuje
   zvok in drži procesor budnega. Tablica na mizi je na prvem preizkusu baterije zdržala
   8 ur, več kot pol porabe je bil procesor (lastnik 22. 12. 2026). */
const PO_PISKU_MS = 400
/* Pisk, ki ga brskalnik zadrži (zvok še ni odklenjen), po toliko odpade: zapoznel pisk ob
   naslednjem dotiku bi sodnika zmotil. */
const PISK_VELJA_MS = 3000
/* Zvočnik po spanju zamudi prve milisekunde, zato ton začne z zamikom. */
const ZAMIK_TONA_S = 0.1

let zvok: AudioContext | null = null
let odklenjen = false
let spanje: number | null = null

function zaspiCez(ms: number) {
  if (spanje !== null) window.clearTimeout(spanje)
  spanje = window.setTimeout(() => {
    spanje = null
    if (zvok?.state === 'running') void zvok.suspend()
  }, ms)
}

/* Brskalnik zvok dovoli šele po dotiku: kontekst nastane ob prvem dotiku strani. Ko enkrat
   steče, ga dotiki ne budijo več, zbudi ga samo pisk. */
export function odkleniZvok() {
  if (!zvok && typeof window.AudioContext === 'function') zvok = new window.AudioContext()
  if (!zvok || odklenjen) return
  void zvok.resume().then(() => {
    odklenjen = true
    // pisk, ki je med tem že začel, svoje spanje nastavi sam
    if (spanje === null) zaspiCez(PO_PISKU_MS)
  }).catch(() => undefined)
}

export function piskni(tonov = 1) {
  const z = zvok
  if (z) {
    const ob = performance.now()
    if (spanje !== null) {
      window.clearTimeout(spanje)
      spanje = null
    }
    void z.resume().then(() => {
      odklenjen = true
      if (performance.now() - ob > PISK_VELJA_MS) {
        zaspiCez(PO_PISKU_MS)
        return
      }
      for (let i = 0; i < tonov; i++) {
        const o = z.createOscillator()
        const g = z.createGain()
        o.frequency.value = i % 2 === 0 ? 880 : 660
        g.gain.value = 0.25
        o.connect(g).connect(z.destination)
        const od = z.currentTime + ZAMIK_TONA_S + i * 0.45
        o.start(od)
        o.stop(od + 0.35)
      }
      zaspiCez((ZAMIK_TONA_S + (tonov - 1) * 0.45 + 0.35) * 1000 + PO_PISKU_MS)
    }).catch(() => undefined)
  }
  navigator.vibrate?.(tonov > 1 ? [200, 120, 200, 120, 200] : [200, 100, 200])
}

/* »Podpiši in oddaj« je na istem mestu kot gumb, ki tekmo konča. Dvojni dotik bi izid oddal,
   ne da bi ga sodnik pogledal, razveljavi pa ga lahko samo organizator. Zato se gumb odzove
   šele po premoru od trenutka, ko se pokaže (konec tekme ali shranjen popravek niza). */
export const PREMOR_ODDAJE_MS = 800

export function useOddajaPoPremoru(konec: boolean): boolean {
  const [minilo, nastaviMinilo] = useState(false)
  useEffect(() => {
    if (!konec) return
    const id = window.setTimeout(() => nastaviMinilo(true), PREMOR_ODDAJE_MS)
    return () => {
      window.clearTimeout(id)
      nastaviMinilo(false)
    }
  }, [konec])
  return konec && minilo
}

/* Čez koliko ms se izpis v sekundah, ki štejejo od trenutka od, spremeni. Dodatek 5 ms:
   časovnik brskalnika sme priti kanček prezgodaj, izpis pa mora biti že na novi sekundi. */
export function doNaslednjeSekunde(zdaj: number, od: number): number {
  const v = (zdaj - od) % 1000
  return 1000 - (v < 0 ? v + 1000 : v) + 5
}

/* Osveži izris enkrat na sekundo, dokler je aktivno (ura tekme, časovnik), točno takrat, ko
   se izpis spremeni: sekunde štejejo od trenutka od. Prej štirikrat na sekundo, trikrat
   zaman (baterija tablice, 22. 12. 2026). */
export function useTik(aktivno: boolean, od = 0) {
  const [, osvezi] = useReducer((x: number) => x + 1, 0)
  useEffect(() => {
    if (!aktivno) return
    let id = 0
    const naslednji = () => {
      id = window.setTimeout(() => {
        osvezi()
        naslednji()
      }, doNaslednjeSekunde(Date.now(), od))
    }
    naslednji()
    return () => window.clearTimeout(id)
  }, [aktivno, od])
}

/* Preostanek časovnika v celih sekundah (0 = potekel). */
export function ostane(c: PotekDto['casovnik'], zdaj: number): number {
  if (!c) return 0
  return Math.max(0, Math.ceil(c.trajanje - (zdaj - c.zacetekOb) / 1000))
}

export function useOstane(c: PotekDto['casovnik']): number {
  useTik(c !== null, c?.zacetekOb)
  return ostane(c, Date.now())
}
