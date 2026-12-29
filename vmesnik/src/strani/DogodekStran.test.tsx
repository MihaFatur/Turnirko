// @vitest-environment jsdom
/* Izbris kategorije iz okna »Uredi dogodek« (docs/pravila/turnirji-in-zreb.md): vprašanje
   pove, koliko prijavljenih gre z njo, preklic ne izgubi neshranjenega popravka, po
   izbrisu pa stran odpelje na turnir. Besedilo vprašanja je v izbrisKategorije.test.ts. */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { NapakaStreznika } from '../api/odjemalec'
import type { DogodekDto, PrijavaDto } from '../api/tipi'
import { dogodkiApi } from '../api/zahteve'
import { GlavaTelefonaKontekst } from '../komponente/GlavaTelefona'
import { mreza, prijava } from '../testi/tovarna'
import { DogodekStran } from './DogodekStran'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

vi.mock('../avtentikacija/AvtentikacijaKontekst', () => ({
  useAvtentikacija: () => ({
    uporabnik: { id: 1, vloga: 'ADMIN' },
    jeAdmin: true,
    jeOrganizator: false,
    smemUrejati: () => true,
  }),
}))

const ID = 5
const ID_TURNIRJA = 2
const SEZNAM = ['turnir', ID_TURNIRJA, 'dogodki']

let vsebnik: HTMLDivElement
let glavaTelefona: HTMLDivElement
let koren: Root
let odjemalec: QueryClient
let prijave: PrijavaDto[]

beforeEach(() => {
  vsebnik = document.createElement('div')
  glavaTelefona = document.createElement('div')
  document.body.append(glavaTelefona, vsebnik)
  koren = createRoot(vsebnik)
  prijave = [1, 2, 3].map((id) => prijava(id))
  /* Kar ni nadomeščeno (turnir, seznam igralcev), obvisi v nalaganju. */
  vi.stubGlobal('fetch', () => new Promise(() => {}))
})

