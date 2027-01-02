import { describe, expect, it } from 'vitest'

import type { NizVnos, StanjeOsnutka, TekmaZapisnikaDto, ZapisnikTabliceDto } from '../api/tipi'
import {
  PRAZNO_STANJE, dobljeneTekme, igralciTekme, izbrisiZadnjiNiz, izidTekme, jeOdloceno, manjkaTekem, priimki, razkritaPostava,
  steteTekme, uskladiZapis, vpisTekme, vpisiNizTekme, vpisiSamoIzid, zamenjajIgralca, type ZapisSrecanja,
} from './zapisnik'

const clan = (id: number, priimek: string) => ({ id, ime: 'Ime', priimek })
const tekma = (id: number, oznaka: string, a: number[], b: number[], x: Partial<TekmaZapisnikaDto> = {}): TekmaZapisnikaDto => ({
  id, zaporedje: id, oznaka, dvojice: oznaka === 'dvojice', igralca1: a, igralca2: b, uradna: false, nizi1: 0, nizi2: 0, nizi: [], ...x,
})
/* A = Kralj, B = Zupan, dvojice Hribar / Zupan; X = Pirc, Y = Jereb, dvojice Pirc / Oman */
const zapisnik = (x: Partial<ZapisnikTabliceDto> = {}): ZapisnikTabliceDto => ({
  idSrecanja: 7, liga: 'Liga A', kolo: '7. kolo', ekipa1: 'Vrba', ekipa2: 'Dol', steviloNizov: 5, nizovZaZmago: 3, prag: null,
  mesta1: ['A', 'B'], mesta2: ['X', 'Y'], imaDvojice: true,
  kader1: [clan(1, 'Kralj'), clan(2, 'Zupan'), clan(3, 'Hribar')], kader2: [clan(11, 'Pirc'), clan(12, 'Jereb'), clan(13, 'Oman')],
  postava1: true, postava2: true, zacet: true,
  tekme: [tekma(1, 'dvojice', [3, 2], [11, 13]), tekma(2, 'A-X', [1], [11]), tekma(3, 'B-Y', [2], [12]),
    tekma(4, 'A-Y', [1], [12]), tekma(5, 'B-X', [2], [11])],
  stanje: null, razlicica: 0, odlocitve: [], razlicicaOdlocitev: 0, klic: null, ...x,
})
const niz = (tocke1: number, tocke2: number): NizVnos => ({ tocke1, tocke2 })
/* domači (ali gostje) dobijo tekmo 3 : 0 ob času ob */
const dobi = (st: StanjeOsnutka, id: number, domaci: boolean, ob: number) =>
  [0, 1, 2].reduce((s, i) => vpisiNizTekme(s, id, i, domaci ? niz(11, 5) : niz(5, 11), 3, ob), st)

