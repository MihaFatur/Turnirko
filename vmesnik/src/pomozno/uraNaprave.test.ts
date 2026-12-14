/* Ura naprave mize se izpiše v slovenskem času, ne v časovnem pasu tablice (lastnik
   14. 12. 2026: tablica je kazala 22:50 namesto 10:50). */
import { describe, expect, it } from 'vitest'

import { uraIzpis, uraMinute } from './uraNaprave'

describe('ura naprave', () => {
  it('pozimi je Ljubljana UTC+1', () => {
    expect(uraIzpis(Date.UTC(2026, 11, 14, 9, 50))).toBe('10:50')
  })

  it('poleti je Ljubljana UTC+2', () => {
    expect(uraIzpis(Date.UTC(2026, 6, 1, 8, 50))).toBe('10:50')
  })

  it('polnoč je 00, ne 24, in ure so dvomestne', () => {
    expect(uraMinute(Date.UTC(2026, 11, 14, 23, 5))).toEqual({ hh: '00', mm: '05' })
    expect(uraIzpis(Date.UTC(2026, 11, 14, 7, 3))).toBe('08:03')
  })
})
