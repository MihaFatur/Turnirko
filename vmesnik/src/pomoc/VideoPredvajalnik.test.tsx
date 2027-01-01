// @vitest-environment jsdom
/* Videi na strani Pomoč in v članku: kaj je vidno, dokler oznake manjkajo, in da se
   YouTube naloži šele s klikom. Oznake so tu izmišljene; prave so v videi.json. */
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Clanek } from './tipi'
import type { Video } from './videi'
import { VideiPomoci, VideoClanka } from './VideoPredvajalnik'
import { VsebinaClanka } from './VsebinaClanka'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const stanje = vi.hoisted(() => ({
  oznake: {} as Record<number, string>,
  branje: false,
  vprasanjOBranju: 0,
}))

vi.mock('./videi.json', async (izvirnik) => {
  const { default: podatki } = await izvirnik<{ default: { videi: Video[] } }>()
  return {
    default: {
      videi: podatki.videi.map((v) => ({
        ...v,
        get youtubeId() {
          return stanje.oznake[v.stevilka] ?? ''
        },
      })),
    },
  }
})

vi.mock('../pomozno/useBranjeListkov', () => ({
  useBranjeListkovNaVoljo: () => {
    stanje.vprasanjOBranju++
    return stanje.branje
  },
}))

/* Vsak video ima svojo oznako: »preizkus-07« … */
const oznaka = (stevilka: number) => `preizkus-${String(stevilka).padStart(2, '0')}`
const vse = () => Object.fromEntries(Array.from({ length: 13 }, (_, i) => [i, oznaka(i)]))

let vsebnik: HTMLDivElement
let koren: Root

beforeEach(() => {
  Object.assign(stanje, { oznake: vse(), branje: false, vprasanjOBranju: 0 })
  Element.prototype.scrollIntoView = () => {} // jsdom ga nima, matchMedia tudi ne
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  vsebnik = document.createElement('div')
  document.body.append(vsebnik)
  koren = createRoot(vsebnik)
})

afterEach(() => {
  act(() => koren.unmount())
  vsebnik.remove()
})

const izrisi = (vsebina: ReactNode) => act(() => koren.render(vsebina))
const klikni = (el: Element) => act(() => (el as HTMLElement).click())
const okvirji = () => [...vsebnik.querySelectorAll('iframe')]
const vrstica = (naslov: string) =>
  [...vsebnik.querySelectorAll('.video-vrstica')].find((v) => v.textContent!.includes(naslov))!
const naslovi = () => [...vsebnik.querySelectorAll('.video-vrstica strong')].map((n) => n.textContent)

describe('razdelek »Videi«', () => {
  it('brez oznak ne pokaže nič in strežnika nič ne vpraša', () => {
    stanje.oznake = {}
    izrisi(<VideiPomoci />)
    expect(vsebnik.innerHTML).toBe('')
    expect(stanje.vprasanjOBranju).toBe(0)
  })

  it('uvod je naslovnica, pod njim so kratki po vrsti', () => {
    stanje.branje = true
    izrisi(<VideiPomoci />)
    expect(vsebnik.querySelector('.video-naslovnica__naslov')!.textContent).toBe('Cel turnir v petih minutah')
    expect([...vsebnik.querySelectorAll('.video-vrstica__st')].map((s) => Number(s.textContent))).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ])
    expect(vsebnik.textContent).toContain('13 videov · 39 minut')
  })

  it('pokaže samo videe, ki že imajo oznako, in skupine brez videa ne', () => {
    stanje.oznake = { 0: oznaka(0) }
    izrisi(<VideiPomoci />)
    expect(vsebnik.textContent).toContain('1 video · 5 minut')
    expect(vsebnik.querySelector('.pomoc-videi__skupina')).toBeNull()

    stanje.oznake = { 3: oznaka(3) }
    izrisi(<VideiPomoci key="brez-uvoda" />)
    expect(vsebnik.querySelector('.video-naslovnica')).toBeNull()
    expect(naslovi()).toEqual(['Prijava igralcev'])
  })

  it('cel naslov namesto oznake šteje kot prazno', () => {
    stanje.oznake = { 0: `https://youtu.be/${oznaka(0)}` }
    izrisi(<VideiPomoci />)
    expect(vsebnik.innerHTML).toBe('')
  })

  it('branje listkov vidi samo tisti, ki funkcijo ima', () => {
    izrisi(<VideiPomoci />)
    expect(naslovi()).not.toContain('Branje listkov s fotografije')
    expect(vsebnik.textContent).toContain('12 videov')

    stanje.branje = true
    izrisi(<VideiPomoci key="z-branjem" />)
    expect(naslovi()).toContain('Branje listkov s fotografije')
  })
})

