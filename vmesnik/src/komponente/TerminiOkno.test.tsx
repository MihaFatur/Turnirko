// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ligeApi } from '../api/zahteve'
import type { LigaDto, SrecanjeDto } from '../api/tipi'
import { TerminiOkno } from './TerminiOkno'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const LIGA = { id: 5, ime: 'Liga B', sezona: '2026/27', razmikDni: 7, ureSrecanj: null } as unknown as LigaDto

function srecanje(id: number, domaci: string, gost: string, kolo: number, dan: string, status = 'RAZPORED') {
  return {
    id, domaci, gost, kolo, predvidenZacetek: `${dan}T18:00:00`, uraVKolu: null, izvirnoKolo: null,
    cakaNaTermin: false, razlogPrestavitve: null, status,
  } as unknown as SrecanjeDto
}
const SRECANJA = [
  srecanje(1, 'A', 'B', 1, '2026-10-03', 'KONCANO'),
  srecanje(2, 'C', 'D', 2, '2026-10-10'),
  srecanje(3, 'A', 'C', 3, '2026-10-17'),
]

let koren: Root
let zapri: ReturnType<typeof vi.fn<() => void>>
let shranjeno: ReturnType<typeof vi.fn<() => void>>

const cakaj = () => act(async () => { await new Promise((r) => setTimeout(r, 0)) })
const okna = () => [...document.querySelectorAll('[role="dialog"]')].map((d) => d.getAttribute('aria-label'))
const noga = () => document.querySelector('.termini__noga-stanje')?.textContent
function gumb(ime: string): HTMLButtonElement {
  const najden = [...document.querySelectorAll('button')]
    .find((b) => b.textContent === ime || b.getAttribute('aria-label') === ime)
  if (!najden) throw new Error(`Gumba »${ime}« ni.`)
  return najden
}
const klik = (ime: string) => act(async () => gumb(ime).click())
const escape = () => act(async () => {
  (document.activeElement ?? document.body)
    .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
})

async function odpri(srecanja = SRECANJA) {
  await act(async () => {
    koren.render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <TerminiOkno liga={LIGA} srecanja={srecanja} danes="2026-10-05"
          onZapri={zapri} onShranjeno={shranjeno} />
      </QueryClientProvider>,
    )
  })
  await cakaj()
}

async function prestaviVTretjeKolo() {
  await klik('Prestavi C – D')
  await klik('3. kolo, sobota 17. 10., C že igra')
  await klik('Prestavi v 3. kolo')
}

beforeEach(() => {
  /* jsdom drsenja nima. */
  Element.prototype.scrollIntoView = () => {}
  const vsebnik = document.createElement('div')
  vsebnik.id = 'koren'
  document.body.appendChild(vsebnik)
  koren = createRoot(vsebnik)
  zapri = vi.fn<() => void>()
  shranjeno = vi.fn<() => void>()
  vi.spyOn(ligeApi, 'dodatnaKola').mockResolvedValue([])
  vi.spyOn(ligeApi, 'termini').mockResolvedValue([])
})

afterEach(() => {
  act(() => koren.unmount())
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('Termini kol', () => {
  it('brez dodanih kol urejanja ne dovoli', async () => {
    vi.mocked(ligeApi.dodatnaKola).mockRejectedValue(new Error('ni zveze'))
    await odpri()
    expect(document.querySelector('.termini')).toBeNull()
    expect(gumb('Poskusi znova')).toBeTruthy()
  })

  it('potrjena prestavitev se pošlje šele s »Shrani«', async () => {
    await odpri()
    expect(gumb('Shrani').disabled).toBe(true)
    await prestaviVTretjeKolo()
    expect(ligeApi.termini).not.toHaveBeenCalled()
    await klik('Shrani (1)')
    expect(vi.mocked(ligeApi.termini).mock.calls[0]).toEqual([5, expect.objectContaining({
      srecanja: [{ id: 2, zacetek: '2026-10-17T19:30', kolo: 3, razlog: '' }], dodatnaKola: [],
    })])
    expect(shranjeno).toHaveBeenCalledOnce()
    expect(zapri).toHaveBeenCalledOnce()
  })

  it('nepotrjen vnos ustavi shranjevanje', async () => {
    await odpri()
    await prestaviVTretjeKolo()
    await klik('Prestavi A – C')
    expect(gumb('Shrani (1)').disabled).toBe(false)
    await klik('2. kolo, sobota 10. 10., prosto')
    expect(gumb('Shrani (1)').disabled).toBe(true)
    expect(noga()).toBe('Najprej potrdi ali prekliči odprti vnos')
  })

  it('napaka pri shranjevanju pusti okno in vnose', async () => {
    vi.mocked(ligeApi.termini).mockRejectedValue(new Error('zavrnjeno'))
    await odpri()
    await prestaviVTretjeKolo()
    await klik('Shrani (1)')
    await cakaj()
    expect(document.querySelector('.termini__noga .napaka')).not.toBeNull()
    expect(gumb('Shrani (1)').disabled).toBe(false)
    expect(zapri).not.toHaveBeenCalled()
  })

  it('Escape gre po plasteh, okno z neshranjenim pa vpraša', async () => {
    await odpri()
    await prestaviVTretjeKolo()
    await klik('Uredi C – D')
    await escape()
    expect(document.querySelector('[data-urejevalnik]')).toBeNull()
    expect(document.activeElement).toBe(gumb('Uredi C – D'))
    await escape()
    expect(okna()).toEqual(['Termini kol', 'Zavrzi spremembe?'])
    await escape()
    expect(okna()).toEqual(['Termini kol'])
    /* Zaprto vprašanje ozadja ne sme sprostiti: okno je še odprto. */
    expect(document.getElementById('koren')?.hasAttribute('inert')).toBe(true)
    await klik('Prekliči')
    await klik('Zavrzi in zapri')
    expect(zapri).toHaveBeenCalledOnce()
  })

  it('brez sprememb se zapre takoj', async () => {
    await odpri()
    await escape()
    expect(zapri).toHaveBeenCalledOnce()
  })

  it('filter ne skrije pravkar prestavljenega srečanja', async () => {
    await odpri()
    await prestaviVTretjeKolo()
    const izbira = document.querySelector('select')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(izbira, 'A')
      izbira.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(gumb('Uredi C – D')).toBeTruthy()
  })

  it('»Pokaži« pri sledi razkrije zloženo kolo in pripelje do srečanja', async () => {
    const odigranoPrej = { ...srecanje(4, 'B', 'D', 1, '2026-10-03', 'KONCANO'), izvirnoKolo: 2 }
    await odpri([...SRECANJA, odigranoPrej])
    expect(document.querySelector('[data-kolo="1"]')).toBeNull()
    await klik('Pokaži B – D')
    expect(document.activeElement).toBe(gumb('Uredi B – D'))
  })
})
