import { describe, expect, it } from 'vitest'

import { ROB, SIRINA, legaNamiga } from './legaNamiga'

/* Okna in lege gumbov so izmerjeni v aplikaciji (29. 12. 2026). */
const PRENOSNIK = { sirina: 1265, visina: 720 }
const gumb = (left: number, top: number) => ({ left, top, right: left + 22, bottom: top + 22 })
const oblacek = (visina: number) => ({ sirina: SIRINA, visina })

/* Dejanska višina oblačka po legi. */
function rob(g: ReturnType<typeof gumb>, visina: number, okno: { sirina: number; visina: number }) {
  const lega = legaNamiga(g, oblacek(visina), okno)
  const visok = Math.min(visina, lega.najvisje ?? visina)
  return { ...lega, desno: lega.levo + SIRINA, spodaj: lega.zgoraj + visok, visok }
}

describe('lega oblačka pomoči', () => {
  it('stoji pod gumbom, če gre tja cel', () => {
    expect(legaNamiga(gumb(400, 100), oblacek(300), PRENOSNIK)).toEqual({ levo: 388, zgoraj: 130 })
  })

  it('stoji nad gumbom, če spodaj ne gre cel', () => {
    expect(legaNamiga(gumb(400, 600), oblacek(300), PRENOSNIK)).toEqual({ levo: 388, zgoraj: 292 })
  })

  it.each([
    ['Nov dogodek, sistem tekmovanja', gumb(539, 442), 520],
    ['Popravek rezultata', gumb(717, 179), 571],
    ['Popravek rezultata, točke po nizih', gumb(602, 529), 554],
    ['Potrditev popravka', gumb(503, 371), 571],
  ])('v oknu na prenosniku je cel ob gumbu: %s', (_opis, g, visina) => {
    const o = rob(g, visina, PRENOSNIK)
    expect(o.najvisje).toBeUndefined()
    expect(o.zgoraj).toBeGreaterThanOrEqual(ROB)
    expect(o.spodaj).toBeLessThanOrEqual(PRENOSNIK.visina - ROB)
    expect(o.levo).toBe(g.right + 8)
    /* še vedno ob gumbu, ne nekje drugje po višini */
    expect(o.zgoraj).toBeLessThanOrEqual(g.top)
    expect(o.spodaj).toBeGreaterThanOrEqual(g.bottom)
  })

  it('gumb ob desnem robu: oblaček stopi na levo stran', () => {
    const g = gumb(1100, 350)
    const o = rob(g, 520, PRENOSNIK)
    expect(o.desno).toBe(g.left - 8)
    expect(o.najvisje).toBeUndefined()
  })

  it('previsok za okno: ob gumbu dobi vso višino in drsi', () => {
    expect(legaNamiga(gumb(539, 200), oblacek(571), { sirina: 1280, visina: 400 })).toEqual({
      levo: 569,
      zgoraj: ROB,
      najvisje: 400 - 2 * ROB,
    })
  })

  it('ozko okno brez prostora ob gumbu: stran z več prostora, vsebina drsi', () => {
    const okno = { sirina: 700, visina: 720 }
    expect(legaNamiga(gumb(340, 200), oblacek(571), okno)).toEqual({ levo: 328, zgoraj: 230, najvisje: 474 })
    expect(legaNamiga(gumb(340, 500), oblacek(571), okno)).toEqual({ levo: 328, zgoraj: ROB, najvisje: 476 })
  })

  it('ozko in nizko okno: cel čez gumb namesto drobne reže', () => {
    expect(legaNamiga(gumb(340, 190), oblacek(300), { sirina: 700, visina: 400 })).toEqual({ levo: 328, zgoraj: 84 })
  })

  /* Preleti vse lege gumba: oblaček nikoli ne gleda iz okna in gumba ne pokrije,
     razen v oknu, ki je hkrati ozko in nizko. */
  it('nikoli ne gleda iz okna', () => {
    for (const okno of [PRENOSNIK, { sirina: 1920, visina: 1080 }, { sirina: 844, visina: 390 }, { sirina: 700, visina: 900 }]) {
      for (let x = 0; x <= okno.sirina - 22; x += 37) {
        for (let y = 0; y <= okno.visina - 22; y += 29) {
          for (const visina of [180, 420, 571, 800]) {
            const g = gumb(x, y)
            const o = rob(g, visina, okno)
            const kje = `${okno.sirina}×${okno.visina}, gumb ${x},${y}, višina ${visina}`
            expect(o.levo, kje).toBeGreaterThanOrEqual(ROB)
            expect(o.desno, kje).toBeLessThanOrEqual(okno.sirina - ROB)
            expect(o.zgoraj, kje).toBeGreaterThanOrEqual(ROB)
            expect(o.spodaj, kje).toBeLessThanOrEqual(okno.visina - ROB)
            const pokrit = o.levo < g.right && o.desno > g.left && o.zgoraj < g.bottom && o.spodaj > g.top
            expect(pokrit, kje).toBe(false)
          }
        }
      }
    }
  })
})
