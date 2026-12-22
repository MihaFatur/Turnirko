import { describe, expect, it } from 'vitest'

import type { SrecanjeDto } from '../api/tipi'
import { CAKA, izberiCilj, zacetniOsnutek, type StanjeTerminov, type UreLige } from './srecanjaPoKolih'
import {
  dodajKolo,
  kolaZaZamik,
  napolniKola,
  naslednjeKolo,
  nastaviTerminKola,
  odstraniKolo,
  pobrisiDatume,
  predlogNovegaKola,
  prestaviSrecanje,
  razveljavi,
  ritemKol,
  sestaviVnos,
  smeOdstraniti,
  spremembe,
  ureKolaZaIzpis,
  zacetnoStanje,
  zamakniKola,
} from './terminiVnos'

function srecanje(
  id: number, domaci: string, gost: string, kolo: number, zacetek: string | null,
  ostalo: Partial<SrecanjeDto> = {},
): SrecanjeDto {
  return {
    id, domaci, gost, kolo, predvidenZacetek: zacetek, uraVKolu: null, izvirnoKolo: null,
    cakaNaTermin: false, razlogPrestavitve: null, status: 'RAZPORED', ...ostalo,
  } as unknown as SrecanjeDto
}

/* Štiri kola po dve srečanji, ob sobotah ob 18.00; srečanje 3 (iz 2. kola) se igra
   v 4. kolu ob 20.00. */
const LIGA = [
  srecanje(1, 'A', 'B', 1, '2026-10-03T18:00:00', { status: 'KONCANO' }),
  srecanje(2, 'C', 'D', 1, '2026-10-03T18:00:00', { status: 'KONCANO' }),
  srecanje(3, 'A', 'C', 4, '2026-10-24T20:00:00', { izvirnoKolo: 2, razlogPrestavitve: 'Dvorana' }),
  srecanje(4, 'B', 'D', 2, '2026-10-10T18:00:00'),
  srecanje(5, 'A', 'D', 3, '2026-10-17T18:00:00'),
  srecanje(6, 'B', 'C', 3, '2026-10-17T18:00:00'),
  srecanje(7, 'B', 'A', 4, '2026-10-24T18:00:00'),
  srecanje(8, 'D', 'C', 4, '2026-10-24T18:00:00'),
]

const URE = ['18:00', '19:30']
const LIGA_Z_URAMI = [
  srecanje(1, 'A', 'B', 1, '2026-10-03T18:00:00', { uraVKolu: 0 }),
  srecanje(2, 'C', 'D', 1, '2026-10-03T18:00:00', { uraVKolu: 0 }),
  srecanje(3, 'A', 'C', 1, '2026-10-03T19:30:00', { uraVKolu: 1 }),
  srecanje(4, 'B', 'D', 1, '2026-10-03T19:30:00', { uraVKolu: 1 }),
  srecanje(5, 'A', 'D', 2, '2026-10-17T18:00:00', { uraVKolu: 0 }),
  srecanje(6, 'B', 'C', 2, '2026-10-17T18:00:00', { uraVKolu: 0 }),
]

const brezUr = () => zacetnoStanje(LIGA, [], null)
const zUrami = () => zacetnoStanje(LIGA_Z_URAMI, [], URE)
const najdi = (s: StanjeTerminov, id: number) => s.srecanja.find((x) => x.id === id)!
const datumi = (s: StanjeTerminov) => s.kola.map((k) => k.datum)

function prestavi(
  stanje: StanjeTerminov, id: number, cilj: number | typeof CAKA, ure: UreLige = null, razlog = '',
): StanjeTerminov {
  const s = najdi(stanje, id)
  const osnutek = { ...izberiCilj(zacetniOsnutek(s, stanje), s, cilj, stanje, ure), razlog }
  return prestaviSrecanje(stanje, id, osnutek, ure)
}