describe('predvajanje', () => {
  it('YouTuba pred klikom ni nikjer, s klikom se naloži okvir', () => {
    izrisi(<VideiPomoci />)
    expect(okvirji()).toHaveLength(0)
    /* Beseda je na strani, naslova ni: brskalnik se z YouTubom ne poveže. */
    expect(vsebnik.textContent).toContain('5:07 · YouTube')
    expect(vsebnik.innerHTML).not.toMatch(/youtube-nocookie|youtube\.com|youtu\.be|ytimg|google/i)

    klikni(vsebnik.querySelector('.video-naslovnica__gumb')!)
    const [okvir] = okvirji()
    expect(new URL(okvir.src).host).toBe('www.youtube-nocookie.com')
    expect(new URL(okvir.src).pathname).toBe(`/embed/${oznaka(0)}`)
    /* Strežnik pošilja »same-origin«; brez tega atributa YouTube javi napako 153. */
    expect(okvir.getAttribute('referrerpolicy')).toBe('strict-origin-when-cross-origin')
    expect(okvir.allowFullscreen).toBe(true)
    expect(okvir.title).toBe('Video: Cel turnir v petih minutah')
    expect(document.activeElement).toBe(okvir)
  })

  it('naenkrat teče en sam video, »Zapri« ga konča', () => {
    izrisi(<VideiPomoci />)
    klikni(vsebnik.querySelector('.video-naslovnica__gumb')!)
    klikni(vrstica('Nosilci in žreb'))
    expect(okvirji().map((o) => new URL(o.src).pathname)).toEqual([`/embed/${oznaka(4)}`])
    expect(vsebnik.querySelector('.video-naslovnica')).not.toBeNull()
    expect(vrstica('Nosilci in žreb').getAttribute('aria-expanded')).toBe('true')
    expect(vrstica('Nosilci in žreb').textContent).toContain('Zapri')

    klikni(vrstica('Nosilci in žreb'))
    expect(okvirji()).toHaveLength(0)
    expect(vrstica('Nosilci in žreb').getAttribute('aria-expanded')).toBe('false')
  })
})

describe('video v članku', () => {
  it('ima številko, naslov in dolžino; brez oznake ga ni', () => {
    izrisi(<VideoClanka stevilka={5} />)
    expect(vsebnik.textContent).toBe('Video 5 · YouTubeTisk za dvorano2:17Predvajaj')
    izrisi(<VideoClanka stevilka={0} />)
    expect(vsebnik.textContent).toContain('Uvodni video')

    stanje.oznake = {}
    izrisi(<VideoClanka key="brez" stevilka={5} />)
    expect(vsebnik.innerHTML).toBe('')
  })

  it('o branju listkov vpraša samo ob videu o branju listkov', () => {
    izrisi(<VideoClanka stevilka={9} />)
    expect(stanje.vprasanjOBranju).toBe(0)
    izrisi(<VideoClanka stevilka={10} />)
    expect(vsebnik.innerHTML).toBe('')
    stanje.branje = true
    izrisi(<VideoClanka key="z-branjem" stevilka={10} />)
    expect(vsebnik.textContent).toContain('Branje listkov s fotografije')
  })

  /* Predal pomoči zamenja članek na istem mestu; video prejšnjega ne sme teči naprej. */
  it('ob skoku na drug članek se ustavi', () => {
    const clanek = (id: string, video: number): Clanek => ({
      id,
      naslov: id,
      poglavje: 'turnir',
      kratko: id,
      vsebina: [{ tip: 'video', video }],
    })
    izrisi(<VsebinaClanka clanek={clanek('prvi', 3)} predpona="t" />)
    klikni(vsebnik.querySelector('.video-vrstica')!)
    expect(okvirji()).toHaveLength(1)
    izrisi(<VsebinaClanka clanek={clanek('drugi', 4)} predpona="t" />)
    expect(okvirji()).toHaveLength(0)
    expect(vsebnik.textContent).toContain('Nosilci in žreb')
  })
})
