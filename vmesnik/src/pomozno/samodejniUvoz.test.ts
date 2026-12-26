import { describe, expect, it } from 'vitest'

import type { PorociloSamodejnegaUvoza } from '../api/tipi'
import { vrsticePorocila } from './samodejniUvoz'

function porocilo(spremembe: Partial<PorociloSamodejnegaUvoza>): PorociloSamodejnegaUvoza {
  return {
    zacetek: '2026-12-21T00:00:00', konec: '2026-12-21T00:03:00', poskus: false, izvedel: 'samodejno',
    poskusov: 1, napaka: null, lige: [], turnirji: [], opombe: [], zeJavljeno: [], ...spremembe,
  }
}

const LIGA = {
  idDogodka: 250, idLiga: 457, ime: '1. SNTL', napaka: null, cakajo: [], brezIzida: [], razlike: [], opombe: [],
  vpisana: [
    { idSrecanje: 7, ekipi: 'Alfa : Beta', izid: '4 : 1', zacetek: '2026-12-19T10:00:00', noviIgralci: ['Nov Igralec'] },
    { idSrecanje: 8, ekipi: 'Gama : Delta', izid: '0 : 4', zacetek: '2026-12-19T10:00:00', noviIgralci: [] },
  ],
}

describe('poročilo samodejnega uvoza', () => {
  it('prazno poročilo pove, da ni nič novega', () => {
    expect(vrsticePorocila(porocilo({}))).toEqual({ povzetek: 'Nič novega za uvoz.', dobro: true, sklopi: [] })
  })

  it('vpisana srečanja vodijo do zapisnika, novi igralci so svoj sklop', () => {
    const r = vrsticePorocila(porocilo({ lige: [LIGA] }))
    expect(r.povzetek).toBe('Vpisano: 2 srečanji.')
    expect(r.sklopi.map((s) => s.naslov)).toEqual(['Vpisana srečanja', 'Novi igralci v šifrantu'])
    expect(r.sklopi[0].vrstice[0]).toEqual({ kaj: 'Alfa : Beta  4 : 1', pripis: '1. SNTL', pot: '/srecanja/7' })
  })

  it('poskusni zagon ne trdi, da je kaj vpisano', () => {
    const r = vrsticePorocila(porocilo({
      poskus: true, lige: [LIGA],
      turnirji: [{ idDogodka: 260, ime: 'OT', datum: '2026-12-12', stanje: 'PRIPRAVLJEN', idTurnir: null, razlogi: [], noviIgralci: [] }],
    }))
    expect(r.povzetek).toBe('Za uvoz: 2 srečanji, 1 turnir.')
    expect(r.sklopi[0].vrstice[0].pot).toBeNull()
  })

  it('kar čaka na odločitev, je prvo in odprto', () => {
    const r = vrsticePorocila(porocilo({
      lige: [{ ...LIGA, cakajo: [{ kaj: 'Alfa : Gama', razlog: 'dva izida' }] }],
      turnirji: [{ idDogodka: 260, ime: 'OT', datum: '2026-12-12', stanje: 'CAKA_ADMINA', idTurnir: null, razlogi: ['Dvom.'], noviIgralci: [] }],
    }))
    expect(r.dobro).toBe(false)
    expect(r.povzetek).toBe('Vpisano: 2 srečanji. Čaka na odločitev: 2.')
    expect(r.sklopi[0]).toMatchObject({ naslov: 'Čaka na odločitev', odprt: true })
    expect(r.sklopi.slice(1).every((s) => !s.odprt)).toBe(true)
  })
})
