// @vitest-environment jsdom
/* Plačana, a nepotrjena registracija: nova registracija z istim naslovom je ne sme zamenjati
   ne plačati drugič. Vmesnik osebo pripelje do kode in na koncu pokaže račun, ki v resnici velja. */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ShranjenoStanjePlacila } from '../pomozno/registracijaSeja'
import { RegistracijaTok } from './RegistracijaTok'

const { prijava } = vi.hoisted(() => ({ prijava: vi.fn() }))
vi.mock('../avtentikacija/AvtentikacijaKontekst', () => ({ useAvtentikacija: () => ({ prijava }) }))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let vsebnik: HTMLDivElement
let koren: Root
let potrditev: Record<string, unknown>

const odgovor = (telo: unknown) =>
  ({
    ok: true, status: 200, headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => telo, text: async () => JSON.stringify(telo),
  }) as unknown as Response

const pocakaj = () => act(async () => { await new Promise((r) => setTimeout(r, 0)) })

async function klikni(napis: string) {
  const gumb = [...vsebnik.querySelectorAll('button')].find((g) => g.textContent?.trim() === napis)
  expect(gumb, `gumb »${napis}«`).toBeTruthy()
  await act(async () => gumb!.click())
  await pocakaj()
}

async function vpisi(polje: Element, vrednost: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(polje, vrednost)
    polje.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

async function vpisiKodo() {
  for (let i = 0; i < 6; i++) await vpisi(vsebnik.querySelectorAll('.registracija__koda-polja input')[i], String(i + 1))
  await pocakaj()
}

async function izpolni() {
  await vpisi(vsebnik.querySelector('input[type=date]')!, '1996-03-15')
  await vpisi(vsebnik.querySelector('input[type=email]')!, 'tim@primer.test')
  await vpisi(vsebnik.querySelector('input[type=password]')!, 'geslo1234')
  await klikni('Naprej')
  await klikni('Naprej')
  await act(async () => (vsebnik.querySelector('input[type=checkbox]') as HTMLInputElement).click())
  await act(async () => (vsebnik.querySelector('.registracija__noga .gumb--glavni') as HTMLButtonElement).click())
  await pocakaj()
}

async function odpri(lastnosti: { naPaketu?: boolean; kratko?: boolean; obnovljenoStanje?: ShranjenoStanjePlacila }) {
  await act(async () => {
    koren.render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <RegistracijaTok
            {...lastnosti}
            predizbran={{ ime: 'Tim', priimek: 'Primer', klub: null }}
            onZapri={() => {}}
            onNazajNaPrijavo={() => {}}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    )
  })
}

beforeEach(() => {
  sessionStorage.clear()
  prijava.mockReset()
  prijava.mockResolvedValue({})
  potrditev = {
    povezan: false, potrebnaKodaSkrbnika: false, organizator: false, preizkusDo: null, navijac: false,
    zacasno: false, placanPaket: 'PREMIUM', placanCiklus: 'MESECNO',
  }
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.includes('/auth/predogled-zapisa')) return odgovor({ najden: false })
    if (url.includes('/placila/registracija')) return odgovor({ url: null, zePlacana: true })
    if (url.includes('/auth/registracija')) return odgovor({ email: 'tim@primer.test', potrebnaKodaSkrbnika: false })
    if (url.includes('/auth/potrdi-')) return odgovor(potrditev)
    return odgovor([])
  }))
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  vsebnik = document.createElement('div')
  document.body.appendChild(vsebnik)
  koren = createRoot(vsebnik)
})

afterEach(() => {
  act(() => koren.unmount())
  vsebnik.remove()
  vi.unstubAllGlobals()
})

describe('že plačana registracija', () => {
  it('novega plačila ne začne in vodi na kodo; drugo geslo pove na koncu', async () => {
    prijava.mockRejectedValue({ stanje: 401 })
    await odpri({ naPaketu: true })
    await klikni('Naprej')
    await izpolni()

    expect(vsebnik.textContent).toContain('že plačana, zato novega plačila ni')
    expect(vsebnik.textContent).toContain('Kodo smo poslali na tim@primer.test.')
    expect(vsebnik.textContent).not.toContain('Napačen naslov? Popravi')
    expect(sessionStorage.length).toBe(0)

    await vpisiKodo()
    expect(vsebnik.textContent).toContain('velja tisti račun in ne nov')
    expect(vsebnik.textContent).toContain('»Pozabljeno geslo«')
  })

  it('brezplačna registracija na koncu pokaže plačan paket in ne »Brezplačno«', async () => {
    await odpri({ kratko: true })
    await izpolni()
    await vpisiKodo()
    expect(vsebnik.textContent).toContain('velja tisti račun in ne nov')
    expect(vsebnik.textContent).not.toContain('»Pozabljeno geslo«')
    // datuma obnove vmesnik ne pozna: računal bi ga od danes
    expect(vsebnik.querySelector('.registracija__kolofon-vrednost')!.textContent).toBe('Premium · plačano')
    expect(vsebnik.textContent).not.toContain('Brezplačno')
    expect(vsebnik.textContent).not.toContain('začne teči')
  })

  it('druga vloga plačanega računa: zaključek je zaključek tistega računa', async () => {
    potrditev = { ...potrditev, organizator: true, placanPaket: 'ORGANIZATOR_PRO', placanCiklus: 'LETNO' }
    await odpri({ kratko: true })
    await izpolni()
    await vpisiKodo()
    expect(vsebnik.textContent).toContain('dodeli vlogo organizatorja')
    expect(vsebnik.querySelector('.registracija__kolofon-vrednost')!.textContent).toContain('Pro')
  })

  it('običajna brezplačna registracija obvestila nima', async () => {
    potrditev = { ...potrditev, placanPaket: null, placanCiklus: null }
    await odpri({ kratko: true })
    await izpolni()
    await vpisiKodo()
    expect(vsebnik.textContent).toContain('E-pošta je potrjena')
    expect(vsebnik.textContent).not.toContain('že plačana')
  })
})

describe('vrnitev s Stripa', () => {
  const stanje: ShranjenoStanjePlacila = {
    vloga: 'igralec', paket: 'PREMIUM', ciklus: 'MESECNO', cena: 1.99, ime: 'Tim', priimek: 'Primer',
    email: 'tim@primer.test', potrebnaKodaSkrbnika: false,
  }

  it.each([false, true])('odpre vpis kode (skrbnik: %s)', async (potrebnaKodaSkrbnika) => {
    await odpri({ obnovljenoStanje: { ...stanje, potrebnaKodaSkrbnika } })
    expect(vsebnik.textContent).toContain('Kodo smo poslali na tim@primer.test.')
    expect(vsebnik.textContent).not.toContain('E-pošta je potrjena')

    potrditev = { ...potrditev, potrebnaKodaSkrbnika }
    await vpisiKodo()
    if (potrebnaKodaSkrbnika) {
      expect(vsebnik.textContent).toContain('Koda skrbnika')
      potrditev = { ...potrditev, potrebnaKodaSkrbnika: false }
      await vpisiKodo()
    }
    expect(vsebnik.textContent).toContain('E-pošta je potrjena')
    expect(vsebnik.textContent).not.toContain('velja tisti račun')
  })
})
