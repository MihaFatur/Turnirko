// @vitest-environment jsdom
/* Glava strani turnirja in predal »Uredi turnir« (DESIGN.md 4f): kaj vidi kdo in
   kam se vrne fokus. Stanja so ista kot na razvojni poti /dev/glava-turnirja. */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { NapakaStreznika } from '../api/odjemalec'
import { branjeListkovApi, dogodkiApi, mizeApi, stupaApi, turnirjiApi } from '../api/zahteve'
import {
  ID_TURNIRJA,
  STANJA,
  mrezaKategorije,
  uporabnikStanja,
  type StanjeGlave,
} from '../dev/glavaTurnirjaPodatki'
import { TEKME } from '../dev/zdajNaMizahPodatki'
import { GlavaTelefonaKontekst } from '../komponente/GlavaTelefona'
import { TurnirStran } from './TurnirStran'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let stanje: StanjeGlave

vi.mock('../avtentikacija/AvtentikacijaKontekst', () => ({
  useAvtentikacija: () => {
    const uporabnik = uporabnikStanja(stanje.vloga)
    return {
      uporabnik,
      jeAdmin: uporabnik?.vloga === 'ADMIN',
      jeOrganizator: uporabnik?.vloga === 'ORGANIZATOR',
      smemUrejati: (idLastnik: number | null) =>
        uporabnik?.vloga === 'ADMIN' || (uporabnik !== null && uporabnik.id === idLastnik),
    }
  },
}))

let vsebnik: HTMLDivElement
let glavaTelefona: HTMLDivElement
let zavihkiTelefona: HTMLDivElement
let koren: Root

beforeEach(() => {
  vsebnik = document.createElement('div')
  glavaTelefona = document.createElement('div')
  zavihkiTelefona = document.createElement('div')
  document.body.append(glavaTelefona, zavihkiTelefona, vsebnik)
  koren = createRoot(vsebnik)
  /* Kar ni nadomeščeno (knjižnica logotipov, mize v živo), obvisi v nalaganju. */
  vi.stubGlobal('fetch', () => new Promise(() => {}))
  vi.spyOn(turnirjiApi, 'najdi').mockImplementation(async () => stanje.turnir)
  vi.spyOn(turnirjiApi, 'dogodki').mockImplementation(async () => {
    if (stanje.dogodki === 'nalaganje') return new Promise(() => {})
    if (stanje.dogodki === 'napaka') throw new Error('napaka')
    return stanje.dogodki
  })
  vi.spyOn(turnirjiApi, 'pokrovitelji').mockResolvedValue([])
  vi.spyOn(dogodkiApi, 'mreza').mockImplementation(async (id) => {
    const dogodki = stanje.dogodki as Exclude<StanjeGlave['dogodki'], string>
    return mrezaKategorije(dogodki.find((d) => d.id === id)!)
  })
  vi.spyOn(stupaApi, 'povzetekPrepisa').mockImplementation(async () => stanje.prepis)
  vi.spyOn(branjeListkovApi, 'stanje').mockResolvedValue({ omogoceno: true, razlog: null })
})

