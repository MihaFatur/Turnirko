// @vitest-environment jsdom
import { act, type ComponentType, type ReactNode, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { lenaKomponenta } from './lenaKomponenta'

/* React brez tega opozarja, da posodobitve v testu niso ovite v act(). */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function Stran({ ime }: { ime: string }) {
  const [klikov, nastaviKlikov] = useState(0)
  return (
    <button type="button" onClick={() => nastaviKlikov((n) => n + 1)}>
      {ime} {klikov}
    </button>
  )
}

let vsebnik: HTMLDivElement
let koren: Root
const osvezi = vi.fn()

async function izrisi(drevo: ReactNode) {
  await act(async () => koren.render(drevo))
}

function streznik(odgovarja: boolean) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => (odgovarja ? Promise.resolve({ ok: true }) : Promise.reject(new TypeError('ni povezave')))),
  )
}

const poskusiZnova = {
  medtem: <i>Nalaganje</i>,
  obNapaki: (ponovi: () => void) => (
    <button type="button" onClick={ponovi}>
      Poskusi znova
    </button>
  ),
}

beforeEach(() => {
  vsebnik = document.createElement('div')
  document.body.appendChild(vsebnik)
  koren = createRoot(vsebnik)
  sessionStorage.clear()
  osvezi.mockClear()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubGlobal('location', { reload: osvezi })
})

afterEach(() => {
  act(() => koren.unmount())
  vsebnik.remove()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('lenaKomponenta', () => {
  it('med prenosom kaže nadomestek, nato del z lastnostmi', async () => {
    let dostavi!: (k: ComponentType<{ ime: string }>) => void
    const Lena = lenaKomponenta(
      () => new Promise<ComponentType<{ ime: string }>>((r) => (dostavi = r)),
      poskusiZnova,
    )
    await izrisi(<Lena ime="Liga" />)
    expect(vsebnik.textContent).toBe('Nalaganje')
    await act(async () => dostavi(Stran))
    expect(vsebnik.textContent).toBe('Liga 0')
  })

  /* Brez tega stran ob »nazaj« utripne in brskalnik izgubi mesto drsenja. */
  it('že preneseni del se izriše takoj, v istem izrisu', async () => {
    const uvozi = vi.fn(async () => Stran)
    const Lena = lenaKomponenta(uvozi, poskusiZnova)
    await Lena.prednalozi()
    act(() => koren.render(<Lena ime="Liga" />))
    expect(vsebnik.textContent).toBe('Liga 0')
    expect(uvozi).toHaveBeenCalledTimes(1)
  })

  it('prenos vnaprej med odprtjem strani ne pobriše njenega stanja', async () => {
    const Lena = lenaKomponenta(async () => Stran, poskusiZnova)
    await izrisi(<Lena ime="Liga" />)
    await act(async () => vsebnik.querySelector('button')!.click())
    await Lena.prednalozi()
    await izrisi(<Lena ime="Turnir" />)
    expect(vsebnik.textContent).toBe('Turnir 1')
  })

  it('brez povezave stran ostane, gumb poskusi znova', async () => {
    streznik(false)
    const uvozi = vi.fn<() => Promise<ComponentType<{ ime: string }>>>()
    uvozi.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue(Stran)
    const Lena = lenaKomponenta(uvozi, poskusiZnova)
    await izrisi(<Lena ime="Liga" />)
    expect(vsebnik.textContent).toBe('Poskusi znova')
    expect(osvezi).not.toHaveBeenCalled()
    await act(async () => vsebnik.querySelector('button')!.click())
    expect(vsebnik.textContent).toBe('Liga 0')
  })

  it('nova različica na strežniku osveži stran, a samo enkrat na minuto', async () => {
    streznik(true)
    const uvozi = () => Promise.reject<ComponentType<{ ime: string }>>(new TypeError('404'))
    const Prva = lenaKomponenta(uvozi, poskusiZnova)
    await izrisi(<Prva ime="Liga" />)
    expect(osvezi).toHaveBeenCalledTimes(1)
    /* Po osvežitvi datoteke še vedno ni: brez kroga, gledalec dobi gumb. */
    const Druga = lenaKomponenta(uvozi, poskusiZnova)
    await izrisi(<Druga ime="Liga" />)
    expect(osvezi).toHaveBeenCalledTimes(1)
    expect(vsebnik.textContent).toBe('Poskusi znova')
  })

  /* Pomoč ob obrazcu: osvežitev bi pobrisala vpisano. */
  it('del z izklopljeno osvežitvijo strani nikoli ne osveži', async () => {
    streznik(true)
    const Lena = lenaKomponenta(
      () => Promise.reject<ComponentType<{ ime: string }>>(new TypeError('404')),
      { osveziObNoviRazlicici: false },
    )
    await izrisi(<Lena ime="Pomoč" />)
    expect(osvezi).not.toHaveBeenCalled()
    expect(vsebnik.textContent).toBe('')
  })
})
