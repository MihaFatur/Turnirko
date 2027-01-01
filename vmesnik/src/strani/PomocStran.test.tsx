// @vitest-environment jsdom
/* Stran Pomoč ob zasuku telefona: postavitev se zamenja, video teče naprej. Okvir, ki bi ga
   React izrisal na novo, bi se zaprl sredi gledanja. Oznake so izmišljene. */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import type { Video } from '../pomoc/videi'
import { PomocStran } from './PomocStran'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

vi.mock('../pomoc/videi.json', async (izvirnik) => {
  const { default: podatki } = await izvirnik<{ default: { videi: Video[] } }>()
  return {
    default: {
      videi: podatki.videi.map((v) => ({ ...v, youtubeId: `preizkus-${String(v.stevilka).padStart(2, '0')}` })),
    },
  }
})
vi.mock('../pomozno/useBranjeListkov', () => ({ useBranjeListkovNaVoljo: () => false }))
vi.mock('../pomoc/PomocKontekst', () => ({
  usePomoc: () => ({ jeAdmin: false, namigiVklopljeni: true, nastaviNamige: () => {} }),
}))

let vsebnik: HTMLDivElement
let koren: Root
let lezece: boolean
const poslusalci = new Map<(dogodek: { matches: boolean }) => void, string>()

/* Telefon: pokončno 390 px (postavitev telefona), ležeče 844 px (postavitev namizja). */
const ujema = (poizvedba: string) => (poizvedba.includes('landscape') ? lezece : !lezece)

function zasukaj() {
  lezece = !lezece
  act(() => {
    for (const [obvesti, poizvedba] of [...poslusalci]) obvesti({ matches: ujema(poizvedba) })
  })
}

beforeEach(() => {
  lezece = false
  poslusalci.clear()
  vi.stubGlobal('matchMedia', (poizvedba: string) => ({
    matches: ujema(poizvedba),
    addEventListener: (_: string, f: (dogodek: { matches: boolean }) => void) => poslusalci.set(f, poizvedba),
    removeEventListener: (_: string, f: (dogodek: { matches: boolean }) => void) => poslusalci.delete(f),
  }))
  vi.stubGlobal('scrollTo', () => {})
  Element.prototype.scrollIntoView = () => {} // jsdom ga nima
  vsebnik = document.createElement('div')
  document.body.append(vsebnik)
  koren = createRoot(vsebnik)
})

afterEach(() => {
  act(() => koren.unmount())
  vsebnik.remove()
  vi.unstubAllGlobals()
})

it.each([
  ['vstopna stran', '/pomoc', '.video-naslovnica__gumb'],
  ['članek', '/pomoc/zreb', '.video-vrstica'],
])('%s: video po zasuku teče v istem okvirju in ostane na zaslonu', (_, pot, gumb) => {
  act(() =>
    koren.render(
      <MemoryRouter initialEntries={[pot]}>
        <Routes>
          <Route path="/pomoc" element={<PomocStran />} />
          <Route path="/pomoc/:clanek" element={<PomocStran />} />
        </Routes>
      </MemoryRouter>,
    ),
  )
  expect(vsebnik.querySelector('.pomoc-stran--telefon')).not.toBeNull()
  act(() => vsebnik.querySelector<HTMLElement>(gumb)!.click())
  const okvir = vsebnik.querySelector('iframe')!
  const pomik = vi.spyOn(okvir, 'scrollIntoView')

  zasukaj()
  expect(vsebnik.querySelector('.pomoc-stran--telefon')).toBeNull()
  expect(vsebnik.querySelector('.pomoc-stran__kazalo')).not.toBeNull()
  expect(vsebnik.querySelector('iframe')).toBe(okvir)
  expect(pomik).toHaveBeenCalledTimes(1)

  zasukaj()
  expect(vsebnik.querySelector('.pomoc-stran--telefon')).not.toBeNull()
  expect(vsebnik.querySelector('iframe')).toBe(okvir)
})
