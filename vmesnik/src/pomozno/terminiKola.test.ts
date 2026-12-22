import { describe, expect, it } from 'vitest'

import {
  danDolgo,
  danKratica,
  dniTekst,
  kolTekst,
  kratkoDatum,
  minuteUre,
  najpogostejsa,
  neshranjenoTekst,
  obsegKol,
  odigranaKolaTekst,
  polnoImeDneva,
  prestej,
  razlikaDni,
  srecanjTekst,
  uraIzMinut,
} from './terminiKola'

describe('datumska računica terminov kol', () => {
  it('teden naprej čez prehod ure ostane isti dan v tednu', () => {
    expect(prestej('2026-03-28', 7)).toBe('2026-04-04')
    expect(prestej('2026-10-24', 7)).toBe('2026-10-31')
    expect(prestej('2026-10-24', 1)).toBe('2026-10-25')
  })

  it('čez novo leto, prestopni dan in nazaj', () => {
    expect(prestej('2026-12-28', 7)).toBe('2027-01-04')
    expect(prestej('2024-02-28', 1)).toBe('2024-02-29')
    expect(prestej('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('neberljiv datum vrne nespremenjen', () => {
    expect(prestej('', 7)).toBe('')
    expect(prestej('jutri', 7)).toBe('jutri')
  })

  it('kratica dneva in kratek datum', () => {
    expect(danKratica('2026-10-03')).toBe('sob')
    expect(danKratica('2026-03-29')).toBe('ned')
    expect(danKratica('')).toBe('')
    expect(kratkoDatum('2026-10-03')).toBe('3. 10.')
    expect(kratkoDatum('')).toBe('')
  })

  it('polno ime dneva iz datuma in iz kratice', () => {
    expect(danDolgo('2026-10-22')).toBe('četrtek')
    expect(danDolgo('')).toBe('')
    expect(polnoImeDneva('sob')).toBe('sobota')
    expect(polnoImeDneva('')).toBe('')
  })

  it('ura v minute in nazaj; prazna ura ni polnoč', () => {
    expect(minuteUre('18:30')).toBe(1110)
    expect(minuteUre('')).toBeNull()
    expect(uraIzMinut(1110)).toBe('18:30')
    expect(uraIzMinut(545)).toBe('09:05')
  })

  it('razlika dni je cela tudi čez prehod ure', () => {
    expect(razlikaDni('2026-03-28', '2026-03-30')).toBe(2)
    expect(razlikaDni('2026-10-24', '2026-10-31')).toBe(7)
    expect(razlikaDni('2026-10-31', '2026-10-24')).toBe(-7)
  })
})

describe('najpogostejša vrednost', () => {
  it('modus; pri izenačenju prva, ki se pojavi', () => {
    expect(najpogostejsa([7, 14, 7])).toBe(7)
    expect(najpogostejsa([14, 7])).toBe(14)
    expect(najpogostejsa(['sob', 'ned', 'ned'])).toBe('ned')
  })

  it('prazen seznam pomeni »ni podatka«', () => {
    expect(najpogostejsa([])).toBeNull()
  })
})

describe('sklanjanje kol, srečanj in dni', () => {
  it('ena, dve, tri–štiri in množina', () => {
    expect([1, 2, 3, 4, 5].map(kolTekst)).toEqual(['kolo', 'koli', 'kola', 'kola', 'kol'])
    expect([1, 2, 3, 4, 5].map(srecanjTekst)).toEqual([
      'srečanje', 'srečanji', 'srečanja', 'srečanja', 'srečanj',
    ])
    expect([1, 2, -1, 7].map(dniTekst)).toEqual(['1 dan', '2 dni', '1 dan', '7 dni'])
  })

  it('nič in števila od 11 do 14 so množina', () => {
    expect([0, 11, 12, 13, 14].map(srecanjTekst)).toEqual([
      'srečanj', 'srečanj', 'srečanj', 'srečanj', 'srečanj',
    ])
  })

  it('stotice se sklanjajo kot enice', () => {
    expect([101, 102, 103, 111].map(srecanjTekst)).toEqual([
      'srečanje', 'srečanji', 'srečanja', 'srečanj',
    ])
  })

  it('21–24, 31–34 … so rodilnik množine', () => {
    expect([21, 22, 24, 31].map(srecanjTekst)).toEqual(['srečanj', 'srečanj', 'srečanj', 'srečanj'])
    expect([21, 33].map(kolTekst)).toEqual(['kol', 'kol'])
  })

  it('koliko sprememb čaka na shranjevanje', () => {
    expect([1, 2, 3, 5].map(neshranjenoTekst)).toEqual([
      '1 sprememba ni shranjena', '2 spremembi nista shranjeni',
      '3 spremembe niso shranjene', '5 sprememb ni shranjenih',
    ])
  })
})

describe('kola v stavku', () => {
  it('eno, zaporedna in z vrzeljo', () => {
    expect(obsegKol([6])).toBe('6. kolo')
    expect(obsegKol([6, 7, 8, 9, 10])).toBe('6.–10. kolo')
    expect(obsegKol([6, 8, 9])).toBe('6., 8. in 9. kolo')
    expect(obsegKol([])).toBe('')
  })

  it('odigrana kola: razpon samo pri zaporednih', () => {
    expect(odigranaKolaTekst([1, 2, 3])).toBe('1.–3. kolo odigrano')
    expect(odigranaKolaTekst([2])).toBe('2. kolo odigrano')
    expect(odigranaKolaTekst([1, 2, 5, 7])).toBe('4 kola odigrana')
    expect(odigranaKolaTekst([1, 3])).toBe('2 koli odigrani')
  })
})
