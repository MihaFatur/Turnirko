// @vitest-environment jsdom
/* Obnašanje zavihka »Zdaj na mizah« (DESIGN.md 5n): odpiranje, povečana miza, tipke, fokus in
   konec tekme med gledanjem. Podatki so isti kot na razvojni poti /dev/zdaj-na-mizah. */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { TekmaVZivoDto } from '../api/tipi'
import { mizeApi } from '../api/zahteve'
import { DVORANA, TEKME } from '../dev/zdajNaMizahPodatki'
import { ZdajNaMizah } from './ZdajNaMizah'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let vsebnik: HTMLDivElement
let koren: Root
let odjemalec: QueryClient
let tekme: TekmaVZivoDto[]
let klicDvorane: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  tekme = TEKME
  vsebnik = document.createElement('div')
  document.body.append(vsebnik)
  koren = createRoot(vsebnik)
  odjemalec = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  nastaviGibanje(false)
  Element.prototype.scrollIntoView = vi.fn()
  vi.spyOn(mizeApi, 'vZivo').mockImplementation(async () => tekme)
  klicDvorane = vi.spyOn(mizeApi, 'dvorana').mockImplementation(async () => DVORANA)
})

afterEach(() => {
  act(() => koren.unmount())
  vsebnik.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  delete (Element.prototype as Partial<Element>).animate
})

/* jsdom nima Web Animations; brez gibanja jih blok sploh ne kliče. */
function nastaviGibanje(gibanje: boolean) {
  vi.stubGlobal('matchMedia', (izraz: string) => ({
    matches: izraz.includes('reduced-motion') && !gibanje,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

const pocakaj = () => act(async () => { await new Promise((naprej) => setTimeout(naprej, 0)) })
async function izrisi() {
  await act(async () => {
    koren.render(
      <QueryClientProvider client={odjemalec}>
        <MemoryRouter>
          <ZdajNaMizah idTurnirja={1} vTeku />
        </MemoryRouter>
      </QueryClientProvider>,
    )
  })
  await pocakaj()
}
async function odpri() {
  await izrisi()
  await klikni(preklop())
  await pocakaj()
}

const najdi = <E extends HTMLElement>(izbirnik: string) => vsebnik.querySelector<E>(izbirnik)
const preklop = () => najdi('.zdaj-na-mizah__preklop')
const miza = (st: number) => najdi(`.dvorana__gumb[data-miza="${st}"]`)
const velika = () => najdi('.velika-miza')
const nazaj = () => najdi('.velika-miza__gumb--zapri')
const polje = () => najdi<HTMLInputElement>('input[type="search"]')!
const status = () => najdi('[role="status"]')?.textContent
const naslovVelike = () => najdi('.velika-miza__stevilka')?.textContent

const klikni = (e: HTMLElement | null) => act(async () => { e!.focus(); e!.click() })
const tipka = (key: string, polja: KeyboardEventInit = {}) =>
  act(async () => {
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...polja }))
  })
const vpisi = (besedilo: string) =>
  act(async () => {
    polje().focus()
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(polje(), besedilo)
    polje().dispatchEvent(new Event('input', { bubbles: true }))
  })
const osvezi = async () => {
  await act(async () => { await odjemalec.invalidateQueries({ queryKey: ['turnir', 1, 'v-zivo'] }) })
  await pocakaj()
}

describe('zavihek', () => {
  it('je zaprt, pove povzetek in vsebine ne izriše', async () => {
    await izrisi()
    expect(preklop()?.getAttribute('aria-expanded')).toBe('false')
    expect(najdi('.zdaj-na-mizah__povzetek')?.textContent).toBe('12 tekem v igri, 2 poklicani')
    expect(najdi('.dvorana')).toBeNull()
    expect(klicDvorane).not.toHaveBeenCalled()
  })

  it('brez tekme na mizi bloka ni', async () => {
    tekme = []
    await izrisi()
    expect(vsebnik.textContent).toBe('')
  })

  it('odprt pokaže vse mize dvorane in naslov pomakne na vrh', async () => {
    await odpri()
    expect(preklop()?.getAttribute('aria-expanded')).toBe('true')
    expect(vsebnik.querySelectorAll('.dvorana__mesto')).toHaveLength(20)
    expect(vsebnik.querySelectorAll('.dvorana__gumb')).toHaveLength(15)
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'auto' })
  })

  it('ko dvorana ne odgovori, ostanejo mize s tekmami', async () => {
    klicDvorane.mockRejectedValue(new Error('napaka'))
    await odpri()
    expect(vsebnik.querySelectorAll('.dvorana__mesto')).toHaveLength(15)
  })

  it('edini živi del je odgovor iskanja', async () => {
    await odpri()
    expect(vsebnik.querySelectorAll('[aria-live]')).toHaveLength(0)
    expect(vsebnik.querySelectorAll('[role="status"]')).toHaveLength(1)
  })
})

