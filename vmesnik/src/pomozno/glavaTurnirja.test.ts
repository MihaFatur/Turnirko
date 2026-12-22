/* Pravila glavnega gumba strani turnirja (DESIGN.md 4f): prvo, ki velja, odloči. */
import { describe, expect, it } from 'vitest'

import type { DogodekDto, StatusTekmovanja } from '../api/tipi'
import { dejanjaGlaveTurnirja } from './glavaTurnirja'

type Dogodek = Pick<DogodekDto, 'status' | 'dejanskiStatus'>

const d = (status: StatusTekmovanja, dejanskiStatus: StatusTekmovanja = status): Dogodek => ({
  status,
  dejanskiStatus,
})

/* Kot v TurnirStran: turnir se zaključi, ko so zaključeni vsi dogodki. */
function dejanja(dogodki: Dogodek[] | undefined, seUreja = true) {
  return dejanjaGlaveTurnirja({
    seUreja,
    dogodki,
    vsiDogodkiZakljuceni:
      (dogodki?.length ?? 0) > 0 && dogodki!.every((x) => x.status === 'ZAKLJUCEN'),
  })
}

const BREZ = { faza: 'BREZ', glavno: null, druga: [] }

describe('dejanjaGlaveTurnirja', () => {
  it('1: kdor ne ureja (gost, uvožen, zaključen), nima dejanj v nobenem stanju', () => {
    for (const dogodki of [undefined, [], [d('PRIPRAVA')], [d('V_TEKU')], [d('ZAKLJUCEN')]]) {
      expect(dejanja(dogodki, false)).toEqual(BREZ)
    }
  })

  it('2: dokler dogodki niso naloženi, ni začasnega gumba', () => {
    expect(dejanja(undefined)).toEqual(BREZ)
  })

  it('3: prazen turnir ponudi samo nov dogodek', () => {
    expect(dejanja([])).toEqual({ faza: 'PRAZEN', glavno: 'NOV_DOGODEK', druga: [] })
  })

  it('4: vsi dogodki zaključeni', () => {
    expect(dejanja([d('ZAKLJUCEN'), d('ZAKLJUCEN')])).toEqual({
      faza: 'KONEC',
      glavno: 'ZAKLJUCI',
      druga: ['MIZE', 'NOV_DOGODEK'],
    })
  })

  it('5: vsaj en dogodek v teku, tudi ob zaključenih in neizžrebanih', () => {
    expect(dejanja([d('ZAKLJUCEN'), d('PRIPRAVA'), d('V_TEKU')])).toEqual({
      faza: 'IGRA',
      glavno: 'MIZE',
      druga: ['NOV_DOGODEK'],
    })
  })

  it('5: žreb pred datumom turnirja šteje, čeprav je prikazni status še priprava', () => {
    expect(dejanja([d('PRIPRAVA', 'V_TEKU')])).toMatchObject({ faza: 'IGRA', glavno: 'MIZE' })
  })

  it('6: neizžreban turnir', () => {
    expect(dejanja([d('PRIPRAVA')])).toEqual({
      faza: 'PRIPRAVA',
      glavno: 'NOV_DOGODEK',
      druga: ['MIZE'],
    })
  })

  it('6: en dogodek zaključen, drugi v pripravi', () => {
    expect(dejanja([d('ZAKLJUCEN'), d('PRIPRAVA')])).toMatchObject({
      faza: 'PRIPRAVA',
      glavno: 'NOV_DOGODEK',
    })
  })
})
