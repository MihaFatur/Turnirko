import { describe, expect, it } from 'vitest'

import { mrezaSkupin } from '../dev/skupinePodatki'
import {
  besediloNapredovanja,
  celicaMatrike,
  claniSkupine,
  kolaSkupine,
  korakiKroga,
  krogClana,
  legaZareze,
  metaSkupine,
  opisSkupine,
  stanjeSkupine,
  steviloStolpcev,
  tekmeSkupine,
  uvodKroga,
  vrstaMesta,
  zakajKroga,
} from './skupine'

/* Podatki so prepis predloge (design_handoff_skupine_matrika/prototip/skupine-podatki.js),
   zato morajo besedila biti točno tista iz predloge. */
const podatki = mrezaSkupin(false)
const skupina = (oznaka: string) => {
  const dto = podatki.skupine.find((s) => s.oznaka === oznaka)!
  return { dto, tekme: tekmeSkupine(podatki, dto), clani: claniSkupine(dto, podatki.prijave, false) }
}

describe('stanje skupine', () => {
  it('končana, v teku in ni začeta', () => {
    expect(stanjeSkupine(skupina('A').tekme)).toEqual({ stanje: 'koncana', odigrane: 6, vse: 6 })
    expect(stanjeSkupine(skupina('D').tekme)).toEqual({ stanje: 'vteku', odigrane: 3, vse: 6 })
    expect(stanjeSkupine(skupina('E').tekme)).toEqual({ stanje: 'ni', odigrane: 0, vse: 3 })
  })

  it('meta in črta napredovanja', () => {
    const d = skupina('D')
    const stanje = stanjeSkupine(d.tekme)
    expect(metaSkupine(opisSkupine(d.dto, false), stanje, 2)).toBe('4 igralci · v teku 3/6 · napredujeta 2')
    expect(besediloNapredovanja(stanje, 2, false)).toBe('↑ Zdaj napredujeta · še 3 tekme')
    expect(besediloNapredovanja(stanjeSkupine(skupina('A').tekme), 2, false)).toBe('↑ Napredujeta v izločilni del')
    expect(besediloNapredovanja(stanje, 2, true)).toBe('↑ Zdaj napredujeta')
  })

  it('obarvanje mest: TOP nima napredovanja, nezačeta skupina ne vodi', () => {
    expect(vrstaMesta(1, 'koncana', 2)).toBe('napredoval')
    expect(vrstaMesta(2, 'vteku', 2)).toBe('vodi')
    expect(vrstaMesta(3, 'vteku', 2)).toBe('ostali')
    expect(vrstaMesta(1, 'ni', 2)).toBe('ostali')
    expect(vrstaMesta(1, 'koncana', undefined)).toBe('ostali')
  })
})

describe('člani in matrika', () => {
  it('imena, ratingi in lega v oklepaju', () => {
    const { clani } = skupina('A')
    expect(clani.map((c) => [c.priimek, c.kratko, c.ratingi[0], c.legaVKrogu])).toEqual([
      ['Kranjc', 'J. Kranjc', 1642, null],
      ['Zupan', 'M. Zupan', 1518, 'prvi'],
      ['Golob', 'A. Golob', 1490, 'vmesni'],
      ['Hribar', 'L. Hribar', 1544, 'zadnji'],
    ])
  })

  it('celica je izid z vidika vrstice', () => {
    const { tekme, clani } = skupina('A')
    const [kranjc, zupan, golob] = clani.map((c) => c.idPrijave)
    expect(celicaMatrike(tekme, zupan, golob)).toMatchObject({ vrsta: 'poraz', izid: '2:3' })
    expect(celicaMatrike(tekme, golob, zupan)).toMatchObject({ vrsta: 'zmaga', izid: '3:2' })
    expect(celicaMatrike(tekme, kranjc, kranjc)).toEqual({ vrsta: 'jaz' })
  })

  it('tekma v igri in neodigrana', () => {
    const { tekme, clani } = skupina('D')
    const [turk, , vidmar, kovacic] = clani.map((c) => c.idPrijave)
    expect(celicaMatrike(tekme, kovacic, vidmar)).toMatchObject({ vrsta: 'vigri', prvi: false })
    expect(celicaMatrike(tekme, turk, vidmar).vrsta).toBe('ni')
  })

  it('kola: stanje in prosti igralec', () => {
    const d = skupina('D')
    expect(kolaSkupine(d.tekme, d.clani).map((k) => k.stanje)).toEqual(['odigrano', 'vteku', 'caka'])
    const b = skupina('B')
    expect(kolaSkupine(b.tekme, b.clani).map((k) => k.prosti.map((c) => c.kratko))).toEqual([
      ['Ž. Abraham'],
      ['F. Golnar'],
      ['T. Ovsenik Eržen'],
    ])
  })
})

