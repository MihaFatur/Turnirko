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
  predlogi: [PREDLOG], razlogCakanja: 'V šifrantu je samo letnik 2006.', niMojZapis: false, zadnjaPrijava: null,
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

const potrdi = () =>
  [...vsebnik.querySelectorAll('button')].find((g) => g.textContent === 'Potrdi dostop') as HTMLButtonElement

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