describe('iskanje', () => {
  it('zatemni mize brez zadetka in pove mizo', async () => {
    await odpri()
    await vpisi('krajnc')
    expect(status()).toBe('NTK Savinja – ŠD Ptuj: mizi 11 in 12')
    expect(vsebnik.querySelectorAll('.dvorana__mesto:not(.dvorana__mesto--zatemnjeno)')).toHaveLength(2)
  })

  it('tipkanje zapre povečano mizo in obdrži fokus v polju', async () => {
    await odpri()
    await klikni(miza(1))
    await vpisi('zupan')
    expect(velika()).toBeNull()
    expect(document.activeElement).toBe(polje())
  })
})

describe('povečana miza', () => {
  it('odpre se s fokusom na »Vse mize« in ga ob zaprtju vrne na tapnjeno mizo', async () => {
    await odpri()
    await klikni(miza(12))
    expect(naslovVelike()).toBe('Mizi 11 in 12')
    expect(document.activeElement).toBe(nazaj())
    expect(najdi('.velika-miza__del')?.getAttribute('href')).toBe('/dogodki/1')
    await klikni(nazaj())
    expect(velika()).toBeNull()
    expect(document.activeElement).toBe(miza(12))
  })

  it('puščici gresta po mizah v krogu, Escape zapre na zadnjo ogledano', async () => {
    await odpri()
    await klikni(miza(1))
    await tipka('ArrowLeft')
    expect(naslovVelike()).toBe('Miza 20')
    await tipka('ArrowRight')
    await tipka('ArrowRight')
    expect(naslovVelike()).toBe('Miza 2')
    expect(document.activeElement).toBe(nazaj())
    await tipka('Escape')
    expect(velika()).toBeNull()
    expect(document.activeElement).toBe(miza(2))
  })

  it('Alt in puščica ostaneta bližnjica brskalnika', async () => {
    await odpri()
    await klikni(miza(1))
    await tipka('ArrowLeft', { altKey: true })
    expect(naslovVelike()).toBe('Miza 1')
  })

  it('nova točka zamenja samo številko', async () => {
    await odpri()
    await klikni(miza(1))
    const stevilka = najdi('.velika-miza__stevilo')
    expect(stevilka?.textContent).toBe('6')
    tekme = TEKME.map((t) => (t.miza === 1 ? { ...t, tocke: { tocke1: 7, tocke2: 4 } } : t))
    await osvezi()
    expect(najdi('.velika-miza__stevilo')).toBe(stevilka)
    expect(stevilka?.textContent).toBe('7')
  })

  it('ko se tekma konča, se zapre, to pove in fokus preseli v iskanje', async () => {
    await odpri()
    await klikni(miza(1))
    tekme = TEKME.filter((t) => t.miza !== 1)
    await osvezi()
    expect(velika()).toBeNull()
    expect(status()).toBe('Tekma je končana.')
    expect(document.activeElement).toBe(polje())
    await klikni(miza(2))
    expect(status()).toBe('')
  })
})

describe('gibanje', () => {
  let gibanja: { onfinish: (() => void) | null; cancel: () => void }[]
  beforeEach(() => {
    gibanja = []
    nastaviGibanje(true)
    Element.prototype.animate = vi.fn(() => {
      const gibanje = { onfinish: null, cancel: vi.fn() }
      gibanja.push(gibanje)
      return gibanje as unknown as Animation
    })
  })
  const trajanja = () =>
    vi.mocked(Element.prototype.animate).mock.calls.map(([, m]) => (m as KeyframeAnimationOptions).duration)

  it('zapre šele po pomanjšanju, dvorana je medtem že vidna', async () => {
    await odpri()
    await klikni(miza(1))
    await klikni(nazaj())
    expect(trajanja()).toEqual([380, 240])
    expect(najdi('.dvorana')?.className).toBe('dvorana dvorana--odprta dvorana--zapira')
    await tipka('ArrowRight')
    await klikni(miza(4))
    expect(naslovVelike()).toBe('Miza 1')
    await act(async () => gibanja[1].onfinish!())
    expect(velika()).toBeNull()
    expect(najdi('.dvorana')?.className).toBe('dvorana')
  })

  it('premik na sosednjo mizo se ne animira', async () => {
    await odpri()
    await klikni(miza(1))
    await tipka('ArrowRight')
    expect(trajanja()).toEqual([380])
  })

  it('tipkanje med pomanjšanjem ga prekine', async () => {
    await odpri()
    await klikni(miza(1))
    await klikni(nazaj())
    await vpisi('kos')
    expect(velika()).toBeNull()
    expect(gibanja[1].cancel).toHaveBeenCalled()
  })
})
