import { describe, expect, it } from 'vitest'

import { natancnostDatuma, opisDatumaRojstva } from './datumRojstva'

describe('datum rojstva iz šifranta', () => {
  it('1. januar je znan letnik, ne datum', () => {
    expect(natancnostDatuma('2006-01-01', false)).toBe('SAMO_LETNIK')
    expect(opisDatumaRojstva('2006-01-01', 'SAMO_LETNIK')).toBe('samo letnik 2006')
  })

  it('1. 1. 1900 pomeni, da datuma ni', () => {
    expect(natancnostDatuma('1900-01-01', false)).toBe('NEZNAN')
    expect(natancnostDatuma(null, false)).toBe('NEZNAN')
    expect(opisDatumaRojstva(null, 'NEZNAN')).toBe('datum ni znan')
  })

  it('ugiban datum pove, da je priblizek', () => {
    expect(natancnostDatuma('2012-01-01', true)).toBe('UGIBAN')
    expect(opisDatumaRojstva('2012-01-01', 'UGIBAN')).toBe('ugiban letnik 2012')
    expect(opisDatumaRojstva('2012-06-15', 'UGIBAN')).toBe('15. 6. 2012 (ugiban)')
  })

  it('točen datum ostane datum', () => {
    expect(natancnostDatuma('2006-03-15', false)).toBe('TOCEN')
    expect(opisDatumaRojstva('2006-03-15', 'TOCEN')).toBe('15. 3. 2006')
  })
})
