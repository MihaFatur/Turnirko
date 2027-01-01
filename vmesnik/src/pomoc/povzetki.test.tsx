// @vitest-environment jsdom
/* Povzetek članka (`kratko`) nosi iste oznake kot vsebina: **krepko** in [besedilo](cilj).
   Na seznamih strani Pomoč je golo besedilo, ker je vrstica že sama povezava, v predalu ga
   izriše Besedilo. Surova oznaka ne sme priti na zaslon nikjer. */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'

import { PomocStran } from '../strani/PomocStran'
import { PredalPomoci } from './PredalPomoci'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

vi.mock('../pomozno/useBranjeListkov', () => ({ useBranjeListkovNaVoljo: () => false }))
vi.mock('./PomocKontekst', () => ({
  usePomoc: () => ({ jeAdmin: true, namigiVklopljeni: true, predal: [{ clanek: 'mize' }] }),
}))
vi.stubGlobal('matchMedia', () => ({
  matches: false,
  addEventListener: () => {},
  removeEventListener: () => {},
}))

const SUROVA_OZNAKA = /\*\*|\]\(/

it.each([
  ['seznami strani Pomoč', <PomocStran />, '.pomoc-vodici__vrstica, .pomoc-clanki__vrstica', 50],
  ['predal', <PredalPomoci />, '.pomoc-predal .pomoc-uvod', 1],
])('%s: povzetek je brez surovih oznak in brez povezave v povezavi', (_, stran, izbirnik, vsaj) => {
  const vsebnik = document.createElement('div')
  document.body.append(vsebnik)
  const koren = createRoot(vsebnik)
  act(() => koren.render(<MemoryRouter>{stran}</MemoryRouter>))
  const povzetki = [...document.querySelectorAll(izbirnik)]
  expect(povzetki.length).toBeGreaterThanOrEqual(vsaj)
  expect(povzetki.map((p) => p.textContent).filter((b) => SUROVA_OZNAKA.test(b!))).toEqual([])
  expect(povzetki.filter((p) => p.matches('a') && p.querySelector('a'))).toEqual([])
  act(() => koren.unmount())
  vsebnik.remove()
})