describe('zapisnik na tablici', () => {
  it('nizi, izid in čas konca', () => {
    let st = vpisiNizTekme(PRAZNO_STANJE, 2, 0, niz(11, 7), 3, 100)
    expect(vpisTekme(st, 2)?.koncanaOb).toBeNull()
    st = vpisiNizTekme(st, 2, 1, niz(11, 9), 3, 200)
    st = vpisiNizTekme(st, 2, 2, niz(12, 10), 3, 300)
    const z = zapisnik()
    expect(izidTekme(z, st, z.tekme[1])).toEqual({ 1: 3, 2: 0 })
    expect(vpisTekme(st, 2)?.koncanaOb).toBe(300)
    // popravek točk časa konca ne spremeni
    st = vpisiNizTekme(st, 2, 2, niz(13, 11), 3, 900)
    expect(vpisTekme(st, 2)?.koncanaOb).toBe(300)
    // zbrisan odločilni niz: tekma spet teče
    st = izbrisiZadnjiNiz(st, 2)
    expect(izidTekme(z, st, z.tekme[1])).toEqual({ 1: 2, 2: 0 })
    expect(vpisTekme(st, 2)?.koncanaOb).toBeNull()
  })

  it('samo izid brez točk in štetje tekem', () => {
    const z = zapisnik({ odlocitve: [{ idTekme: 5, vrsta: 'PREDAJA', zmagovalec: 'GOST', ob: 500 }] })
    let st = vpisiSamoIzid(PRAZNO_STANJE, 1, 3, 2, 100)
    st = dobi(st, 2, false, 200)
    expect(dobljeneTekme(z, st)).toEqual({ 1: 1, 2: 2 })
    expect(dobljeneTekme(z, st, 1)).toEqual({ 1: 1, 2: 0 })
    expect(manjkaTekem(z, st)).toBe(2)
  })

  it('s pragom zmag šteje vrstni red koncev', () => {
    const z = zapisnik({ prag: 3 })
    // peta tekma se konča pred četrto in srečanje odloči
    let st = PRAZNO_STANJE
    st = dobi(st, 1, true, 100)
    st = dobi(st, 2, true, 200)
    st = dobi(st, 3, false, 300)
    expect(jeOdloceno(z, st)).toBe(false)
    st = dobi(st, 5, true, 400)
    st = dobi(st, 4, false, 500)
    expect(jeOdloceno(z, st)).toBe(true)
    expect([...steteTekme(z, st)].sort()).toEqual([1, 2, 3, 5])
    expect(dobljeneTekme(z, st)).toEqual({ 1: 3, 2: 1 })
    expect(manjkaTekem(z, st)).toBe(0)
  })

  it('par za dvojice ni nujno s posamičnih mest; menja se kateri koli iz para', () => {
    const z = zapisnik()
    expect(razkritaPostava(z, 1).map((m) => [m.mesto, priimki(m.igralci)]))
      .toEqual([['A', 'Kralj'], ['B', 'Zupan'], [null, 'Hribar / Zupan']])
    const par = z.tekme[0]
    let st = zamenjajIgralca(z, PRAZNO_STANJE, par, 1, 0, 1)
    expect(priimki(igralciTekme(z, st, par, 1))).toBe('Kralj / Zupan')
    st = zamenjajIgralca(z, st, par, 1, 1, 3)
    expect(priimki(igralciTekme(z, st, par, 1))).toBe('Kralj / Hribar')
    // spet prvotni par (vrstni red ni pomemben) = kot v postavi
    st = zamenjajIgralca(z, st, par, 1, 0, 2)
    expect(vpisTekme(st, 1)?.igralca1).toBeNull()
  })

  it('vsaka sprememba izbriše potrditvi', () => {
    const st = vpisiNizTekme({ ...PRAZNO_STANJE, potrditev1: true }, 2, 0, niz(11, 7), 3, 100)
    expect(st.potrditev1).toBe(false)
  })
})

describe('uskladitev s strežnikom', () => {
  const lokalni = (x: Partial<ZapisSrecanja> = {}): ZapisSrecanja => ({
    ...uskladiZapis(null, zapisnik(), '1 + 2', 0), stanje: dobi(PRAZNO_STANJE, 2, true, 1000), razlicica: 3, poslana: 2, zacel: true, ...x,
  })

  it('neposlani vpis ostane, čeprav strežnik pošlje starejše stanje', () => {
    const x = uskladiZapis(lokalni(), zapisnik({ razlicica: 1, stanje: PRAZNO_STANJE }), '1 + 2', 0)
    expect(x.razlicica).toBe(3)
    expect(x.stanje.tekme).toHaveLength(1)
  })

  it('novejše stanje strežnika (zamenjana tablica) velja, časi gredo v uro tablice', () => {
    const x = uskladiZapis(null, zapisnik({ razlicica: 9, stanje: dobi(PRAZNO_STANJE, 3, true, 5000) }), '1 + 2', 2000)
    expect([x.razlicica, x.poslana, x.zacel]).toEqual([9, 9, true])
    expect(vpisTekme(x.stanje, 3)?.koncanaOb).toBe(3000)
  })

  it('odločitev organizatorja razveljavi potrditvi in gre nazaj na strežnik', () => {
    const potrjen = lokalni({ poslana: 3, stanje: { ...PRAZNO_STANJE, potrditev1: true } })
    const x = uskladiZapis(potrjen, zapisnik({ razlicica: 3, razlicicaOdlocitev: 1 }), '1 + 2', 0)
    expect([x.stanje.potrditev1, x.razlicica, x.razlicicaOdlocitev]).toEqual([false, 4, 1])
    // isti odgovor še enkrat ne spremeni ničesar
    expect(uskladiZapis(x, zapisnik({ razlicica: 3, razlicicaOdlocitev: 1 }), '1 + 2', 0).razlicica).toBe(4)
  })

  it('razveljavljen zapisnik se začne na novo', () => {
    const x = uskladiZapis(lokalni(), zapisnik({ zacet: false, tekme: [] }), '1 + 2', 0)
    expect([x.razlicica, x.stanje.tekme.length, x.zacel]).toEqual([0, 0, false])
  })
})
