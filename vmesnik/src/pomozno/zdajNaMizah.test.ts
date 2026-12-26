import { describe, expect, it } from 'vitest'

import type { TekmaVZivoDto } from '../api/tipi'
import { DVORANA, TEKME, tekma } from '../dev/zdajNaMizahPodatki'
import { besedeIskanja } from './iskanje'
import {
  casKlica,
  deliPriimka,
  igraNaMizi,
  imeNaVelikiMizi,
  napisMize,
  odgovorIskanja,
  opisMize,
  opombaMize,
  povzetekMiz,
  sosednjaTekma,
  stevilkeMiz,
  vrstaPrazneMize,
  vrstaTekme,
} from './zdajNaMizah'

const naMizi = (miza: number) => TEKME.find((t) => t.miza === miza)!
const vIgri = (polja: Partial<TekmaVZivoDto> = {}) =>
  tekma(1, 'Luka Vrhovnik', 'Jan Zupan', 'Člani', 'Skupina 3', [], [1, 0], 1, polja)
const poklicana = (minutOdKlica: number | null) =>
  vIgri({ igraSe: false, tocke: null, servis: null, minutOdKlica })
const veckrat = (n: number, t: TekmaVZivoDto) => Array.from({ length: n }, () => t)

describe('vrsta tekme', () => {
  it('poklicana je zelena samo prvih pet minut', () => {
    expect(vrstaTekme(poklicana(0))).toBe('POKLICANA')
    expect(vrstaTekme(poklicana(4))).toBe('POKLICANA')
    expect(vrstaTekme(poklicana(5))).toBe('BREZ_IZIDA')
  })

  it('brez časa klica igralcev ne kliče na mizo', () => {
    expect(vrstaTekme(poklicana(null))).toBe('BREZ_IZIDA')
  })

  it('srečanje brez vpisane postave je poklicano, čeprav že ima dobljene tekme', () => {
    const srecanje = { ...naMizi(11), igraSe: false }
    expect(vrstaTekme({ ...srecanje, minutOdKlica: 2 })).toBe('POKLICANA')
    expect(vrstaTekme({ ...srecanje, minutOdKlica: 20 })).toBe('BREZ_IZIDA')
  })

  it('v igri: srečanje, štetje točk ali samo nizi, tudi takoj po klicu', () => {
    expect(vrstaTekme(naMizi(11))).toBe('EKIPNO')
    expect(vrstaTekme({ ...naMizi(1), minutOdKlica: 1 })).toBe('TOCKE')
    expect(vrstaTekme(naMizi(9))).toBe('NIZI')
  })
})

describe('povzetek', () => {
  it.each([
    [1, '1 tekma v igri'],
    [2, '2 tekmi v igri'],
    [3, '3 tekme v igri'],
    [5, '5 tekem v igri'],
    [101, '101 tekma v igri'],
  ])('%i v igri', (n, pricakovan) => {
    expect(povzetekMiz(veckrat(n, vIgri()))).toBe(pricakovan)
  })

  it.each([
    [1, '1 poklicana'],
    [2, '2 poklicani'],
    [3, '3 poklicane'],
    [5, '5 poklicanih'],
    [101, '101 poklicana'],
  ])('%i poklicanih', (n, pricakovan) => {
    expect(povzetekMiz(veckrat(n, poklicana(1)))).toBe(pricakovan)
  })

  it('tekma brez izida se igra, srečanje na dveh mizah je ena tekma', () => {
    expect(povzetekMiz(TEKME)).toBe('12 tekem v igri, 2 poklicani')
    expect(povzetekMiz([poklicana(18), naMizi(11), poklicana(1)])).toBe('2 tekmi v igri, 1 poklicana')
  })
})

describe('mize', () => {
  it('po številkah; brez znane dvorane samo mize s tekmami', () => {
    expect(stevilkeMiz(DVORANA, TEKME)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1))
    const samoTekme = [1, 2, 4, 5, 6, 8, 9, 11, 12, 13, 14, 16, 17, 19, 20]
    expect(stevilkeMiz(null, TEKME)).toEqual(samoTekme)
    expect(stevilkeMiz({ ...DVORANA, steviloMiz: null }, TEKME)).toEqual(samoTekme)
  })

  it('miza s tekmo zunaj vpisanega števila miz ostane', () => {
    expect(stevilkeMiz({ ...DVORANA, steviloMiz: 2 }, [naMizi(4)])).toEqual([1, 2, 4])
  })

  it('prazna miza: izklopljena pred zasedeno drugje, sicer prosta', () => {
    const dvorana = { ...DVORANA, zasedeneDrugje: [10, 15] }
    expect(vrstaPrazneMize(dvorana, 10)).toBe('izklopljena')
    expect(vrstaPrazneMize(dvorana, 15)).toBe('drugje')
    expect(vrstaPrazneMize(dvorana, 3)).toBe('prosta')
  })

  it('srečanje na dveh mizah: vsaka kaže svojo tekmo, napis je skupen', () => {
    const srecanje = naMizi(11)
    expect(igraNaMizi(srecanje, 11)?.ime1).toBe('Krajnc')
    expect(igraNaMizi(srecanje, 12)?.ime1).toBe('Turk')
    expect(napisMize(srecanje)).toBe('Mizi 11 in 12')
    expect(napisMize(naMizi(1))).toBe('Miza 1')
  })

  it('srečanje brez tekme na drugi mizi', () => {
    const srecanje = { ...naMizi(11), igre: naMizi(11).igre!.slice(0, 1) }
    expect(igraNaMizi(srecanje, 11)?.ime1).toBe('Krajnc')
    expect(igraNaMizi(srecanje, 12)).toBeNull()
    expect(igraNaMizi(naMizi(1), 1)).toBeNull()
  })

  it('sosednja tekma po številki mize, v krogu', () => {
    const premesane = [naMizi(9), naMizi(1), naMizi(11)]
    const miza = (od: number, za: 1 | -1) => sosednjaTekma(premesane, naMizi(od).idTekme, za).miza
    expect(miza(1, 1)).toBe(9)
    expect(miza(11, 1)).toBe(1)
    expect(miza(1, -1)).toBe(11)
  })
})

