// @vitest-environment jsdom
/* Oblaček gumba »?«: glava in »Preberi več« stojita, drsi samo telo med njima.
   Gumb, prilepljen na dno drseče vsebine, je v tesnem oknu prekril narisani
   prikaz. Kam oblaček stopi, preverja legaNamiga.test.ts. */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { NamigVsebina } from './NamigVsebina'
import { PomocPonudnik } from './PomocKontekst'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

vi.mock('../avtentikacija/AvtentikacijaKontekst', () => ({
  useAvtentikacija: () => ({ jeAdmin: false, jeOrganizator: true }),
}))

describe.each([
  ['namizje', false],
  ['telefon', true],
])('oblaček pomoči, %s', (_ime, telefon) => {
  let koren: Root
  let vsebnik: HTMLElement

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({
      matches: telefon,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    vsebnik = document.createElement('div')
    document.body.append(vsebnik)
    koren = createRoot(vsebnik)
    act(() =>
      koren.render(
        <MemoryRouter>
          <PomocPonudnik>
            <NamigVsebina clanek="sistemi" />
          </PomocPonudnik>
        </MemoryRouter>,
      ),
    )
  })

  afterEach(() => {
    act(() => koren.unmount())
    vsebnik.remove()
    vi.unstubAllGlobals()
  })

  const gumb = () => vsebnik.querySelector<HTMLButtonElement>('.namig-gumb')!
  const oblacek = () => document.querySelector('.namig-oblacek')

  it('»Preberi več« in »Zapri« sta zunaj dela, ki drsi', () => {
    act(() => gumb().click())
    const telo = oblacek()!.querySelector('.namig-oblacek__telo')!
    expect(telo.querySelector('.namig-oblacek__besedilo')).not.toBeNull()
    expect(telo.querySelector('.namig-oblacek__shema')).not.toBeNull()
    expect(telo.querySelector('button')).toBeNull()
    expect(oblacek()!.lastElementChild!.textContent).toContain('Preberi več')
  })

  it('fokus gre ob odprtju v telo, ob Escape nazaj na gumb', () => {
    act(() => gumb().click())
    expect(document.activeElement).toBe(oblacek()!.querySelector('.namig-oblacek__telo'))
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    })
    expect(oblacek()).toBeNull()
    expect(document.activeElement).toBe(gumb())
  })
})