afterEach(() => {
  act(() => koren.unmount())
  vsebnik.remove()
  glavaTelefona.remove()
  zavihkiTelefona.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function izrisi(kljuc: string, telefon = false) {
  stanje = STANJA[kljuc]
  vi.stubGlobal('matchMedia', () => ({
    matches: telefon,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  const odjemalec = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  await act(async () => {
    koren.render(
      <QueryClientProvider client={odjemalec}>
        <GlavaTelefonaKontekst.Provider
          value={{
            nastaviNazaj: () => {},
            ciljDejanj: glavaTelefona,
            ciljNaslova: null,
            ciljZavihkov: zavihkiTelefona,
          }}
        >
          <MemoryRouter initialEntries={[`/turnirji/${ID_TURNIRJA}`]}>
            <Routes>
              <Route path="/turnirji/:id" element={<TurnirStran />} />
              <Route path="*" element={<p>druga stran</p>} />
            </Routes>
          </MemoryRouter>
        </GlavaTelefonaKontekst.Provider>
      </QueryClientProvider>,
    )
  })
  /* TanStack Query obvešča z odlogom (setTimeout 0); mreže kandidatov in prepis
     pridejo šele po turnirju in dogodkih, zato več krogov. */
  for (let i = 0; i < 5; i++) await krog()
}
const krog = () =>
  act(async () => {
    await new Promise((naprej) => setTimeout(naprej, 0))
  })

const besedila = (izbirnik: string, kje: ParentNode = document) =>
  [...kje.querySelectorAll(izbirnik)].map((e) => e.textContent)
const dejanja = () => besedila('.turnir-glava__dejanja > *')
const okno = () => document.querySelector<HTMLElement>('[role="dialog"]')
const gumb = (napis: string, kje: ParentNode = document) =>
  [...kje.querySelectorAll<HTMLElement>('button, a')].find((e) => e.textContent === napis)
const klikni = (e: HTMLElement | undefined) =>
  act(async () => {
    e!.focus()
    e!.click()
  })
const escape = () =>
  act(async () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  })

describe('vrstica pod imenom turnirja', () => {
  it.each([
    ['prazen', ['+ Nov dogodek', 'Uredi turnir']],
    ['pred-zrebom', ['+ Nov dogodek', 'Odpri mize', 'Uredi turnir']],
    ['zreb-narejen', ['Odpri mize', '+ Nov dogodek', 'Uredi turnir']],
    ['v-teku', ['Odpri mize', '+ Nov dogodek', 'Uredi turnir']],
    ['vse-odigrano', ['Zaključi turnir', 'Odpri mize', '+ Nov dogodek', 'Uredi turnir']],
    ['dolgo-ime', ['Odpri mize', '+ Nov dogodek', 'Prepis v Stupo (12)', 'Uredi turnir']],
    ['zakljucen', ['Uredi turnir']],
    ['zakljucen-prepis', ['Prepis v Stupo (12)', 'Uredi turnir']],
    ['uvozen', ['Uredi turnir']],
    ['nalaganje', ['Uredi turnir']],
    ['napaka', ['Uredi turnir']],
    ['gledalec', []],
  ])('%s', async (kljuc, pricakovana) => {
    await izrisi(kljuc)
    expect(dejanja()).toEqual(pricakovana)
    expect(document.querySelectorAll('.turnir-glava .gumb--glavni').length).toBeLessThanOrEqual(1)
  })

  it('modri je prvi gumb vrstice', async () => {
    await izrisi('vse-odigrano')
    expect(besedila('.gumb--glavni')).toEqual(['Zaključi turnir'])
  })

  it('brez dejanj vsebnika dejanj ni, napredek pa ostane', async () => {
    await izrisi('gledalec')
    expect(document.querySelector('.turnir-glava__dejanja')).toBeNull()
    expect(document.querySelector('.turnir-glava__napredek')?.textContent).toContain('37 / 84')
  })

  it.each([
    ['vse-odigrano', false],
    ['zakljucen', true],
  ])('palica dobi končno barvo šele ob zaključenem turnirju (%s)', async (kljuc, koncana) => {
    await izrisi(kljuc)
    const polnilo = document.querySelector('.turnir-glava .palica__polnilo')
    expect(polnilo?.classList.contains('palica__polnilo--koncan')).toBe(koncana)
  })

  it('pred žrebom napredka ni', async () => {
    await izrisi('pred-zrebom')
    expect(document.querySelector('.turnir-glava__napredek')).toBeNull()
  })

  it('na telefonu je »Uredi turnir« v lepljivi glavi in ne v vrstici', async () => {
    await izrisi('v-teku', true)
    expect(dejanja()).toEqual(['Odpri mize', '+ Nov dogodek'])
    expect(besedila('button', glavaTelefona)).toEqual(['Uredi turnir'])
  })

  it('gost na telefonu nima nobenega gumba za urejanje', async () => {
    await izrisi('gledalec', true)
    expect(dejanja()).toEqual([])
    expect(glavaTelefona.textContent).toBe('')
  })
})

describe('predal »Uredi turnir«', () => {
  async function odpri(kljuc: string, telefon = false) {
    await izrisi(kljuc, telefon)
    await klikni(gumb('Uredi turnir'))
  }
  const postavke = () => besedila('.predal-turnirja__postavka > span:first-child')
  const opisZaklenjene = (napis: string) => {
    const g = gumb(napis, okno()!) as HTMLButtonElement
    expect(g.disabled).toBe(true)
    return document.getElementById(g.getAttribute('aria-describedby')!)?.textContent
  }

  it('admin med igro dobi vse skupine', async () => {
    await odpri('predal-admin')
    expect(besedila('.predal-turnirja__skupina h3')).toEqual([
      'Podatki in videz', 'Tisk in listki', 'Stupa', 'Konec turnirja',
    ])
    expect(postavke()).toEqual([
      'Osnovni podatki', 'Logotip', 'Pokrovitelji', 'Organizatorji',
      'Žreb skupin za tiskanje', 'Izločilni žreb za tiskanje', 'Branje listkov',
      'Prepis v Stupo', 'Prenesi žreb iz Stupe',
      'Zaključi turnir',
    ])
    expect(besedila('.predal-turnirja__stevec')).toEqual(['12 čaka'])
  })

  it('organizator nima ne organizatorjev ne prenosa žreba', async () => {
    await odpri('predal')
    expect(postavke()).toEqual([
      'Osnovni podatki', 'Logotip', 'Pokrovitelji',
      'Žreb skupin za tiskanje', 'Branje listkov', 'Zaključi turnir',
    ])
  })

  it('uvožen turnir: samo videz, adminu še organizatorji', async () => {
    await odpri('uvozen')
    expect(postavke()).toEqual(['Logotip', 'Pokrovitelji'])
    await escape()
    act(() => koren.unmount())
    koren = createRoot(vsebnik)
    await odpri('uvozen-admin')
    expect(postavke()).toEqual(['Logotip', 'Pokrovitelji', 'Organizatorji'])
  })

  it('zaklenjeno ostane vidno in pove razlog', async () => {
    await odpri('predal')
    expect(opisZaklenjene('Osnovni podatki')).toBe(
      'Zaklenjeno, ker je žreb narejen. Uradno tekmovanje (NTZS).',
    )
    expect(opisZaklenjene('Zaključi turnir')).toBe(
      'Mogoče šele, ko so zaključene vse kategorije.'
        + ' Ni še odigrano: TOP U-19. Vpiši manjkajoče izide.',
    )
  })

  it('odvečna kategorija: razlog jo poimenuje in pove, kje jo izbrisati', async () => {
    await odpri('predal-odvecna')
    expect(opisZaklenjene('Zaključi turnir')).toBe(
      'Mogoče šele, ko so zaključene vse kategorije.'
        + ' Brez žreba: Ženske U-15. Če je kategorija odveč, jo odpri in pod »Uredi dogodek«'
        + ' izbriši, sicer izvedi žreb in jo odigraj.',
    )
  })

  it('žreb pred datumom že zaklene osnovne podatke', async () => {
    await odpri('zreb-narejen')
    expect((gumb('Osnovni podatki', okno()!) as HTMLButtonElement).disabled).toBe(true)
  })

  it('pred žrebom so osnovni podatki omogočeni in povedo raven', async () => {
    await odpri('predal-priprava')
    expect((gumb('Osnovni podatki', okno()!) as HTMLButtonElement).disabled).toBe(false)
    expect(besedila('.predal-turnirja__pojasnilo')[0]).toBe('Uradno tekmovanje (NTZS).')
  })

  it('ko je vse odigrano, zaključek vodi v potrditev', async () => {
    await odpri('predal-konec')
    expect(besedila('.predal-turnirja__stevec')).toEqual([])
    await klikni(gumb('Zaključi turnir', okno()!))
    expect(okno()?.getAttribute('aria-label')).toBe('Zaključek turnirja')
  })

  it('povezava zapre predal in odpre stran', async () => {
    await odpri('predal')
    await klikni(gumb('Žreb skupin za tiskanje', okno()!))
    expect(okno()).toBeNull()
    expect(vsebnik.textContent).toContain('druga stran')
  })

  it.each([
    ['namizje', false],
    ['telefon', true],
  ])('po oknu iz predala se fokus vrne na »Uredi turnir« (%s)', async (_ime, telefon) => {
    await odpri('predal', telefon)
    const sprozilec = gumb('Uredi turnir')
    expect(okno()?.contains(document.activeElement)).toBe(true)
    await klikni(gumb('Logotip', okno()!))
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1)
    expect(okno()?.getAttribute('aria-label')).not.toBe('Uredi turnir')
    await escape()
    expect(okno()).toBeNull()
    expect(document.activeElement).toBe(sprozilec)
  })
})

describe('zaključek turnirja', () => {
  /* Kategorijo je med tem dodal kdo drug: seznam na zaslonu je še brez nje. */
  it('po zavrnitvi pove razlog strežnika in osveži kategorije', async () => {
    const razlog = 'Turnirja še ni mogoče zaključiti. Brez žreba: Ženske U-15.'
    const zakljuci = vi.spyOn(turnirjiApi, 'zakljuci').mockImplementation(async () => {
      stanje = STANJA['predal-odvecna']
      throw new NapakaStreznika(409, 'Conflict', razlog)
    })
    await izrisi('vse-odigrano')
    expect(vsebnik.textContent).not.toContain('Ženske U-15')

    await klikni(gumb('Zaključi turnir'))
    await klikni(gumb('Zaključi turnir', okno()!))
    for (let i = 0; i < 5; i++) await krog()

    expect(zakljuci).toHaveBeenCalledExactlyOnceWith(ID_TURNIRJA)
    expect(besedila('.napaka')).toEqual([razlog])
    expect(besedila('a[href="/dogodki/2"]').join()).toContain('Ženske U-15')
    /* Odvečna kategorija vrne turnir v pripravo: glavni gumb ni več zaključek. */
    expect(dejanja()).not.toContain('Zaključi turnir')
  })
})

describe('blok »Zdaj na mizah«', () => {
  it.each([
    ['namizje', false],
    ['telefon', true],
  ])('stoji za dogodki, v »Zanimivostih« ga ni (%s)', async (_ime, telefon) => {
    vi.spyOn(mizeApi, 'vZivo').mockResolvedValue(TEKME)
    vi.spyOn(turnirjiApi, 'statistika').mockImplementation(() => new Promise(() => {}))
    await izrisi('gledalec', telefon)
    const blok = () => document.querySelector('.zdaj-na-mizah')
    /* Tekme v živo se vprašajo šele, ko je znano, da turnir teče. */
    for (let i = 0; i < 50 && !blok(); i++) await krog()
    const dogodek = document.querySelector('a[href="/dogodki/1"]')!
    expect(dogodek.compareDocumentPosition(blok()!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    await klikni(gumb('Zanimivosti'))
    expect(blok()).toBeNull()
    await klikni(gumb('Kategorije'))
    expect(blok()).not.toBeNull()
  })
})