describe('stanje ob odprtju', () => {
  it('datum kola je iz neprestavljenih srečanj, prestavljeno ima svojo uro', () => {
    const z = brezUr()
    expect(datumi(z)).toEqual(['2026-10-03', '2026-10-10', '2026-10-17', '2026-10-24'])
    expect(najdi(z, 3)).toMatchObject({ kolo: 4, izvirnoKolo: 2, datum: null, ura: '20:00', razlog: 'Dvorana' })
    expect(najdi(z, 4)).toMatchObject({ kolo: 2, ura: '' })
  })

  it('dodano kolo ima datum iz zapisa, tudi če je srečanje v njem drug dan', () => {
    const z = zacetnoStanje(
      [...LIGA, srecanje(9, 'C', 'B', 5, '2026-11-02T19:00:00', { izvirnoKolo: 3 })],
      [{ kolo: 5, zacetek: '2026-10-31T18:00:00' }, { kolo: 6, zacetek: '2026-11-07T00:00:00' }], null,
    )
    expect(z.kola.slice(4)).toEqual([
      { kolo: 5, datum: '2026-10-31', ura: '18:00', dodano: true },
      { kolo: 6, datum: '2026-11-07', ura: '', dodano: true },
    ])
    expect(najdi(z, 9).datum).toBe('2026-11-02')
  })

  it('polnoč je nedoločena ura, srečanje brez termina pa brez dneva', () => {
    const z = zacetnoStanje([
      srecanje(1, 'A', 'B', 1, '2026-10-03T00:00:00'),
      srecanje(2, 'C', 'D', 1, null, { izvirnoKolo: 1, cakaNaTermin: true }),
    ], [], null)
    expect(z.kola[0]).toMatchObject({ datum: '2026-10-03', ura: '' })
    expect(najdi(z, 2).kolo).toBeNull()
  })
})

describe('pregled kol', () => {
  it('naslednje ni odigrano in ni prazno kolo', () => {
    expect(naslednjeKolo(brezUr(), '2026-10-04')).toBe(2)
    /* 2. kolo se izprazni: srečanje 4 gre v tretje. */
    expect(naslednjeKolo(prestavi(brezUr(), 4, 3), '2026-10-04')).toBe(3)
  })

  it('kolo z nevpisanim izidom in minulim datumom ni naslednje, današnje pa je', () => {
    expect(naslednjeKolo(brezUr(), '2026-10-10')).toBe(2)
    expect(naslednjeKolo(brezUr(), '2026-10-11')).toBe(3)
    expect(naslednjeKolo(brezUr(), '2026-10-25')).toBeNull()
  })

  it('običajni dan in razmik brez dodanih kol', () => {
    const stanje = dodajKolo(dodajKolo(brezUr(), '2026-10-28', ''), '2026-10-29', '')
    const ritem = ritemKol(stanje.kola)
    expect(ritem.dan).toBe('sob')
    expect(ritem.razmik).toBe(7)
    expect(ritem.razmikPrej.has(5)).toBe(false)
  })
})

describe('prestavitev', () => {
  it('vrnitev povrne dan in uro kola ter zbriše razlog', () => {
    expect(najdi(prestavi(brezUr(), 3, 2), 3)).toMatchObject({ kolo: 2, datum: null, ura: '', razlog: '' })
    const ure = nastaviTerminKola(prestavi(zUrami(), 1, 2, URE), 1, {
      datum: '2026-10-03', ura: '', ureKrogov: ['17:00', null],
    })
    expect(najdi(prestavi(ure, 1, 1, URE), 1).ura).toBe('17:00')
  })

  it('lasten dan samo, če ni dan kola', () => {
    const z = brezUr()
    const s = najdi(z, 5)
    const osnutek = izberiCilj(zacetniOsnutek(s, z), s, 4, z, null)
    expect(najdi(prestaviSrecanje(z, 5, osnutek, null), 5).datum).toBeNull()
    expect(najdi(prestaviSrecanje(z, 5, { ...osnutek, dan: '2026-10-25' }, null), 5).datum).toBe('2026-10-25')
    expect(najdi(prestaviSrecanje(z, 5, { ...osnutek, dan: '' }, null), 5).datum).toBe('')
  })

  it('v svojem kolu se pri ligi z urami popravi samo ura, brez ur nič', () => {
    const osnutek = { cilj: 1, dan: '2026-12-31', ura: '18:30', uraRocna: true, razlog: 'x' }
    expect(najdi(prestaviSrecanje(zUrami(), 1, osnutek, URE), 1))
      .toMatchObject({ kolo: 1, datum: null, ura: '18:30', razlog: '' })
    expect(prestaviSrecanje(brezUr(), 1, osnutek, null)).toEqual(brezUr())
  })
})

