import { describe, expect, it } from 'vitest'

import type { LestvicaIgralcaDto } from '../api/tipi'
import {
  imeKategorije,
  izNaslova,
  izShrambe,
  odprtaLestvica,
  vKategoriji,
  vNaslov,
  vShrambo,
  vrsticeLestvice,
} from './lestvica'

let zadnjiId = 0
function igralec(podatki: Partial<LestvicaIgralcaDto> = {}): LestvicaIgralcaDto {
  zadnjiId += 1
  return {
    idIgralca: zadnjiId, ime: 'Jan', priimek: 'Novak', polnoIme: 'Jan Novak',
    klub: null, idKluba: null, rating: 1000, odigrane: 10, zmage: 5, porazi: 5,
    premik: null, spremembaRatinga: 0, spol: 'MOSKI', starostniPas: 'CLANI',
    potekRatinga: [], idjiLig: [], rekreativec: false, ...podatki,
  }
}

describe('kategorije so vgnezdene', () => {
  it('U13 je tudi v U15 in med člani, v U11 pa ne', () => {
    const u13 = igralec({ starostniPas: 'U13' })
    expect(vKategoriji(u13, 'U15')).toBe(true)
    expect(vKategoriji(u13, 'CLANI')).toBe(true)
    expect(vKategoriji(u13, 'U11')).toBe(false)
  })

  it('rekreativec je samo med rekreativci, čeprav je mlad', () => {
    const r = igralec({ starostniPas: 'U15', rekreativec: true })
    expect(vKategoriji(r, 'REKREATIVCI')).toBe(true)
    expect(vKategoriji(r, 'U15')).toBe(false)
    expect(vKategoriji(r, 'CLANI')).toBe(false)
  })

  it('veteran in igralec brez letnice sta samo med člani', () => {
    for (const starostniPas of ['VETERANI', null] as const) {
      expect(vKategoriji(igralec({ starostniPas }), 'CLANI')).toBe(true)
      expect(vKategoriji(igralec({ starostniPas }), 'U21')).toBe(false)
    }
  })
})

describe('katera lestvica se odpre', () => {
  const kadetinja = igralec({ spol: 'ZENSKI', starostniPas: 'U15' })

  it('prijavljen igralec dobi svojo, tudi če je na napravi shranjena druga', () => {
    expect(odprtaLestvica({}, kadetinja, { spol: 'MOSKI', kategorija: 'U11' })).toEqual({
      spol: 'ZENSKI', kategorija: 'U15',
    })
  })

  it('deljena povezava premaga vse, manjkajoči del je privzet', () => {
    expect(odprtaLestvica({ kategorija: 'U19' }, kadetinja, { spol: 'ZENSKI' })).toEqual({
      spol: 'MOSKI', kategorija: 'U19',
    })
  })

  it('gost dobi zadnjo izbiro, prvič pa člane', () => {
    expect(odprtaLestvica({}, undefined, { spol: 'ZENSKI', kategorija: 'U13' })).toEqual({
      spol: 'ZENSKI', kategorija: 'U13',
    })
    expect(odprtaLestvica({}, undefined, {})).toEqual({ spol: 'MOSKI', kategorija: 'CLANI' })
  })

  it('veteran in rekreativec dobita svojo lestvico', () => {
    expect(odprtaLestvica({}, igralec({ starostniPas: 'VETERANI' }), {}).kategorija).toBe('CLANI')
    expect(odprtaLestvica({}, igralec({ rekreativec: true }), {}).kategorija).toBe('REKREATIVCI')
  })
})

describe('naslov in shramba', () => {
  it('zapis se prebere nazaj', () => {
    const izbira = { spol: 'ZENSKI', kategorija: 'U15' } as const
    expect(izNaslova(new URLSearchParams(vNaslov(izbira)))).toEqual(izbira)
    expect(izShrambe(vShrambo(izbira))).toEqual(izbira)
  })

  it('neznane vrednosti ne pokvarijo strani', () => {
    expect(izNaslova(new URLSearchParams('spol=x&kategorija=u99'))).toEqual({})
    expect(izShrambe('{pokvarjeno')).toEqual({})
    expect(izShrambe(null)).toEqual({})
  })
})

describe('mesta in premik v kategoriji', () => {
  it('v U15 šteje samo vrstnike in ne premika med člani', () => {
    const a = igralec({ starostniPas: 'U15', rating: 1300, spremembaRatinga: 10, premik: 1 })
    const odrasel = igralec({ rating: 1280, spremembaRatinga: -40 })
    const b = igralec({ starostniPas: 'U13', rating: 1255, spremembaRatinga: 63, premik: 6 })
    const c = igralec({ starostniPas: 'U15', rating: 1240, spremembaRatinga: 5, premik: -2 })
    const v = vrsticeLestvice([a, odrasel, b, c], { spol: 'MOSKI', kategorija: 'U15' })
    expect(v.map((x) => [x.igralec.idIgralca, x.mesto, x.premik])).toEqual([
      [a.idIgralca, 1, 0], [b.idIgralca, 2, 1], [c.idIgralca, 3, -1],
    ])
  })

  it('med člani in rekreativci obdrži premik strežnika', () => {
    const v = vrsticeLestvice([igralec({ premik: 6 })], { spol: 'MOSKI', kategorija: 'CLANI' })
    expect(v[0].premik).toBe(6)
  })

  it('kdor pred mesecem še ni imel ratinga, premika nima', () => {
    const nov = igralec({ starostniPas: 'U11', spremembaRatinga: null })
    expect(vrsticeLestvice([nov], { spol: 'MOSKI', kategorija: 'U11' })[0].premik).toBeNull()
  })

  it('izenačenje pred mesecem ne naredi premika', () => {
    const a = igralec({ starostniPas: 'U11', rating: 900 })
    const b = igralec({ starostniPas: 'U11', rating: 900 })
    const v = vrsticeLestvice([a, b], { spol: 'MOSKI', kategorija: 'U11' })
    expect(v.map((x) => x.premik)).toEqual([0, 0])
  })
})

it('imena kategorij sledijo spolu', () => {
  expect(imeKategorije('CLANI', 'ZENSKI')).toBe('Članice')
  expect(imeKategorije('REKREATIVCI', 'ZENSKI')).toBe('Rekreativke')
  expect(imeKategorije('REKREATIVCI', 'ZENSKI', true)).toBe('Rekr.')
  expect(imeKategorije('U15', 'ZENSKI')).toBe('U15')
})
