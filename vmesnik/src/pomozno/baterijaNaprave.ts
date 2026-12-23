/* Baterija naprave mize (lastnik 23. 12. 2026): sodnik na zaslonu čakanja vidi odstotek
   ob uri (nameščena aplikacija čez cel zaslon skrije vrstico stanja Androida),
   organizator pa v oknu Naprave, katera tablica se bo izpraznila.

   Podatek da brskalnik (navigator.getBattery: Chrome na Androidu, samo HTTPS). Firefox
   in iPhone ga ne poznata: tedaj je null in se ne izpiše nič. Brskalnik sam javi
   spremembo, zato branje ne stane ničesar (glej pravilo o bateriji v docs/pravila/mize.md). */
import { useSyncExternalStore } from 'react'

export interface Baterija {
  odstotek: number
  polniSe: boolean
}

/* Pod to mejo (in brez polnilnika) je odstotek rdeč: preizkus 22. 12. 2026 je porabil
   približno 12 % na uro, torej ostane slaba ura in pol. */
export const BATERIJA_NIZKA = 20

export const jeNizka = (b: Baterija) => b.odstotek <= BATERIJA_NIZKA && !b.polniSe

/* BatteryManager ni v knjižnici tipov TypeScripta. */
interface UpraviteljBaterije extends EventTarget {
  level: number
  charging: boolean
}

/* Raven 0–1 v cel odstotek; neuporaben podatek je null, da strežnik zaradi njega ne
   zavrne celega sporočila naprave. */
export function izUpravitelja(u: { level: number; charging: boolean }): Baterija | null {
  if (!Number.isFinite(u.level)) return null
  return { odstotek: Math.min(100, Math.max(0, Math.round(u.level * 100))), polniSe: u.charging === true }
}

let zadnja: Baterija | null = null
let zacelo = false
const poslusalci = new Set<() => void>()

async function zacniBrati() {
  if (zacelo) return
  zacelo = true
  const n = navigator as Navigator & { getBattery?: () => Promise<UpraviteljBaterije> }
  if (typeof n.getBattery !== 'function') return
  try {
    const u = await n.getBattery()
    const preberi = () => {
      const nova = izUpravitelja(u)
      if (nova?.odstotek === zadnja?.odstotek && nova?.polniSe === zadnja?.polniSe) return
      zadnja = nova
      poslusalci.forEach((f) => f())
    }
    u.addEventListener('levelchange', preberi)
    u.addEventListener('chargingchange', preberi)
    preberi()
  } catch {
    /* brskalnik branja ne dovoli: brez odstotka */
  }
}

/* Zadnji znani podatek (za sporočilo strežniku). */
export const baterijaNaprave = () => zadnja

const narociSe = (f: () => void) => {
  poslusalci.add(f)
  void zacniBrati()
  return () => {
    poslusalci.delete(f)
  }
}

export function useBaterija(): Baterija | null {
  return useSyncExternalStore(narociSe, baterijaNaprave)
}
