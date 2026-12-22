// @vitest-environment jsdom
/* Zvok in ura naprave mize: zvok med piskoma spi (baterija tablice, 22. 12. 2026), ura se
   osveži enkrat na sekundo, točno ob spremembi izpisa. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

class LazenZvok {
  static zadnji: LazenZvok
  static tonov = 0
  static dovoljen = true
  state = 'suspended'
  currentTime = 0
  destination = {}
  private cakajo: (() => void)[] = []
  constructor() {
    LazenZvok.zadnji = this
  }
  resume() {
    if (LazenZvok.dovoljen) {
      this.state = 'running'
      return Promise.resolve()
    }
    return new Promise<void>((r) => this.cakajo.push(r))
  }
  /* brskalnik po dotiku sprosti zadržane zahteve */
  sprosti() {
    LazenZvok.dovoljen = true
    this.state = 'running'
    this.cakajo.forEach((r) => r())
  }
  suspend() {
    this.state = 'suspended'
    return Promise.resolve()
  }
  createOscillator() {
    return { frequency: { value: 0 }, connect: (x: unknown) => x, start: () => { LazenZvok.tonov++ }, stop: () => undefined }
  }
  createGain() {
    return { gain: { value: 0 }, connect: (x: unknown) => x }
  }
}

describe('zvok naprave', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.useFakeTimers()
    LazenZvok.tonov = 0
    LazenZvok.dovoljen = true
    vi.stubGlobal('AudioContext', LazenZvok)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('po odklepu in po pisku zaspi, pisk ga zbudi', async () => {
    const { odkleniZvok, piskni } = await import('./casovnikNaprave')
    odkleniZvok()
    await vi.advanceTimersByTimeAsync(1000)
    const z = LazenZvok.zadnji
    expect(z.state).toBe('suspended')

    // naslednji dotiki zvoka ne budijo
    odkleniZvok()
    await vi.advanceTimersByTimeAsync(0)
    expect(z.state).toBe('suspended')

    piskni(2)
    await vi.advanceTimersByTimeAsync(700)
    expect(LazenZvok.tonov).toBe(2)
    expect(z.state).toBe('running') // drugi ton še traja
    await vi.advanceTimersByTimeAsync(1000)
    expect(z.state).toBe('suspended')
  })

  it('pisk takoj za piskom ne utihne na pol', async () => {
    const { odkleniZvok, piskni } = await import('./casovnikNaprave')
    odkleniZvok()
    piskni()
    await vi.advanceTimersByTimeAsync(700)
    piskni(2)
    await vi.advanceTimersByTimeAsync(800)
    expect(LazenZvok.zadnji.state).toBe('running')
    expect(LazenZvok.tonov).toBe(3)
  })

  it('zadržan pisk po 3 s odpade in ne zapiska ob dotiku', async () => {
    const { odkleniZvok, piskni } = await import('./casovnikNaprave')
    LazenZvok.dovoljen = false
    odkleniZvok()
    piskni(2)
    await vi.advanceTimersByTimeAsync(5000)
    LazenZvok.zadnji.sprosti()
    await vi.advanceTimersByTimeAsync(0)
    expect(LazenZvok.tonov).toBe(0)
    await vi.advanceTimersByTimeAsync(1000)
    expect(LazenZvok.zadnji.state).toBe('suspended')
  })
})

describe('doNaslednjeSekunde', () => {
  it('čaka do spremembe izpisa, tudi ko začetek ni na celi sekundi ali je v prihodnosti', async () => {
    const { doNaslednjeSekunde } = await import('./casovnikNaprave')
    expect(doNaslednjeSekunde(10_250, 250)).toBe(1005)
    expect(doNaslednjeSekunde(10_900, 250)).toBe(355)
    expect(doNaslednjeSekunde(100, 400)).toBe(305)
  })
})
