// @vitest-environment jsdom
/* Odločitev o najdenem zapisu (»To sem jaz« / »Ni moj zapis«) mora priti do
   strežnika: brez nje račun ob vpisu kode poveže z zavrnjenim igralcem. */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { RegistracijaVnos } from '../api/tipi'
import { RegistracijaTok } from './RegistracijaTok'

vi.mock('../avtentikacija/AvtentikacijaKontekst', () => ({
  useAvtentikacija: () => ({ prijava: async () => {} }),
}))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let vsebnik: HTMLDivElement
let koren: Root
let poslano: RegistracijaVnos | null

const odgovor = (telo: unknown) =>
  ({
    ok: true, status: 200, headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => telo, text: async () => JSON.stringify(telo),
  }) as unknown as Response

const gumb = (napis: string) =>
  [...vsebnik.querySelectorAll('button')].find((g) => g.textContent?.trim() === napis) as HTMLButtonElement

async function klikni(napis: string) {
  expect(gumb(napis), `gumb »${napis}«`).toBeTruthy()
  await act(async () => gumb(napis).click())
  // odgovor predogleda zapisa
  await act(async () => { await new Promise((r) => setTimeout(r, 0)) })
}

async function vpisi(selektor: string, vrednost: string) {
  const polje = vsebnik.querySelector(selektor) as HTMLInputElement
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(polje, vrednost)
    polje.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

async function doZapisa() {
  await vpisi('input[type=date]', '1996-03-15')
  await vpisi('input[type=email]', 'tim@primer.test')
  await vpisi('input[type=password]', 'geslo1234')
  await klikni('Naprej')
  expect(vsebnik.textContent).toContain('Najden en zapis')
}

async function oddaj() {
  await klikni('Naprej')
  await act(async () => (vsebnik.querySelector('input[type=checkbox]') as HTMLInputElement).click())
  const oddajGumb = vsebnik.querySelector('.registracija__noga .gumb--glavni, .gumb--glavni') as HTMLButtonElement
  await act(async () => oddajGumb.click())
  await act(async () => { await new Promise((r) => setTimeout(r, 0)) })
  expect(poslano).not.toBeNull()
  return poslano!
}

beforeEach(async () => {
  poslano = null
  vi.stubGlobal('fetch', vi.fn(async (url: string, moznosti?: RequestInit) => {
    if (url.includes('/auth/predogled-zapisa')) {
      return odgovor({ najden: true, idIgralec: 4, ime: 'Tim', priimek: 'Primer', klub: null, rating: 900, steviloTekem: 3 })
    }
    if (url.includes('/auth/registracija')) {
      poslano = JSON.parse(String(moznosti?.body)) as RegistracijaVnos
      return odgovor({ email: poslano.email, potrebnaKodaSkrbnika: false })
    }
    return odgovor([])
  }))
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  vsebnik = document.createElement('div')
  document.body.appendChild(vsebnik)
  koren = createRoot(vsebnik)
  await act(async () => {
    koren.render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <RegistracijaTok
            kratko
            predizbran={{ ime: 'Tim', priimek: 'Primer', klub: null }}
            onZapri={() => {}}
            onNazajNaPrijavo={() => {}}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    )
  })
})

afterEach(() => {
  act(() => koren.unmount())
  vsebnik.remove()
  vi.unstubAllGlobals()
})

describe('odločitev o najdenem zapisu', () => {
  it('»Ni moj zapis« gre na strežnik', async () => {
    await doZapisa()
    await klikni('Ni moj zapis')
    expect(vsebnik.textContent).toContain('Račun poveže administrator')
    expect((await oddaj()).niMojZapis).toBe(true)
  })

  it('»To sem jaz« in razveljavljena zavrnitev ne zadržita povezave', async () => {
    await doZapisa()
    await klikni('Ni moj zapis')
    await klikni('Razveljavi')
    await klikni('To sem jaz')
    expect((await oddaj()).niMojZapis).toBe(false)
  })

  it('z drugim datumom rojstva se o zapisu odloči znova', async () => {
    await doZapisa()
    await klikni('Ni moj zapis')
    await klikni('Nazaj')
    await vpisi('input[type=date]', '1996-03-16')
    await klikni('Naprej')
    expect(gumb('Ni moj zapis')).toBeTruthy()
    expect((await oddaj()).niMojZapis).toBe(false)
  })
})
