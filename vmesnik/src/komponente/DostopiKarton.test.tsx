// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { PredlogIgralcaDto, RacunIgralcaDto } from '../api/tipi'
import { DostopiKarton } from './DostopiKarton'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const PREDLOG: PredlogIgralcaDto = {
  idIgralec: 4, polnoIme: 'Tine Primer', klub: null, zeImaRacun: false, cakaDrugRacun: false,
  datumRojstva: '2006-01-01', natancnostDatuma: 'SAMO_LETNIK', datumSeUjema: true,
}

const RACUN: RacunIgralcaDto = {
  id: 1, email: 'tine@primer.test', vloga: 'IGRALEC', prijavljenoIme: 'Tine', prijavljeniPriimek: 'Primer',
  klubZelja: null, idKlub: null, klub: null, status: 'CAKA', aktiven: true, idIgralec: null, imeIgralca: null,
  prijavljeniDatumRojstva: '2006-03-15', emailPotrjen: true, skrbnikPotrjen: null, virPovezave: null,
  povezanOb: null, ustvarjenOb: '2026-12-29T10:00:00',
  narocnina: { paket: 'BREZPLACNO', status: null, ciklus: null, obdobjeDo: null, veljavna: false },
  predlogi: [PREDLOG], razlogCakanja: 'V šifrantu je samo letnik 2006.', niMojZapis: false, branjeListkov: false,
  zadnjaPrijava: null,
  prijavNaZadnjih30Dni: 0, poraba: null, dnevnik: [],
}

let vsebnik: HTMLDivElement
let koren: Root

async function izrisi(racun: RacunIgralcaDto) {
  await act(async () => {
    koren.render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <DostopiKarton racun={racun} igralciZRacunom={new Set()} obvestilo={null} naObvestilo={() => {}} />
      </QueryClientProvider>,
    )
  })
}

const gumb = (napis: string) =>
  [...vsebnik.querySelectorAll('button')].find((g) => g.textContent === napis) as HTMLButtonElement
const potrdi = () => gumb('Potrdi dostop')
const klikni = (napis: string) => act(async () => gumb(napis).click())

/* Klici, ki računu kaj spremenijo (branja seznamov ne štejejo). */
const spremembe = () =>
  vi
    .mocked(fetch)
    .mock.calls.filter(([, nastavitve]) => nastavitve?.method === 'POST')
    .map(([naslov]) => String(naslov).replace(/^.*\/racuni/, '/racuni'))

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => [] }) as unknown as Response))
  vsebnik = document.createElement('div')
  document.body.appendChild(vsebnik)
  koren = createRoot(vsebnik)
})

afterEach(() => {
  act(() => koren.unmount())
  vsebnik.remove()
  vi.unstubAllGlobals()
})

describe('karton zahteve igralca', () => {
  it('pokaže razlog, oba datuma in kaj potrditev zapiše', async () => {
    await izrisi({ ...RACUN, idIgralec: 4, imeIgralca: 'Tine Primer' })
    expect(vsebnik.textContent).toContain('V šifrantu je samo letnik 2006.')
    expect(vsebnik.textContent).toContain('Datum rojstva ob registraciji: 15. 3. 2006')
    expect(vsebnik.textContent).toContain('samo letnik 2006')
    expect(vsebnik.textContent).toContain('zapiše datum rojstva 15. 3. 2006')
    expect(vsebnik.textContent).toContain('Do odločitve račun deluje kot povezan')
    expect(potrdi().disabled).toBe(false)
  })

  it('igralca z drugim datumom rojstva ne izbere vnaprej', async () => {
    await izrisi({
      ...RACUN,
      predlogi: [{ ...PREDLOG, datumRojstva: '1999-05-05', natancnostDatuma: 'TOCEN', datumSeUjema: false }],
    })
    expect(vsebnik.textContent).toContain('se ne ujema')
    expect(potrdi().disabled).toBe(true)
  })

  it('zapisa, ki ga je oseba ob registraciji zavrnila, ne izbere vnaprej', async () => {
    await izrisi({ ...RACUN, niMojZapis: true })
    expect(potrdi().disabled).toBe(true)
  })
})

/* Branje listkov je v preizkusu: admin ga odpira po računih (V89). */
describe('stikalo Branje listkov', () => {
  const ORGANIZATOR: RacunIgralcaDto = { ...RACUN, id: 7, vloga: 'ORGANIZATOR', status: 'POTRJEN', predlogi: [] }

  it('je samo pri potrjenem organizatorju', async () => {
    await izrisi(ORGANIZATOR)
    expect(gumb('Branje listkov').getAttribute('aria-pressed')).toBe('false')
    for (const drug of [
      { ...ORGANIZATOR, status: 'CAKA' as const },
      { ...ORGANIZATOR, status: 'ZAVRNJEN' as const },
      { ...ORGANIZATOR, vloga: 'IGRALEC' as const },
      { ...ORGANIZATOR, vloga: 'ADMIN' as const },
    ]) {
      await izrisi(drug)
      expect(gumb('Branje listkov'), `${drug.vloga} ${drug.status}`).toBeUndefined()
    }
  })

  it('vklopi z enim klikom', async () => {
    await izrisi(ORGANIZATOR)
    await klikni('Branje listkov')
    expect(spremembe()).toEqual(['/racuni/7/branje-listkov?vrednost=true'])
  })

  it('izklopi šele po potrditvi, ki pove za sodnike', async () => {
    await izrisi({ ...ORGANIZATOR, branjeListkov: true })
    expect(gumb('Branje listkov').getAttribute('aria-pressed')).toBe('true')
    await klikni('Branje listkov')
    expect(spremembe()).toEqual([])
    expect(vsebnik.textContent).toContain('tudi slikanje sodnikov')

    await klikni('Prekliči')
    expect(gumb('Izklopi branje')).toBeUndefined()

    await klikni('Branje listkov')
    await klikni('Izklopi branje')
    expect(spremembe()).toEqual(['/racuni/7/branje-listkov?vrednost=false'])
    expect(gumb('Izklopi branje')).toBeUndefined()
  })

  it('potrjen izklop ostane izklop, tudi če je branje medtem že izklopljeno', async () => {
    await izrisi({ ...ORGANIZATOR, branjeListkov: true })
    await klikni('Branje listkov')
    // izklop iz drugega zavihka: seznam se osveži, vprašanje v kartonu še stoji
    await izrisi({ ...ORGANIZATOR, branjeListkov: false })
    await klikni('Izklopi branje')
    expect(spremembe()).toEqual(['/racuni/7/branje-listkov?vrednost=false'])
  })
})