afterEach(() => {
  act(() => koren.unmount())
  vsebnik.remove()
  glavaTelefona.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function StranTurnirja() {
  const navigiraj = useNavigate()
  return (
    <>
      <p>stran turnirja</p>
      <button onClick={() => navigiraj(-1)}>brskalnikov nazaj</button>
    </>
  )
}

async function izrisi(polja: Partial<DogodekDto> = {}, telefon = false) {
  vi.stubGlobal('matchMedia', () => ({
    matches: telefon,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  vi.spyOn(dogodkiApi, 'mreza').mockImplementation(async () =>
    mreza(
      {
        id: ID,
        idTurnir: ID_TURNIRJA,
        ime: 'Ženske U15',
        spolKategorija: 'ZENSKE',
        starostnaKategorija: 'U15',
        privzetoSteviloNizov: 5,
        vir: null,
        status: 'PRIPRAVA',
        dejanskiStatus: 'PRIPRAVA',
        ...polja,
      },
      prijave,
    ),
  )
  odjemalec = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  odjemalec.setQueryData(SEZNAM, [{ id: 4 }, { id: ID }])
  await act(async () => {
    koren.render(
      <QueryClientProvider client={odjemalec}>
        <GlavaTelefonaKontekst.Provider
          value={{
            nastaviNazaj: () => {},
            ciljDejanj: glavaTelefona,
            ciljNaslova: null,
            ciljZavihkov: null,
          }}
        >
          <MemoryRouter initialEntries={['/turnirji', `/dogodki/${ID}`]}>
            <Routes>
              <Route path="/dogodki/:id" element={<DogodekStran />} />
              <Route path="/turnirji/:id" element={<StranTurnirja />} />
              <Route path="/turnirji" element={<p>seznam turnirjev</p>} />
            </Routes>
          </MemoryRouter>
        </GlavaTelefonaKontekst.Provider>
      </QueryClientProvider>,
    )
  })
  await krogi()
}

/* TanStack Query obvešča z odlogom (setTimeout 0). */
const krogi = async () => {
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      await new Promise((naprej) => setTimeout(naprej, 0))
    })
  }
}
const okno = (naslov: string) =>
  document.querySelector<HTMLElement>(`[role="dialog"][aria-label="${naslov}"]`)
const gumb = (napis: string, kje: ParentNode = document) =>
  [...kje.querySelectorAll<HTMLButtonElement>('button')].find((e) => e.textContent === napis)
const klikni = async (e: HTMLButtonElement | undefined) => {
  await act(async () => {
    e!.focus()
    e!.click()
  })
  await krogi()
}
const escape = () =>
  act(async () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  })
const vprasanje = () => okno('Izbris kategorije')?.querySelector('.potrditev__sporocilo')?.textContent

async function odpriVprasanje() {
  await klikni(gumb('Uredi dogodek'))
  await klikni(gumb('Izbriši kategorijo', okno('Uredi dogodek')!))
}

describe('izbris kategorije', () => {
  it('po potrditvi izbriše in odpelje na turnir, od koder nazaj ne vodi več sem', async () => {
    const izbrisi = vi.spyOn(dogodkiApi, 'izbrisi').mockResolvedValue()
    await izrisi()
    await odpriVprasanje()
    expect(izbrisi).not.toHaveBeenCalled()

    await klikni(gumb('Izbriši kategorijo', okno('Izbris kategorije')!))

    expect(izbrisi).toHaveBeenCalledExactlyOnceWith(ID)
    expect(vsebnik.textContent).toContain('stran turnirja')
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(odjemalec.getQueryData(SEZNAM)).toEqual([{ id: 4 }])
    expect(odjemalec.getQueryState(SEZNAM)?.isInvalidated).toBe(true)
    await klikni(gumb('brskalnikov nazaj'))
    expect(vsebnik.textContent).toBe('seznam turnirjev')
  })

  it('na telefonu vodi do izbrisa meni »⋯«', async () => {
    await izrisi({}, true)
    await klikni(glavaTelefona.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')!)
    await odpriVprasanje()
    expect(vprasanje()).toContain('so prijavljeni 3 igralci')
  })

  it('vprašanje pove sveže število, tudi če je med tem prijavljal kdo drug', async () => {
    await izrisi()
    await klikni(gumb('Uredi dogodek'))
    prijave = [1, 2, 3, 4, 5].map((id) => prijava(id))
    await klikni(gumb('Izbriši kategorijo', okno('Uredi dogodek')!))
    expect(vprasanje()).toContain('je prijavljenih 5 igralcev')
  })

  it('Prekliči in Escape zapreta samo vprašanje, neshranjen popravek ostane', async () => {
    const izbrisi = vi.spyOn(dogodkiApi, 'izbrisi')
    await izrisi()
    await klikni(gumb('Uredi dogodek'))
    const ime = okno('Uredi dogodek')!.querySelector('input')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(ime, 'Ženske U17')
      ime.dispatchEvent(new Event('input', { bubbles: true }))
    })

    const sprozilec = gumb('Izbriši kategorijo', okno('Uredi dogodek')!)!
    await klikni(sprozilec)
    await klikni(gumb('Prekliči', okno('Izbris kategorije')!))
    expect(okno('Izbris kategorije')).toBeNull()
    expect(document.activeElement).toBe(sprozilec)

    await klikni(sprozilec)
    await escape()
    expect(okno('Izbris kategorije')).toBeNull()
    expect(okno('Uredi dogodek')!.querySelector('input')!.value).toBe('Ženske U17')

    await escape()
    expect(okno('Uredi dogodek')).toBeNull()
    expect(izbrisi).not.toHaveBeenCalled()
  })

  it('zavrnitev strežnika pove razlog v oknu in ne odpelje s strani', async () => {
    const razlog = 'Kategorije »Ženske U15« ni mogoče izbrisati, ker je žreb že narejen.'
    vi.spyOn(dogodkiApi, 'izbrisi').mockRejectedValue(new NapakaStreznika(409, 'Conflict', razlog))
    await izrisi()
    await odpriVprasanje()
    await klikni(gumb('Izbriši kategorijo', okno('Izbris kategorije')!))

    expect(okno('Uredi dogodek')!.querySelector('.napaka')?.textContent).toBe(razlog)
    expect(vsebnik.textContent).not.toContain('stran turnirja')
    expect(gumb('Izbriši kategorijo', okno('Uredi dogodek')!)!.disabled).toBe(false)
  })

  it.each(['V_TEKU', 'ZAKLJUCEN'] as const)('po žrebu izbrisa ni (%s)', async (status) => {
    /* Žreb pred datumom turnirja: značka še kaže pripravo, odloča dejanski status. */
    await izrisi({ status: status === 'V_TEKU' ? 'PRIPRAVA' : status, dejanskiStatus: status })
    expect(vsebnik.textContent).toContain('Ženske U15')
    expect(gumb('Uredi dogodek')).toBeUndefined()
  })
})
