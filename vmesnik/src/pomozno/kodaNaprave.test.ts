import { describe, expect, it } from 'vitest'

import { ABECEDA_KODE, VRSTE_TIPKOVNICE, kodaIzQr, ociscenaKoda } from './kodaNaprave'

describe('koda naprave', () => {
  it('očisti vnos: velike črke, brez »-«, brez dvoumnih znakov, največ 8', () => {
    expect(ociscenaKoda('abcd-efgh')).toBe('ABCDEFGH')
    expect(ociscenaKoda(' ab cd ')).toBe('ABCD')
    // 0, O, 1 in I niso v abecedi kode
    expect(ociscenaKoda('O0I1AB')).toBe('AB')
    expect(ociscenaKoda('ABCDEFGHJK')).toBe('ABCDEFGH')
  })

  it('prebere kodo iz QR organizatorja ali gole kode', () => {
    expect(kodaIzQr('https://turnirko-nt.si/n/ABCDEFGH')).toBe('ABCDEFGH')
    expect(kodaIzQr('https://test.turnirko-nt.si/n/abcd2345/')).toBe('ABCD2345')
    expect(kodaIzQr('ABCD-EFGH')).toBe('ABCDEFGH')
    // QR na hrbtu listka in tuje povezave niso koda mize
    expect(kodaIzQr('https://turnirko-nt.si/s/9f3a')).toBeNull()
    expect(kodaIzQr('https://example.com/')).toBeNull()
    // dvoumen znak ni »popravljen« v drugo kodo
    expect(kodaIzQr('https://turnirko-nt.si/n/ABCDEFG0')).toBeNull()
  })

  it('tipkovnica ima vsak znak abecede natanko enkrat', () => {
    const tipke = VRSTE_TIPKOVNICE.flat()
    expect(tipke).toHaveLength(ABECEDA_KODE.length)
    expect([...tipke].sort().join('')).toBe([...ABECEDA_KODE].sort().join(''))
  })
})
