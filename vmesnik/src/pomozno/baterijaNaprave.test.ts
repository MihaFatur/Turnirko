import { describe, expect, it } from 'vitest'

import { izUpravitelja, jeNizka } from './baterijaNaprave'

describe('baterija naprave', () => {
  it('raven brskalnika je cel odstotek med 0 in 100', () => {
    expect(izUpravitelja({ level: 0.87, charging: false })).toEqual({ odstotek: 87, polniSe: false })
    // 0,29 · 100 = 28,999…
    expect(izUpravitelja({ level: 0.29, charging: true })).toEqual({ odstotek: 29, polniSe: true })
    expect(izUpravitelja({ level: 1.2, charging: false })?.odstotek).toBe(100)
    expect(izUpravitelja({ level: Number.NaN, charging: false })).toBeNull()
  })

  it('nizka je do 20 %, razen ko se polni', () => {
    expect(jeNizka({ odstotek: 21, polniSe: false })).toBe(false)
    expect(jeNizka({ odstotek: 20, polniSe: false })).toBe(true)
    expect(jeNizka({ odstotek: 5, polniSe: true })).toBe(false)
  })
})
