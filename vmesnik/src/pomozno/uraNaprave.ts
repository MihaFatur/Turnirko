/* Ura na zaslonih naprave mize (lastnik 14. 12. 2026: tablica je na zaslonu povezave
   kazala 22:50, ko je bilo 10:50). Ura in časovni pas tablice nista zanesljiva (tovarniška
   nastavitev, ročno nastavljena ura, napačen pas), zato ura na napravi:
   - teče po uri strežnika (zamik = ura strežnika − ura tablice), ko ga pozna;
   - se vedno izpiše v slovenskem času (Europe/Ljubljana), ne v pasu tablice. */
import { useEffect, useState } from 'react'

const URA = new Intl.DateTimeFormat('sl-SI', {
  timeZone: 'Europe/Ljubljana',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/* Ure in minute v Ljubljani (ločeno, za utripajoče dvopičje). */
export function uraMinute(ms: number): { hh: string; mm: string } {
  const deli = URA.formatToParts(ms)
  return {
    hh: (deli.find((d) => d.type === 'hour')?.value ?? '0').padStart(2, '0'),
    mm: (deli.find((d) => d.type === 'minute')?.value ?? '0').padStart(2, '0'),
  }
}

/* »10:47« */
export function uraIzpis(ms: number): string {
  const { hh, mm } = uraMinute(ms)
  return `${hh}:${mm}`
}

/* Zamik ure tablice, ko naprava še nima žetona (zaslon povezave): glava Date odgovora
   strežnika. Glava ima cele sekunde (v povprečju pol sekunde prepozna), odgovor pa
   potuje še pol povratnega časa. null = strežnik ni dosegljiv. */
export async function zamikIzGlave(): Promise<number | null> {
  try {
    const pred = Date.now()
    const odgovor = await fetch('/favicon.svg', { method: 'HEAD', cache: 'no-store' })
    const po = Date.now()
    const streznik = Date.parse(odgovor.headers.get('Date') ?? '')
    if (Number.isNaN(streznik)) return null
    return Math.round(streznik + 500 + (po - pred) / 2 - po)
  } catch {
    return null
  }
}

/* Zdajšnji trenutek po uri strežnika, osvežen vsako sekundo. */
export function useZdaj(zamik: number): number {
  const [zdaj, nastaviZdaj] = useState(() => Date.now())
  useEffect(() => {
    const c = window.setInterval(() => nastaviZdaj(Date.now()), 1000)
    return () => window.clearInterval(c)
  }, [])
  return zdaj + zamik
}
