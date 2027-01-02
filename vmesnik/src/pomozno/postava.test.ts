import { describe, expect, it } from 'vitest'

import type { SrecanjePodrobnoDto } from '../api/tipi'
import { napakaPostave, veljavniPar, vnosPostave, zapisanaPostava } from './postava'

const podrobno = (d: Partial<SrecanjePodrobnoDto>) => ({
  pozicijeDomaci: ['A', 'B', 'C'], pozicijeGost: ['X', 'Y', 'Z'], izbiraDvojice: true, stVDvojici: 2,
  postave: [], tekme: [], ...d,
}) as unknown as SrecanjePodrobnoDto
const trije = { A: '1', B: '2', C: '3' }

describe('postava z ločenim parom', () => {
  it('par je lahko zunaj posamičnih mest', () => {
    const p = podrobno({})
    const domaci = { mesta: trije, par: ['4', '5'] as [string, string] }
    const gost = { mesta: { X: '6', Y: '7', Z: '8' }, par: ['6', '9'] as [string, string] }
    expect(napakaPostave(p, 'DOMACI', domaci)).toBeNull()
    const v = vnosPostave(p, domaci, gost)
    expect(v.parDomaci).toEqual([4, 5])
    expect(v.parGost).toEqual([6, 9])
    expect(v.mesta).toHaveLength(6)
  })

  it('brez izbranega para postava ni popolna, isti igralec dvakrat ni par', () => {
    const p = podrobno({})
    expect(napakaPostave(p, 'DOMACI', { mesta: trije, par: null })).toBe('nepopolna')
    expect(napakaPostave(p, 'DOMACI', { mesta: trije, par: ['1', ''] })).toBe('nepopolna')
    expect(napakaPostave(p, 'DOMACI', { mesta: trije, par: ['1', '1'] })).toBe('par')
  })

  it('kjer igrata oba, je par privzeto iz posamičnih mest, a se lahko zamenja', () => {
    const p = podrobno({ pozicijeDomaci: ['A', 'B'], izbiraDvojice: false })
    const mesta = { A: '1', B: '2' }
    expect(veljavniPar(p, 'DOMACI', { mesta, par: null })).toEqual(['1', '2'])
    expect(veljavniPar(p, 'DOMACI', { mesta, par: ['1', '9'] })).toEqual(['1', '9'])
  })

  it('format brez dvojic para ne pošlje', () => {
    const p = podrobno({ stVDvojici: 0, izbiraDvojice: false })
    const i = { mesta: trije, par: null }
    expect(napakaPostave(p, 'DOMACI', i)).toBeNull()
    expect(vnosPostave(p, i, { mesta: { X: '6', Y: '7', Z: '8' }, par: null }).parDomaci).toBeNull()
  })

  it('zapisan par zunaj mest pove tekma dvojic', () => {
    const postave = ['A', 'B', 'C'].map((pozicija, i) => ({ stran: 'DOMACI', pozicija, idIgralec: i + 1, vDvojici: i === 0 }))
    const tekme = [{ tip: 'DVOJICE', idDomaci: 1, idDomaci2: 9, idGost: 6, idGost2: 7 }]
    const p = podrobno({ postave, tekme } as unknown as Partial<SrecanjePodrobnoDto>)
    expect(zapisanaPostava(p, 'DOMACI')).toEqual({ mesta: trije, par: ['1', '9'] })
  })
})
