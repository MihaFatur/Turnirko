// @vitest-environment jsdom
/* »Preberi več« iz gumba »?« v oknu: predal mora biti zunaj korena aplikacije,
   ki je ob odprtem oknu »inert« (kliki v predal bi sicer padli v okno pod njim). */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'

import { ModalnoOkno } from '../komponente/ModalnoOkno'
import { PredalPomoci } from './PredalPomoci'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

vi.mock('./PomocKontekst', () => ({
  usePomoc: () => ({
    jeAdmin: false,
    predal: [{ clanek: 'zakljucek-turnirja' }],
    odpriVPredalu: () => {},
    nazajVPredalu: () => {},
    zapriPredal: () => {},
  }),
}))

it('predal pomoči nad modalnim oknom ostane uporaben', () => {
  const vsebnik = document.createElement('div')
  vsebnik.id = 'koren'
  document.body.append(vsebnik)
  const koren = createRoot(vsebnik)
  act(() =>
    koren.render(
      <MemoryRouter>
        <ModalnoOkno naslov="Okno" onZapri={() => {}}>
          <p>vsebina</p>
        </ModalnoOkno>
        <PredalPomoci />
      </MemoryRouter>,
    ),
  )
  expect(vsebnik.hasAttribute('inert')).toBe(true)
  expect(document.querySelector('.pomoc-predal')).not.toBeNull()
  expect(document.querySelector('.pomoc-predal')!.closest('[inert]')).toBeNull()
  act(() => koren.unmount())
})
