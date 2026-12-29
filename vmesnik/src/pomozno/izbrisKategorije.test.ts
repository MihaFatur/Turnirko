/* Vprašanje pred izbrisom kategorije: število prijavljenih in sklanjanje. */
import { describe, expect, it } from 'vitest'

import type { Disciplina } from '../api/tipi'
import { prijava } from '../testi/tovarna'
import { vprasanjeIzbrisaKategorije } from './izbrisKategorije'

const kategorija = (disciplina: Disciplina = 'POSAMICNO') => ({ ime: 'Ženske U15', disciplina })
const prijave = (n: number) => Array.from({ length: n }, (_, i) => prijava(i + 1))
const ekipa = (id: number, kader: string[]) => prijava(id, { idIgralca: null, idEkipa: id, kader })

describe('vprasanjeIzbrisaKategorije', () => {
  it('prazna kategorija: brez števila in brez besede o prijavah', () => {
    expect(vprasanjeIzbrisaKategorije(kategorija(), [])).toBe(
      'V kategoriji »Ženske U15« ni prijavljenih igralcev. Izbrisa ni mogoče razveljaviti.'
        + ' Izbrišem kategorijo?',
    )
  })

  it.each([
    [1, 'je prijavljen 1 igralec'],
    [2, 'sta prijavljena 2 igralca'],
    [3, 'so prijavljeni 3 igralci'],
    [5, 'je prijavljenih 5 igralcev'],
    [24, 'je prijavljenih 24 igralcev'],
  ])('%i prijavljenih', (n, stevilo) => {
    expect(vprasanjeIzbrisaKategorije(kategorija(), prijave(n))).toBe(
      `V kategoriji »Ženske U15« ${stevilo}. Izbris odstrani tudi prijave in ga ni mogoče`
        + ' razveljaviti. Izbrišem kategorijo?',
    )
  })

  it('odjavljeni ne štejejo', () => {
    const odjavljen = prijava(9, { status: 'ODJAVLJEN' })
    expect(vprasanjeIzbrisaKategorije(kategorija(), [odjavljen])).toContain('ni prijavljenih igralcev')
    expect(vprasanjeIzbrisaKategorije(kategorija(), [...prijave(2), odjavljen])).toContain(
      'sta prijavljena 2 igralca',
    )
  })

  it('par sta dva igralca, igralec brez soigralca eden', () => {
    const par = prijava(1, { idIgralca2: 7, polnoIme2: 'Igralec 7' })
    expect(vprasanjeIzbrisaKategorije(kategorija('DVOJICE'), [par, prijava(2)])).toContain(
      'so prijavljeni 3 igralci',
    )
  })

  it.each([
    [[], 'ni prijavljenih ekip. Izbrisa ni mogoče'],
    [[ekipa(1, [])], 'je prijavljena 1 ekipa. Izbris odstrani tudi ekipe s kadri'],
    [[ekipa(1, ['Novak'])], 'je prijavljena 1 ekipa, v kadru pa je 1 igralec.'],
    [[ekipa(1, ['Novak', 'Kos']), ekipa(2, [])], 'sta prijavljeni 2 ekipi, v kadrih pa sta 2 igralca.'],
    [
      [ekipa(1, ['Novak', 'Kos', 'Zajc']), ekipa(2, ['Hribar', 'Oblak', 'Rus']), ekipa(3, ['Mlakar'])],
      'so prijavljene 3 ekipe, v kadrih pa je 7 igralcev.',
    ],
  ])('ekipe in igralci v kadrih', (vse, pricakovano) => {
    expect(vprasanjeIzbrisaKategorije(kategorija('EKIPNO'), vse)).toContain(pricakovano)
  })
})
