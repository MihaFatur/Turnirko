import { describe, expect, it } from 'vitest'

import {
  delObVrvi,
  izpisVerjetnosti,
  izracunajVrv,
  korakVrvi,
  vseTekme,
  zVerjetnostjo,
} from './vrvDvoboja'

const RACUNALNIK = { najvecjiKorak: 96, doseg: 192 }

/* Tekme od najnovejše: P = zmagal prvi, D = drugi. */
const tekme = (zapis: string) => [...zapis].map((z) => ({ zmagalPrvi: z === 'P' }))

describe('izracunajVrv', () => {
  it('šteje od najstarejše tekme (primer iz predaje, 4 : 2)', () => {
    const vrv = izracunajVrv(tekme('PPPDPD'), 10, RACUNALNIK)
    expect(vrv.razlike).toEqual([2, 1, 0, -1, 0, -1])
    expect(vrv.korak).toBe(96)
    expect(vrv.prej).toEqual({ prvi: 0, drugi: 0 })
  })

  it('ena sama tekma in nobena', () => {
    expect(izracunajVrv(tekme('P'), 10, RACUNALNIK).razlike).toEqual([1])
    expect(izracunajVrv([], 10, RACUNALNIK)).toEqual({
      razlike: [],
      prej: { prvi: 0, drugi: 0 },
      korak: 96,
    })
  })

  it('pri skritih starejših tekmah začne pri izidu pred njimi', () => {
    const vrv = izracunajVrv(tekme('DP' + 'PPPPPDDD'), 2, RACUNALNIK)
    expect(vrv.prej).toEqual({ prvi: 5, drugi: 3 })
    expect(vrv.razlike).toEqual([2, 3])
    expect(vrv.korak).toBe(64)
  })

  it('korak določa največja razlika med vsemi točkami, tudi začetna', () => {
    // pred prikazanima je 4 : 0, nato dvakrat zmaga drugi
    expect(izracunajVrv(tekme('DDPPPP'), 2, RACUNALNIK).korak).toBe(48)
  })

  it('korak pri veliki razliki ostane decimalen in ne pade na 0', () => {
    expect(korakVrvi(500, RACUNALNIK)).toBeCloseTo(0.384)
    expect(korakVrvi(-11, RACUNALNIK)).toBeCloseTo(17.4545, 3)
  })
})

describe('besedila ob vrvi', () => {
  it('pri ligi pusti samo kolo, pri turnirju ime dogodka v celoti', () => {
    expect(delObVrvi({ ligaska: true, del: '4. kolo · Savinja – Krka' })).toBe('4. kolo')
    expect(delObVrvi({ ligaska: false, del: 'Člani · A' })).toBe('Člani · A')
  })

  it('skloni število tekem', () => {
    expect([1, 2, 3, 4, 6, 25].map(vseTekme)).toEqual([
      '1 tekma', 'Obe tekmi', 'Vse 3 tekme', 'Vse 4 tekme', 'Vseh 6 tekem', 'Vseh 25 tekem',
    ])
  })
})

describe('verjetnost', () => {
  it('ne trdi gotovosti', () => {
    expect(izpisVerjetnosti(0)).toBe('manj kot 1\u00a0%')
    expect(izpisVerjetnosti(100)).toBe('več kot 99\u00a0%')
    expect(zVerjetnostjo(100)).toBe('z več kot 99\u00a0%')
  })

  it('izbere predlog po prvi izgovorjeni besedi', () => {
    const predlog = (n: number) => zVerjetnostjo(n)[0]
    expect([51, 52, 58, 59, 80, 90, 10, 11, 12, 18].map(predlog).join('')).toBe('zzzzzzzzzz')
    expect([53, 54, 55, 56, 57, 60, 63, 70, 13, 17].map(predlog).join('')).toBe('ssssssssss')
  })
})