describe('datum kola in zamik', () => {
  it('zamik premakne poznejša kola iz žreba, dodanih in odigranih ne', () => {
    const stanje = dodajKolo(brezUr(), '2026-10-31', '')
    expect(kolaZaZamik(stanje, 2)).toEqual([3, 4])
    const odigrano3 = {
      ...stanje,
      srecanja: stanje.srecanja.map((s) => (s.kolo === 3 ? { ...s, odigrano: true } : s)),
    }
    expect(kolaZaZamik(odigrano3, 2)).toEqual([4])
    expect(datumi(zamakniKola(stanje, [3, 4], 1)))
      .toEqual(['2026-10-03', '2026-10-10', '2026-10-18', '2026-10-25', '2026-10-31'])
  })

  it('ura kroga velja za neprestavljena srečanja kroga', () => {
    const stanje = nastaviTerminKola(prestavi(zUrami(), 5, 1, URE), 1, {
      datum: '2026-10-04', ura: '', ureKrogov: ['17:00', '19:30'],
    })
    expect([1, 2, 3].map((id) => najdi(stanje, id).ura)).toEqual(['17:00', '17:00', '19:30'])
    expect(najdi(stanje, 5).ura).not.toBe('17:00')
  })

  it('ura, popravljena enemu srečanju, ne velja za krog in preživi nov datum kola', () => {
    const popravek = { cilj: 1, dan: '', ura: '18:30', uraRocna: true, razlog: '' }
    const tri = zacetnoStanje(
      [...LIGA_Z_URAMI, srecanje(7, 'E', 'F', 1, '2026-10-03T18:00:00', { uraVKolu: 0 })], [], URE)
    const eno = prestaviSrecanje(tri, 1, popravek, URE)
    expect(ureKolaZaIzpis(eno, 1, URE)).toEqual(['18:00', '19:30'])
    const datum = nastaviTerminKola(eno, 1, { datum: '2026-10-04', ura: '', ureKrogov: ['18:00', '19:30'] })
    expect([1, 2, 7].map((id) => najdi(datum, id).ura)).toEqual(['18:30', '18:00', '18:00'])
    /* Dve srečanji v krogu: večine ni, zato velja ura kroga iz drugih kol. */
    expect(ureKolaZaIzpis(prestaviSrecanje(zUrami(), 1, popravek, URE), 1, URE)).toEqual(['18:00', '19:30'])
    /* Nova ura kroga pa velja za vsa njegova srečanja. */
    const krog = nastaviTerminKola(eno, 1, { datum: '2026-10-04', ura: '', ureKrogov: ['17:00', '19:30'] })
    expect([1, 2, 7].map((id) => najdi(krog, id).ura)).toEqual(['17:00', '17:00', '17:00'])
  })

  it('brisanje datuma vzame tudi uro', () => {
    const stanje = nastaviTerminKola(brezUr(), 2, { datum: '', ura: '18:00', ureKrogov: [] })
    expect(stanje.kola[1]).toMatchObject({ datum: '', ura: '' })
  })
})

describe('dodana kola', () => {
  it('nadaljuje številke, predlaga datum po razmiku', () => {
    expect(predlogNovegaKola(brezUr(), 7)).toEqual({ datum: '2026-10-31', ura: '18:00' })
    expect(dodajKolo(brezUr(), '2026-10-31', '').kola.at(-1))
      .toEqual({ kolo: 5, datum: '2026-10-31', ura: '', dodano: true })
  })

  it('odstrani se samo zadnje, dodano in prazno', () => {
    const dve = dodajKolo(dodajKolo(brezUr(), '2026-10-31', ''), '2026-11-07', '')
    expect(smeOdstraniti(dve, 5)).toBe(false)
    expect(smeOdstraniti(dve, 6)).toBe(true)
    expect(smeOdstraniti(prestavi(dve, 5, 6), 6)).toBe(false)
    expect(smeOdstraniti(brezUr(), 4)).toBe(false)
    expect(odstraniKolo(dve, 6).kola).toHaveLength(5)
  })
})

describe('datumi vseh kol', () => {
  const vnos = { od: 2, datum: '2026-10-11', ura: '19:00', ureKrogov: ['17:00', '18:30'], razmik: 14 }

  it('od izbranega kola naprej, prestavljena srečanja in dodana kola ostanejo', () => {
    const stanje = napolniKola(dodajKolo(brezUr(), '2026-12-01', '18:00'), vnos, null)
    expect(datumi(stanje)).toEqual(['2026-10-03', '2026-10-11', '2026-10-25', '2026-11-08', '2026-12-01'])
    expect(stanje.kola.map((k) => k.ura)).toEqual(['18:00', '19:00', '19:00', '19:00', '18:00'])
    expect(najdi(stanje, 3)).toEqual(najdi(brezUr(), 3))
  })

  it('liga z urami: vsak krog svojo uro', () => {
    const stanje = napolniKola(zUrami(), { ...vnos, od: 1 }, URE)
    expect(stanje.srecanja.map((s) => s.ura)).toEqual(['17:00', '17:00', '18:30', '18:30', '17:00', '17:00'])
  })

  it('brisanje pusti dodano kolo in čakajoče srečanje', () => {
    const stanje = pobrisiDatume(prestavi(dodajKolo(brezUr(), '2026-12-01', '18:00'), 5, CAKA))
    expect(datumi(stanje)).toEqual(['', '', '', '', '2026-12-01'])
    expect(najdi(stanje, 3)).toMatchObject({ kolo: 4, datum: null, ura: '' })
    expect(najdi(stanje, 5).kolo).toBeNull()
  })
})

