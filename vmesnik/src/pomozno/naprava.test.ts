import { describe, expect, it } from 'vitest'

import {
  dajRdeci,
  dodajNiz,
  dodajTocko,
  kdoServira,
  konecNizaVeljaven,
  nizIzPorazenca,
  odstraniZadnjiNiz,
  opisNaprave,
  prazenPotek,
  vzemiTimeout,
  zmagovalecTekme,
} from './naprava'

describe('pravila niza', () => {
  it('izid iz zmagovalca in točk poraženca', () => {
    expect(nizIzPorazenca(1, 7)).toEqual({ tocke1: 11, tocke2: 7 })
    expect(nizIzPorazenca(2, 10)).toEqual({ tocke1: 10, tocke2: 12 })
    expect(nizIzPorazenca(1, 14)).toEqual({ tocke1: 16, tocke2: 14 })
  })

  it('konec niza', () => {
    expect(konecNizaVeljaven({ tocke1: 11, tocke2: 9 })).toBe(true)
    expect(konecNizaVeljaven({ tocke1: 11, tocke2: 10 })).toBe(false)
    expect(konecNizaVeljaven({ tocke1: 12, tocke2: 10 })).toBe(true)
    expect(konecNizaVeljaven({ tocke1: 13, tocke2: 10 })).toBe(false)
  })

  it('odmor po nizu, ne po odločenem', () => {
    let p = prazenPotek()
    p = dodajNiz(p, { tocke1: 11, tocke2: 5 }, 2, 1000)
    expect(p.casovnik?.vrsta).toBe('ODMOR')
    expect(p.zacetekOb).toBe(1000)
    p = dodajNiz(p, { tocke1: 11, tocke2: 5 }, 2, 2000)
    expect(p.casovnik).toBeNull()
    expect(zmagovalecTekme(p.nizi, 2)).toBe(1)
  })

  it('popravek zadnjega niza pri štetju vrne točke v števec', () => {
    let p = prazenPotek('TOCKE')
    p = dodajNiz(p, { tocke1: 11, tocke2: 8 }, 3, 1)
    const { potek, niz } = odstraniZadnjiNiz(p)
    expect(niz).toEqual({ tocke1: 11, tocke2: 8 })
    expect(potek.nizi).toEqual([])
    expect(potek.tocke).toEqual({ tocke1: 11, tocke2: 8 })
  })
})

describe('servis', () => {
  const s = (odigranih: number, t1: number, t2: number) =>
    kdoServira({
      ...prazenPotek('TOCKE'),
      servisPrvi: 1,
      nizi: Array.from({ length: odigranih }, () => ({ tocke1: 11, tocke2: 5 })),
      tocke: { tocke1: t1, tocke2: t2 },
    })

  it('menjava na dve točki, od 10 : 10 na vsako', () => {
    expect(s(0, 0, 0)).toBe(1)
    expect(s(0, 1, 0)).toBe(1)
    expect(s(0, 2, 0)).toBe(2)
    expect(s(0, 10, 10)).toBe(1)
    expect(s(0, 11, 10)).toBe(2)
    expect(s(1, 0, 0)).toBe(2)
  })
})

describe('kartoni in time-out', () => {
  it('rdeči pri štetju točk prišteje kazen nasprotniku, tretji ne', () => {
    let p = prazenPotek('TOCKE')
    p = dajRdeci(p, 1)
    expect(p.tocke).toEqual({ tocke1: 0, tocke2: 1 })
    p = dajRdeci(p, 1)
    expect(p.tocke).toEqual({ tocke1: 0, tocke2: 3 })
    p = dajRdeci(p, 1)
    expect(p.tocke).toEqual({ tocke1: 0, tocke2: 3 })
    expect(p.rdeci1).toBe(3)
  })

  it('rdeči pri vpisu niza samo šteje', () => {
    const p = dajRdeci(prazenPotek(), 2)
    expect(p.rdeci2).toBe(1)
    expect(p.tocke).toBeNull()
  })

  it('time-out enkrat na stran', () => {
    const p = vzemiTimeout(prazenPotek(), 2, 500)
    expect(p.timeout2).toBe(true)
    expect(p.casovnik).toEqual({ vrsta: 'TIMEOUT_2', zacetekOb: 500, trajanje: 60 })
    expect(vzemiTimeout(p, 2, 900)).toBe(p)
  })

  it('prva točka zapiše začetek igre', () => {
    expect(dodajTocko(prazenPotek('TOCKE'), 1, 42).zacetekOb).toBe(42)
  })
})

describe('opis naprave', () => {
  it('samo vrsta naprave in brskalnik', () => {
    expect(opisNaprave('Mozilla/5.0 (Linux; Android 13; SM-X200) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'))
      .toBe('Android tablica · Chrome')
    expect(opisNaprave('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'))
      .toBe('iPhone · Safari')
  })
})
