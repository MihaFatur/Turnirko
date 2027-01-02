import { describe, expect, it } from 'vitest'

import type { NapravaMizeDto, SrecanjeVeceraDto, VecerDto } from '../api/tipi'
import {
  besediloKlica, izidVecera, opisStanja, oznakaPara, razredStanja, stevciVecera, tablicePara, uraTermina, vrsteUrnika,
} from './vecer'

const s = (x: Partial<SrecanjeVeceraDto> = {}): SrecanjeVeceraDto => ({
  idSrecanja: 1, idLiga: 1, liga: 'Liga A', kolo: 7, izvirnoKolo: null, koncnica: false, ekipa1: 'Vrba', ekipa2: 'Dol',
  idEkipa1: 1, idEkipa2: 2, par: 1, vrstniRed: 1, nacin: 'ZAPISNIK', zacetek: '2027-01-08T18:30:00', stanje: 'CAKA',
  dobljene1: 0, dobljene2: 0, tekem: 0, vsehTekem: 5, postava1: false, postava2: false, potrditev1: false,
  potrditev2: false, klic: null, zacetekObMs: null, koncanoObMs: null, brezBoja: false, ...x,
})
const naprava = (miza: number, stanje: NapravaMizeDto['stanje'] = 'POVEZANA') => ({ miza, stanje }) as NapravaMizeDto
const vecer = (srecanja: SrecanjeVeceraDto[], naprave: NapravaMizeDto[] = []) =>
  ({ steviloParov: 3, srecanja, naprave }) as unknown as VecerDto

describe('ligaški večer', () => {
  it('kartica pove stanje, klic ima prednost', () => {
    expect(opisStanja(s())).toBe('Čaka')
    expect(opisStanja(s({ izvirnoKolo: 5 }))).toBe('Prestavljeno iz 5. kola')
    expect(opisStanja(s({ stanje: 'POSTAVA', postava1: true }))).toBe('Postava 1 od 2')
    expect(opisStanja(s({ stanje: 'IGRA', tekem: 3 }))).toBe('3 od 5 tekem')
    expect(opisStanja(s({ stanje: 'POTRDITEV', potrditev1: true }))).toBe('Potrdila 1 od 2 ekip')
    expect(opisStanja(s({ stanje: 'KONCANO', brezBoja: true }))).toBe('Brez boja')
    const klic = s({ stanje: 'IGRA', klic: { vrsta: 'IGRALEC', stran: 'GOST', obMs: 1 } })
    expect(opisStanja(klic)).toBe('Kliče: nov igralec')
    expect(razredStanja(klic)).toBe('klic')
    expect(besediloKlica(klic)).toBe('Dol: igralca ni na seznamu.')
  })

  it('izida pred začetkom ni', () => {
    expect(izidVecera(s({ stanje: 'POSTAVA' }))).toBe('–')
    expect(izidVecera(s({ stanje: 'IGRA', dobljene1: 2, dobljene2: 1 }))).toBe('2 : 1')
  })

  it('vrsta nosi uro samo, ko je enaka vsem', () => {
    expect(uraTermina('2027-01-08T00:00:00')).toBeNull()
    const druga = '2027-01-08T19:45:00'
    expect(vrsteUrnika([
      s(), s({ idSrecanja: 2, par: 2 }),
      s({ idSrecanja: 3, vrstniRed: 2, zacetek: druga }), s({ idSrecanja: 4, par: 2, vrstniRed: 2 }),
      s({ idSrecanja: 5, par: null, vrstniRed: 9 }),
    ])).toEqual([{ vrsta: 1, ura: '18:30', srecanj: 2 }, { vrsta: 2, ura: null, srecanj: 2 }])
    expect(vrsteUrnika([])).toEqual([{ vrsta: 1, ura: null, srecanj: 0 }])
  })

  it('pri zapisniku zadošča ena tablica, pri sodnikih po ena na mizi', () => {
    expect(oznakaPara(3)).toBe('5 + 6')
    expect(tablicePara(vecer([s()]), 1).manjka).toBe(1)
    expect(tablicePara(vecer([s()], [naprava(2)]), 1).manjka).toBeNull()
    expect(tablicePara(vecer([s({ nacin: 'SODNIK' })], [naprava(1)]), 1).manjka).toBe(2)
    expect(tablicePara(vecer([s()], [naprava(1, 'KODA')]), 1).manjka).toBe(1)
  })

  it('števci pred začetkom in med večerom', () => {
    expect(stevciVecera(vecer([s()], [naprava(1), naprava(2)])).map((x) => x.stevilo)).toEqual(['1', '1 / 3'])
    expect(stevciVecera(vecer([s({ stanje: 'IGRA' }), s({ stanje: 'KONCANO' }), s()])).map((x) => x.stevilo))
      .toEqual(['1', '1', '1'])
  })
})
