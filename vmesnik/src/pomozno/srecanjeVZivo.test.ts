import { describe, expect, it } from 'vitest'

import type { SrecanjeVZivoDto, TekmaSrecanjaDto, TekmaSrecanjaVZivoDto } from '../api/tipi'
import { jeVpisana, mizeSrecanja, nizniZapis, potekSrecanja, stanjeZTablice, zTablice } from './srecanjeVZivo'

const tekma = (d: Partial<TekmaSrecanjaVZivoDto>): TekmaSrecanjaVZivoDto => ({
  id: 1, zaporedje: 1, oznaka: 'A-X', dvojice: false, ime1: 'Ana Novak', ime2: 'Bor Kos', stanje: 'CAKA',
  nizi1: 0, nizi2: 0, nizi: [], tocke: null, servis: null, uradna: false, izid: null, zmagovalec: null, miza: null, ...d,
})
const srecanje = (tekme: TekmaSrecanjaVZivoDto[], miza1: number | null = 3): SrecanjeVZivoDto => ({
  idVecer: 1, idSrecanja: 7, kolo: 1, ekipa1: 'Muta', ekipa2: 'Ravne', idEkipa1: 1, idEkipa2: 2, dobljene1: 0,
  dobljene2: 0, miza1, miza2: miza1 === null ? null : miza1 + 1, uradno: false, tekme,
})
const uradna = (status: string) => ({ id: 1, status }) as TekmaSrecanjaDto

describe('srečanje na tablicah', () => {
  it('uradni izid ima prednost pred zapisom s tablice', () => {
    const s = srecanje([tekma({ stanje: 'KONCANA', nizi1: 3 })])
    expect(zTablice(uradna('CAKA'), s)?.nizi1).toBe(3)
    expect(zTablice(uradna('KONCANA'), s)).toBeNull()
    expect(zTablice(uradna('CAKA'), null)).toBeNull()
  })

  it('tekma, ki čaka, nima izida', () => {
    expect(jeVpisana(tekma({}))).toBe(false)
    expect(jeVpisana(tekma({ stanje: 'IGRA' }))).toBe(true)
  })

  it('napis pove, kje se tekma igra oziroma da še ni potrjena', () => {
    expect(stanjeZTablice(tekma({ stanje: 'IGRA', miza: 9 }))).toBe('Miza 9')
    expect(stanjeZTablice(tekma({ stanje: 'IGRA' }))).toBe('Se igra')
    expect(stanjeZTablice(tekma({ stanje: 'KONCANA' }))).toBe('Ni potrjeno')
    expect(stanjeZTablice(tekma({ stanje: 'KONCANA', uradna: true }))).toBe('Končana')
  })

  it('nizom sledi niz, ki se igra', () => {
    const nizi = [{ tocke1: 11, tocke2: 5 }]
    expect(nizniZapis(tekma({ nizi, tocke: { tocke1: 4, tocke2: 3 } }))).toEqual(['11:5', '4:3'])
  })

  it('potek pove tekme v igri, sicer koliko jih je končanih', () => {
    const igra = tekma({ id: 2, stanje: 'IGRA', nizi1: 1, tocke: { tocke1: 4, tocke2: 3 } })
    expect(potekSrecanja(srecanje([tekma({ stanje: 'KONCANA' }), igra]))).toEqual(['A-X Ana Novak – Bor Kos 1 : 0 · 4 : 3'])
    expect(potekSrecanja(srecanje([tekma({ stanje: 'KONCANA' }), tekma({ id: 2 })]))).toEqual(['1 od 2 tekem'])
  })

  it('mizi para', () => {
    expect(mizeSrecanja(srecanje([]))).toBe('3 + 4')
    expect(mizeSrecanja(srecanje([], null))).toBeNull()
  })
})
