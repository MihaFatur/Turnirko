// @vitest-environment jsdom
/* Zasebnost mora povedati, kar Turnirko res počne: YouTube omeni natanko takrat, ko je
   objavljen vsaj en video. Oznaka je tu izmišljena; prave so v pomoc/videi.json. */
import { beforeEach, expect, it, vi } from 'vitest'

import type { Video } from '../pomoc/videi'

const stanje = vi.hoisted(() => ({ oznaka: '' }))

vi.mock('../pomoc/videi.json', async (izvirnik) => {
  const { default: podatki } = await izvirnik<{ default: { videi: Video[] } }>()
  return {
    default: {
      videi: podatki.videi.map((v) => ({
        ...v,
        get youtubeId() {
          return v.stevilka === 4 ? stanje.oznaka : ''
        },
      })),
    },
  }
})

beforeEach(() => {
  vi.resetModules()
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
})

/* Besedilo strani se sestavi ob uvozu, zato ga vsako stanje uvozi znova. */
async function besediloStrani(): Promise<string> {
  const [{ renderToStaticMarkup }, { MemoryRouter }, { PogojiStran }] = await Promise.all([
    import('react-dom/server'),
    import('react-router-dom'),
    import('./PogojiStran'),
  ])
  const vsebnik = document.createElement('div')
  vsebnik.innerHTML = renderToStaticMarkup(
    <MemoryRouter>
      <PogojiStran />
    </MemoryRouter>,
  )
  return vsebnik.textContent!
}

it('brez objavljenih videov YouTuba ne omeni', async () => {
  stanje.oznaka = ''
  const besedilo = await besediloStrani()
  expect(besedilo).toContain('Piškotkov ne uporabljamo.')
  expect(besedilo).not.toMatch(/youtube|google/i)
})

it('z objavljenim videom pove, kdaj se YouTube naloži in kaj prejme', async () => {
  stanje.oznaka = 'preizkus-04'
  const besedilo = await besediloStrani()
  expect(besedilo).toContain('Naloži se šele, ko pritisneš »Predvajaj«')
  expect(besedilo).toContain('prejme tvoj naslov IP in podatke o brskalniku')
  expect(besedilo).toContain('YouTube se naloži šele, ko predvajaš video.')
  expect(besedilo).toContain('Googlovih pravilih o zasebnosti')
})
