import { describe, expect, it } from 'vitest'

import type { IgraNapraveDto, SrecanjeNapraveDto } from '../api/tipi'
import {
  dajRdeci,
  dajRumeni,
  kartoniSrecanja,
  kljucTekme,
  naslednjaIgra,
  tekmaIgre,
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

/* ---------- ekipno srečanje (V82) ---------- */

function igra(id: number, oznaka: string, stanje: IgraNapraveDto['stanje'], miza: number | null = null): IgraNapraveDto {
  const [a, b] = oznaka.split('-')
  return {
    id, zaporedje: id, oznaka, dvojice: oznaka === 'dvojice',
    igralec1: { ime: 'I', priimek: `Dom${a}`, klub: 'Ekipa 1' },
    igralec2: { ime: 'I', priimek: `Gost${b}`, klub: 'Ekipa 2' },
    stanje, nizi1: 0, nizi2: 0, miza, potek: null, razlicica: 0,
  }
}

function srecanje(igre: IgraNapraveDto[]): SrecanjeNapraveDto {
  return {
    idTekme: 50, idSrecanja: 7, kategorija: 'U15 ekipno', del: 'polfinale', ekipa1: 'Ekipa 1', ekipa2: 'Ekipa 2',
    prag: 3, dobljene1: 0, dobljene2: 0, steviloNizov: 5, nizovZaZmago: 3, miza: 1, miza2: 2, postava: null, igre,
  }
}

describe('ekipno srečanje na napravi', () => {
  it('ključ tekme loči tekmo turnirja od tekme srečanja z istim id', () => {
    const s = srecanje([igra(50, 'A-X', 'CAKA')])
    const t = tekmaIgre(s, s.igre[0])
    expect(t.id).toBe(50)
    expect(kljucTekme(t)).toBe('i50')
    expect(kljucTekme({ ...t, idIgre: null })).toBe('t50')
    expect(t.del).toBe('polfinale · 50. tekma (A-X)')
  })

  it('naslednja tekma: najprej, kar vodi ta miza, nato prva prosta', () => {
    const s = srecanje([igra(1, 'A-X', 'KONCANA'), igra(2, 'B-Y', 'CAKA', 2), igra(3, 'C-Z', 'CAKA'), igra(4, 'A-Y', 'CAKA')])
    expect(naslednjaIgra(s, 1)?.id).toBe(3)
    expect(naslednjaIgra(s, 2)?.id).toBe(2)
    const vse = srecanje([igra(1, 'A-X', 'KONCANA'), igra(2, 'B-Y', 'CAKA', 2), igra(3, 'C-Z', 'NEODIGRANA')])
    expect(naslednjaIgra(vse, 1)).toBeNull()
  })

  it('kartoni srečanja iz potekov na napravi in strežniku', () => {
    const s = srecanje([igra(1, 'A-X', 'KONCANA'), igra(2, 'B-Y', 'CAKA')])
    s.igre[0].potek = dajRumeni(prazenPotek(), 1)
    const lokalni = new Map([[2, dajRdeci(dajRdeci(prazenPotek(), 2), 2)]])
    expect(kartoniSrecanja(s, lokalni)).toEqual([
      { igra: 'A-X', priimek: 'DomA', barva: 'rumen', stevilo: 1 },
      { igra: 'B-Y', priimek: 'GostY', barva: 'rdec', stevilo: 2 },
    ])
  })
})