describe('napisi', () => {
  it('ob številki mize', () => {
    expect(opombaMize(poklicana(1))).toBe('na mizo!')
    expect(opombaMize(poklicana(9))).toBe('brez izida')
    expect(opombaMize(naMizi(11))).toBe('ekipno 2 : 1')
    expect(opombaMize(naMizi(1))).toBe('nizi 2 : 1')
    expect(opombaMize(naMizi(9))).toBe('nizi 1 : 1')
  })

  it('celo stanje za bralnik zaslona', () => {
    expect(opisMize(naMizi(1))).toBe('Miza 1, Luka Vrhovnik proti Jan Zupan, nizi 2 proti 1, točke 6 proti 4')
    expect(opisMize(naMizi(9))).toBe('Miza 9, Aljaž Sever proti Miha Jereb, nizi 1 proti 1')
    expect(opisMize(naMizi(11))).toBe('Mizi 11 in 12, NTK Savinja proti ŠD Ptuj, dobljene tekme 2 proti 1')
    expect(opisMize(naMizi(16))).toBe('Miza 16, Leon Majcen proti Oskar Rems, poklicana')
    expect(opisMize(poklicana(9))).toBe('Miza 1, Luka Vrhovnik proti Jan Zupan, brez izida v živo')
  })

  it('čas klica', () => {
    expect(casKlica(poklicana(0))).toEqual({ oznaka: 'Poklicana', vrednost: 'pravkar' })
    expect(casKlica(poklicana(18))).toEqual({ oznaka: 'Poklicana pred', vrednost: '18 min' })
    expect(casKlica(poklicana(null))).toBeNull()
  })
})

describe('imena', () => {
  it('priimka dvojice, z in brez presledkov', () => {
    expect(deliPriimka('Kokalj/Logar')).toEqual(['Kokalj', 'Logar'])
    expect(deliPriimka('Kokalj / Logar')).toEqual(['Kokalj', 'Logar'])
    expect(deliPriimka('Vrhovnik')).toEqual(['Vrhovnik'])
  })

  it('osebno ime samo pri posameznikih', () => {
    expect(imeNaVelikiMizi(naMizi(1), 1)).toEqual({ ime: 'Luka', priimek: 'Vrhovnik', dolg: false })
    expect(imeNaVelikiMizi(naMizi(14), 2)).toEqual({ ime: null, priimek: 'Rebec / Fras', dolg: true })
    expect(imeNaVelikiMizi(naMizi(11), 2)).toEqual({ ime: null, priimek: 'ŠD Ptuj', dolg: false })
  })

  it('priimek, daljši od 11 znakov, dobi manjšo pisavo', () => {
    const t = vIgri({ ime1: 'Ana Podgoršek-X', priimek1: 'Podgoršek-X', ime2: 'Eva Podgoršek-Xy', priimek2: 'Podgoršek-Xy' })
    expect(imeNaVelikiMizi(t, 1).dolg).toBe(false)
    expect(imeNaVelikiMizi(t, 2).dolg).toBe(true)
  })
})

describe('iskanje igralca', () => {
  const odgovor = (iskanje: string) => odgovorIskanja(TEKME, besedeIskanja(iskanje))

  it('do trije zadetki povedo mizo', () => {
    expect(odgovor('zupan')).toBe('Luka Vrhovnik – Jan Zupan: miza 1')
    expect(odgovor('luka')).toBe(
      'Luka Vrhovnik – Jan Zupan: miza 1, Luka Kokalj / Jan Logar – Tine Rebec / Vid Fras: miza 14',
    )
  })

  it('najde igralca srečanja, ki zdaj igra', () => {
    expect(odgovor('krajnc')).toBe('NTK Savinja – ŠD Ptuj: mizi 11 in 12')
  })

  it('več zadetkov samo prešteje', () => {
    expect(odgovor('ja')).toBe('6 zadetkov')
  })

  it('brez zadetka in brez iskanja', () => {
    expect(odgovor('novak')).toBe('Tega igralca zdaj ni na nobeni mizi.')
    expect(odgovor('  ')).toBe('')
  })
})
