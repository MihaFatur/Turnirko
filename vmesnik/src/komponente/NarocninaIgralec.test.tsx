// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { NarocninaDto } from '../api/tipi'
import { NarocninaIgralec } from './NarocninaIgralec'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

vi.mock('../avtentikacija/AvtentikacijaKontekst', () => ({
  useAvtentikacija: () => ({ uporabnik: { starejsiOd21: true }, osvezi: async () => {} }),
}))

const PO_PREIZKUSU: NarocninaDto = {
  paket: 'PREMIUM', aktivna: false, preklicana: false, status: 'PREIZKUS', ciklus: null, cena: null,
  starejsiOd21: null, narocenOd: '2026-11-30', obdobjeOd: '2026-11-30', obdobjeDo: '2026-12-30',
  naslednjiCiklus: null, naslednjiPaket: null, upravljiva: false,
  ponudba: { koda: 'PREMIUM-7KQ4', odstotek: 10, veljaDo: '2026-12-31T09:05:00' },
}

let vsebnik: HTMLDivElement
let koren: Root
let narocnina: NarocninaDto

const besedilo = () => (vsebnik.textContent ?? '').replaceAll('\u00a0', ' ')
const klikni = (napis: string) =>
  act(async () => {
    const gumb = [...vsebnik.querySelectorAll('button')].find((g) =>
      (g.textContent ?? '').replaceAll('\u00a0', ' ').startsWith(napis),
    )
    if (!gumb) throw new Error(`ni gumba »${napis}«: ${besedilo()}`)
    gumb.click()
  })

async function izrisi(n: NarocninaDto) {
  narocnina = n
  await act(async () => {
    koren.render(
      <MemoryRouter>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <NarocninaIgralec />
        </QueryClientProvider>
      </MemoryRouter>,
    )
  })
  await act(async () => { await new Promise((r) => setTimeout(r, 0)) })
}

const nakup = () => {
  const klic = vi.mocked(fetch).mock.calls.find(([naslov]) => String(naslov).includes('/placila/nadgradnja'))
  return klic ? JSON.parse(String(klic[1]?.body)) : null
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal('fetch', vi.fn(async (naslov: string) =>
    String(naslov).includes('/placila/nadgradnja')
      ? ({ ok: false, status: 400, headers: new Headers(), json: async () => ({ sporocilo: 'Koda ne velja več.' }) }) as unknown as Response
      : ({ ok: true, status: 200, headers: new Headers(), json: async () => narocnina }) as unknown as Response,
  ))
  vsebnik = document.createElement('div')
  document.body.appendChild(vsebnik)
  koren = createRoot(vsebnik)
})

afterEach(async () => {
  await act(async () => koren.unmount())
  vsebnik.remove()
  vi.unstubAllGlobals()
})

describe('ponudba po izteku preizkusa', () => {
  it('pokaže kodo, rok in znižano prvo plačilo ob redni ceni obnove', async () => {
    await izrisi(PO_PREIZKUSU)

    expect(besedilo()).toContain('Koda PREMIUM-7KQ4 je upoštevana: 10 % popusta na prvo plačilo.')
    expect(besedilo()).toContain('Velja do 31. 12. 2026 ob 09.05.')
    expect(besedilo()).toContain('Nadgradi na Premium · 2,69 €')
    await klikni('Letno')
    expect(besedilo()).toContain('Prvo plačilo 17,99 €, nato 19,99 € na leto.')
    expect(besedilo()).toContain('Nadgradi na Premium · 17,99 €')
  })

  it('nakup pošlje kodo; ob zavrnitvi se cena vrne na redno', async () => {
    await izrisi(PO_PREIZKUSU)
    narocnina = { ...PO_PREIZKUSU, ponudba: null } // medtem je potekla
    await klikni('Nadgradi')
    await act(async () => { await new Promise((r) => setTimeout(r, 20)) })

    expect(nakup()).toEqual({ paket: 'PREMIUM', ciklus: 'MESECNO', koda: 'PREMIUM-7KQ4' })
    expect(besedilo()).toContain('Nadgradi na Premium · 2,99 €')
    expect(besedilo()).not.toContain('PREMIUM-7KQ4')
  })

  it('brez ponudbe ostane redna cena', async () => {
    await izrisi({ ...PO_PREIZKUSU, ponudba: null })

    expect(besedilo()).toContain('Nadgradi na Premium · 2,99 €')
    expect(besedilo()).not.toContain('Prvo plačilo')
  })
})