describe('okno izračuna kroga', () => {
  it('krog treh, odločijo nizi med njimi', () => {
    const { dto, clani } = skupina('A')
    const krog = krogClana(dto, clani[1].idPrijave)!
    expect(uvodKroga(krog, clani, false)).toBe(
      'Zupan, Golob in Hribar imajo v skupini po 1 zmago. Ker so izenačeni, štejejo samo tekme med njimi.',
    )
    expect(korakiKroga(krog, clani, false).map((k) => [k.st, k.merilo, k.vrsta, k.vrednosti.map((v) => v.vrednost)])).toEqual([
      [1, 'Zmage v skupini', 'izenaceno', ['1', '1', '1']],
      [2, 'Zmage med njimi', 'izenaceno', ['1', '1', '1']],
      [3, 'Razlika nizov med njimi', 'odloceno', ['+1', '0', '−1']],
      [4, 'Razlika točk med njimi', 'preskok', []],
    ])
    expect(zakajKroga(krog, clani, false)).toBe(
      'Hribar ima v celi skupini boljše nize kot Golob (6:8 proti 5:8), pa je vseeno 4. Krog razsodijo samo tekme med izenačenimi, ne cela skupina.',
    )
  })

  it('krog dveh, odloči medsebojna tekma; oklepaj odpre samo svoj krog', () => {
    const { dto, clani } = skupina('C')
    const prvi = krogClana(dto, clani[0].idPrijave)!
    const drugi = krogClana(dto, clani[3].idPrijave)!
    expect([prvi.odMesta, drugi.odMesta]).toEqual([1, 3])
    expect(uvodKroga(prvi, clani, false)).toBe('Kos in Žagar imata v skupini po 2 zmagi. Odloči njuna medsebojna tekma.')
    const koraki = korakiKroga(prvi, clani, false)
    expect(koraki[1]).toMatchObject({ merilo: 'Medsebojna tekma', vrsta: 'odloceno' })
    expect(koraki[1].vrednosti).toEqual([
      { ime: 'Kos', vrednost: '3', pod: 'zmaga' },
      { ime: 'Žagar', vrednost: '2', pod: 'poraz' },
    ])
    expect(koraki[2]).toMatchObject({ merilo: 'Razlika nizov med njima', vrsta: 'preskok' })
    expect(zakajKroga(prvi, clani, false)).toBe(
      'Žagar ima v celi skupini boljše nize (8:4 proti 7:6), a pri enakem številu zmag odloči medsebojna tekma.',
    )
    expect(zakajKroga(drugi, clani, false)).toBe(
      'Mlakar ima v celi skupini boljše nize (5:7 proti 4:7), a pri enakem številu zmag odloči medsebojna tekma.',
    )
  })
})

describe('mreža ploščic', () => {
  it('stolpci iz širine vsebnika', () => {
    expect(steviloStolpcev(1120)).toBe(3)
    expect(steviloStolpcev(837)).toBe(2)
    expect(steviloStolpcev(500)).toBe(1)
  })

  it('zareza pri treh stolpcih je izraz iz predloge', () => {
    expect(legaZareze(0, 3)).toBe('calc(16.667% + -14.3px)')
    expect(legaZareze(1, 3)).toBe('calc(50.000% + -9.0px)')
    expect(legaZareze(2, 3)).toBe('calc(83.333% + -3.7px)')
  })
})