describe('seznam sprememb', () => {
  it('brez dejanj in po vrnitvi na staro je prazen', () => {
    expect(spremembe(brezUr(), brezUr(), null)).toEqual([])
    const tjaInNazaj = prestavi(prestavi(brezUr(), 5, 4), 5, 3)
    expect(spremembe(tjaInNazaj, brezUr(), null)).toEqual([])
    const uriTjaInNazaj = prestavi(prestavi(zUrami(), 5, 1, URE), 5, 2, URE)
    expect(spremembe(uriTjaInNazaj, zUrami(), URE)).toEqual([])
  })

  it('pove staro in novo za kolo, srečanje in razlog', () => {
    let stanje = nastaviTerminKola(brezUr(), 2, { datum: '2026-10-11', ura: '18:00', ureKrogov: [] })
    stanje = prestavi(stanje, 5, 4)
    stanje = prestavi(stanje, 3, 4, null, 'Drugo')
    stanje = dodajKolo(stanje, '2026-10-31', '')
    expect(spremembe(stanje, brezUr(), null).map(({ naslov, prej, zdaj }) => [naslov, prej, zdaj])).toEqual([
      ['2. kolo — vsa srečanja', 'sob 10. 10. · 18:00', 'ned 11. 10. · 18:00'],
      ['5. kolo — dodano', 'ga ni bilo', 'sob 31. 10.'],
      ['A – C', 'Dvorana', 'Drugo'],
      ['A – D', '3. kolo · sob 17. 10. · 18:00', '4. kolo · sob 24. 10. · 21:30'],
    ])
  })

  it('ura celega kroga je ena sprememba kola, ura enega srečanja pa sprememba srečanja', () => {
    const krog = nastaviTerminKola(zUrami(), 1, { datum: '2026-10-03', ura: '', ureKrogov: ['17:00', '19:30'] })
    const zaKrog = spremembe(krog, zUrami(), URE)
    expect(zaKrog.map((s) => [s.naslov, s.zdaj])).toEqual([['1. kolo — vsa srečanja', 'sob 3. 10. · 17:00, 19:30']])
    expect(razveljavi(krog, zUrami(), zaKrog[0], URE)).toEqual(zUrami())

    const eno = prestaviSrecanje(zUrami(), 2, { cilj: 1, dan: '', ura: '18:30', uraRocna: true, razlog: '' }, URE)
    expect(spremembe(eno, zUrami(), URE).map((s) => s.kljuc)).toEqual(['srecanje-2'])
  })

  it('razveljavljeno dodano kolo vrne srečanja in preštevilči poznejša', () => {
    let stanje = dodajKolo(dodajKolo(brezUr(), '2026-10-31', ''), '2026-11-07', '')
    stanje = prestavi(prestavi(stanje, 5, 5), 6, 6)
    const po = razveljavi(stanje, brezUr(), spremembe(stanje, brezUr(), null)[0], null)
    expect(po.kola.map((k) => [k.kolo, k.datum]).slice(4)).toEqual([[5, '2026-11-07']])
    expect(najdi(po, 5)).toEqual(najdi(brezUr(), 5))
    expect(najdi(po, 6).kolo).toBe(5)
  })

  it('srečanje se vrne v odstranjeno kolo skupaj s kolom', () => {
    const zacetno = zacetnoStanje(
      [...LIGA, srecanje(9, 'C', 'B', 5, '2026-10-31T18:00:00', { izvirnoKolo: 3 })],
      [{ kolo: 5, zacetek: '2026-10-31T18:00:00' }], null,
    )
    const stanje = odstraniKolo(prestavi(zacetno, 9, 3), 5)
    const seznam = spremembe(stanje, zacetno, null)
    expect(seznam.map((s) => s.vrsta)).toEqual(['odstranjeno-kolo', 'srecanje'])
    expect(razveljavi(stanje, zacetno, seznam[1], null)).toEqual(zacetno)
  })

  /* Seznam je obljuba, kaj se bo shranilo: karkoli je organizator naredil, mora
     razveljavitev vseh vrstic (v katerem koli redu) vrniti stanje ob odprtju. */
  it('razveljavitev vsega vrne stanje ob odprtju', () => {
    let seme = 7
    const nakljucno = (n: number) => {
      seme = (seme * 1103515245 + 12345) % 2147483648
      return Math.floor((seme / 2147483648) * n)
    }
    const dodatna = [{ kolo: 5, zacetek: '2026-10-31T18:00:00' }, { kolo: 6, zacetek: '2026-11-07T00:00:00' }]
    for (let poskus = 0; poskus < 400; poskus++) {
      const ure = poskus % 2 === 0 ? null : URE
      const zacetno = ure ? zUrami() : zacetnoStanje(LIGA, dodatna, null)
      let stanje = zacetno
      for (let i = 0; i < 8; i++) {
        const kolo = stanje.kola[nakljucno(stanje.kola.length)]
        const s = stanje.srecanja[nakljucno(stanje.srecanja.length)]
        switch (nakljucno(6)) {
          case 0: stanje = prestavi(stanje, s.id, nakljucno(5) === 0 ? CAKA : kolo.kolo, ure, 'r'); break
          case 1: stanje = nastaviTerminKola(stanje, kolo.kolo, {
            datum: `2026-12-1${nakljucno(9)}`, ura: ure ? '' : '19:00', ureKrogov: ure ? ['17:00', '18:45'] : [],
          }); break
          case 2: stanje = dodajKolo(stanje, `2027-01-1${nakljucno(9)}`, ''); break
          case 3: stanje = odstraniKolo(stanje, stanje.kola.length); break
          case 4: stanje = napolniKola(stanje, {
            od: 2, datum: '2026-11-01', ura: '20:00', ureKrogov: ['17:30', '19:00'], razmik: 7,
          }, ure); break
          default: stanje = zamakniKola(stanje, kolaZaZamik(stanje, kolo.kolo), 1)
        }
      }
      for (let i = 0; ; i++) {
        const seznam = spremembe(stanje, zacetno, ure)
        if (seznam.length === 0) break
        expect(i).toBeLessThan(60)
        stanje = razveljavi(stanje, zacetno, seznam[nakljucno(seznam.length)], ure)
      }
      expect(stanje).toEqual(zacetno)
    }
  })
})

