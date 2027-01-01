// @vitest-environment jsdom
/* Povabilo na uvodni video: vidi ga organizator brez tekmovanj, po prvem izgine;
   dokler video ni objavljen, je plošča brez njega. */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { narocninaApi, organizatorApi } from '../api/zahteve'
import type { OrganizatorPregledDto } from '../api/tipi'
import type { Video } from '../pomoc/videi'
import { OrganizatorskiPregledStran } from './OrganizatorskiPregledStran'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const stanje = vi.hoisted(() => ({ oznakaUvoda: '' }))

vi.mock('../pomoc/videi.json', async (izvirnik) => {
  const { default: podatki } = await izvirnik<{ default: { videi: Video[] } }>()
  return {
    default: {
      videi: podatki.videi.map((v) => ({
        ...v,
        get youtubeId() {
          return v.stevilka === 0 ? stanje.oznakaUvoda : ''
        },
      })),
    },
  }
})
vi.mock('../avtentikacija/AvtentikacijaKontekst', () => ({
  useAvtentikacija: () => ({ uporabnik: { id: 7, uporabniskoIme: 'ana@primer.test' }, jeOrganizator: true }),
}))

const PRAZEN: OrganizatorPregledDto = {
  ime: 'Ana Primer',
  klub: null,
  sezona: '2026/27',
  organiziraOdSezone: null,
  skupajTekmovanj: 0,
  paket: 'ORGANIZATOR_BASIC',
  lige: { uporabljeno: 0, meja: 1 },
  turnirji: { uporabljeno: 0, meja: 2 },
  naslednjaSezonaOd: '2027-07-01',
  udelezencev: 0,
  odigranihTekem: 0,
  tekmovanja: [],
  caka: [],
  prihaja: [],
  naslednje: null,
  arhiv: [],
}

let vsebnik: HTMLDivElement
let koren: Root

beforeEach(() => {
  stanje.oznakaUvoda = 'preizkus-00'
  vsebnik = document.createElement('div')
  document.body.append(vsebnik)
  koren = createRoot(vsebnik)
  vi.spyOn(narocninaApi, 'pregled').mockImplementation(() => new Promise(() => {}))
})

afterEach(() => {
  act(() => koren.unmount())
  vsebnik.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function izrisi(pregled: OrganizatorPregledDto, namizje: boolean) {
  vi.spyOn(organizatorApi, 'pregled').mockResolvedValue(pregled)
  vi.stubGlobal('matchMedia', (poizvedba: string) => ({
    /* Druga poizvedba strani je zmanjšano gibanje: lik na kvoti stoji. */
    matches: poizvedba.includes('min-width') ? namizje : true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  await act(async () => {
    koren.render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <OrganizatorskiPregledStran />
        </MemoryRouter>
      </QueryClientProvider>,
    )
  })
  await act(() => new Promise((r) => setTimeout(r, 0)))
  expect(vsebnik.textContent).toContain('Ana Primer')
}

const povabilo = () => vsebnik.querySelector('.org-pregled__povabilo')
const gumbov = (napis: string) =>
  [...vsebnik.querySelectorAll('button')].filter((g) => g.textContent === napis).length

describe.each([
  ['namizje', true],
  ['telefon', false],
])('povabilo na uvodni video, %s', (_, namizje) => {
  it('je vidno, dokler organizator nima nobenega tekmovanja', async () => {
    await izrisi(PRAZEN, namizje)
    expect(povabilo()!.textContent).toContain('Cel turnir v petih minutah')
    expect(povabilo()!.querySelector('a')!.getAttribute('href')).toBe('/pomoc')
  })

  it('po prvem tekmovanju izgine, tudi če je bilo v pretekli sezoni', async () => {
    await izrisi({ ...PRAZEN, skupajTekmovanj: 1 }, namizje)
    expect(povabilo()).toBeNull()
  })

  it('brez oznake videa ga ni', async () => {
    stanje.oznakaUvoda = ''
    await izrisi(PRAZEN, namizje)
    expect(povabilo()).toBeNull()
    expect(vsebnik.textContent).not.toMatch(/video/i)
  })
})

it('gumba za ustvarjanje sta na namizju vedno natanko enkrat', async () => {
  await izrisi(PRAZEN, true)
  expect([gumbov('+ Nova liga'), gumbov('+ Nov turnir')]).toEqual([1, 1])
  expect(povabilo()!.textContent).toContain('+ Nov turnir')
  act(() => koren.unmount())
  koren = createRoot(vsebnik)
  await izrisi({ ...PRAZEN, skupajTekmovanj: 1 }, true)
  expect([gumbov('+ Nova liga'), gumbov('+ Nov turnir')]).toEqual([1, 1])
})
