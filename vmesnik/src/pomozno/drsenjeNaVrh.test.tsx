// @vitest-environment jsdom
import { act, useEffect } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, type NavigateFunction, Route, Routes, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useDrsenjeNaVrh } from './drsenjeNaVrh'

/* React brez tega opozarja, da posodobitve v testu niso ovite v act(). */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let vsebnik: HTMLDivElement
let koren: Root
let pojdi: NavigateFunction
const zaporedje: string[] = []

/* Stran s sidrom: cilj poišče sama v svojem učinku (kot razlaga ratinga). */
function Razlaga() {
  useEffect(() => {
    zaporedje.push('sidro')
  }, [])
  return null
}

function Vmesnik() {
  useDrsenjeNaVrh()
  pojdi = useNavigate()
  return (
    <Routes>
      <Route path="/o-ratingu" element={<Razlaga />} />
      <Route path="*" element={null} />
    </Routes>
  )
}

const odpri = (pot: string, moznosti?: { replace: boolean }) =>
  act(async () => {
    await pojdi(pot, moznosti)
  })

beforeEach(async () => {
  zaporedje.length = 0
  vi.spyOn(window, 'scrollTo').mockImplementation(() => void zaporedje.push('vrh'))
  vsebnik = document.createElement('div')
  koren = createRoot(vsebnik)
  await act(async () =>
    koren.render(
      <MemoryRouter initialEntries={['/lige/1']}>
        <Vmesnik />
      </MemoryRouter>,
    ),
  )
})

afterEach(() => {
  act(() => koren.unmount())
  vi.restoreAllMocks()
})

describe('useDrsenjeNaVrh', () => {
  /* Ob osvežitvi mesto vrne brskalnik. */
  it('ob prvem izrisu drsenja ne premakne', () => {
    expect(zaporedje).toEqual([])
  })

  it('nova stran se odpre na vrhu, tudi po preusmeritvi', async () => {
    await odpri('/turnirji')
    expect(zaporedje).toEqual(['vrh'])
    await odpri('/lestvica', { replace: true })
    expect(zaporedje).toEqual(['vrh', 'vrh'])
  })

  it('okno ali izbira na isti strani gledalca ne premakne', async () => {
    await odpri('/lige/1?ekipa=12')
    await odpri('/lige/1#srecanja')
    expect(zaporedje).toEqual([])
  })

  it('»nazaj« prepusti mesto brskalniku', async () => {
    await odpri('/turnirji')
    await act(async () => {
      await pojdi(-1)
    })
    expect(zaporedje).toEqual(['vrh'])
  })

  it('sidro nove strani pride na vrsto po skoku na vrh', async () => {
    await odpri('/o-ratingu#k7')
    expect(zaporedje).toEqual(['vrh', 'sidro'])
  })
})