describe('vnos za strežnik', () => {
  it('liga brez ur: kola, prestavljena in pravkar vrnjena srečanja', () => {
    const vnos = sestaviVnos(prestavi(prestavi(brezUr(), 5, 4, null, ' Dvorana '), 3, 2), brezUr(), null)
    expect(vnos.kola).toEqual([
      { kolo: 1, zacetek: '2026-10-03T18:00' }, { kolo: 2, zacetek: '2026-10-10T18:00' },
      { kolo: 3, zacetek: '2026-10-17T18:00' }, { kolo: 4, zacetek: '2026-10-24T18:00' },
    ])
    expect(vnos.srecanja).toEqual([
      { id: 3, zacetek: '2026-10-10T18:00', kolo: 2, razlog: undefined },
      { id: 5, zacetek: '2026-10-24T21:30', kolo: 4, razlog: 'Dvorana' },
    ])
    expect(vnos.dodatnaKola).toEqual([])
  })

  it('dodana kola so svoj seznam in se med koli ne ponovijo', () => {
    const vnos = sestaviVnos(dodajKolo(brezUr(), '2026-10-31', ''), brezUr(), null)
    expect(vnos.kola.map((k) => k.kolo)).toEqual([1, 2, 3, 4])
    expect(vnos.dodatnaKola).toEqual([{ kolo: 5, zacetek: '2026-10-31T00:00' }])
  })

  it('liga z urami našteje vsa srečanja z njihovimi urami', () => {
    const vnos = sestaviVnos(prestavi(zUrami(), 5, CAKA, URE), zUrami(), URE)
    expect(vnos.srecanja).toHaveLength(6)
    expect(vnos.srecanja?.[2]).toMatchObject({ id: 3, zacetek: '2026-10-03T19:30', kolo: 1 })
    expect(vnos.srecanja?.[4]).toEqual({ id: 5, zacetek: null, cakaNaTermin: true, razlog: '' })
  })

  it('brez datuma je termin prazen, brez ure polnoč', () => {
    const stanje = nastaviTerminKola(
      nastaviTerminKola(brezUr(), 2, { datum: '', ura: '', ureKrogov: [] }),
      3, { datum: '2026-10-17', ura: '', ureKrogov: [] },
    )
    expect(sestaviVnos(stanje, brezUr(), null).kola.slice(1, 3)).toEqual([
      { kolo: 2, zacetek: null }, { kolo: 3, zacetek: '2026-10-17T00:00' },
    ])
  })
})
