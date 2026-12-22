import { describe, expect, it } from 'vitest'

import {
  besedaPotrditve,
  CAKA,
  ekipeVnosov,
  igra,
  izberiCilj,
  jePrestavljeno,
  odigranoKolo,
  opozoriloPrestavitve,
  oznakaSrecanja,
  plosciceKol,
  predlogUre,
  spremeniDan,
  zacetniOsnutek,
  zasedenostV,
  type StanjeTerminov,
  type VnosKola,
  type VnosSrecanja,
} from './srecanjaPoKolih'

function vnos(
  id: number,
  domaci: string,
  gost: string,
  kolo: number | null,
  ostalo: Partial<VnosSrecanja> = {},
): VnosSrecanja {
  return {
    id, domaci, gost, izvirnoKolo: kolo ?? 1, kolo, datum: null, ura: '', uraVKolu: 0, razlog: '',
    odigrano: false, smeCakati: true, ...ostalo,
  }
}

const kolo = (st: number, datum: string, ura = '18:00', dodano = false): VnosKola => ({ kolo: st, datum, ura, dodano })

describe('vnos srečanja', () => {
  it('prestavljeno je, kar ni v kolu iz žreba ali čaka na termin', () => {
    expect(jePrestavljeno(vnos(1, 'A', 'B', 2))).toBe(false)
    expect(jePrestavljeno(vnos(1, 'A', 'B', 3, { izvirnoKolo: 2 }))).toBe(true)
    expect(jePrestavljeno(vnos(1, 'A', 'B', null, { izvirnoKolo: 2 }))).toBe(true)
  })

  it('ekipa igra doma ali v gosteh', () => {
    const s = vnos(1, 'Žalec', 'Celje', 1)
    expect(igra(s, 'Žalec')).toBe(true)
    expect(igra(s, 'Celje')).toBe(true)
    expect(igra(s, 'Velenje')).toBe(false)
    expect(oznakaSrecanja(s)).toBe('Žalec – Celje')
  })

  it('imena ekip so brez ponovitev in po slovenski abecedi', () => {
    const vnosi = [vnos(1, 'Žalec', 'Celje', 1), vnos(2, 'Čatež', 'Žalec', 1), vnos(3, 'Zreče', 'Celje', 2)]
    expect(ekipeVnosov(vnosi)).toEqual(['Celje', 'Čatež', 'Zreče', 'Žalec'])
  })

  it('prazno kolo ni odigrano', () => {
    const vnosi = [vnos(1, 'A', 'B', 1, { odigrano: true }), vnos(2, 'C', 'D', 2)]
    expect(odigranoKolo(vnosi, 1)).toBe(true)
    expect(odigranoKolo(vnosi, 2)).toBe(false)
    expect(odigranoKolo(vnosi, 3)).toBe(false)
  })
})

describe('zasedenost kola', () => {
  const ab = vnos(1, 'A', 'B', 1)
  const ac = vnos(2, 'A', 'C', 2)
  const bd = vnos(3, 'B', 'D', 3)
  const vnosi = [ab, ac, bd]

  it('ekipa, ki v ciljnem kolu že igra', () => {
    expect(zasedenostV(ab, 2, vnosi, 1)).toEqual([{ ekipa: 'A', druga: [ac] }])
    expect(zasedenostV(ab, 3, vnosi, 1)).toEqual([{ ekipa: 'B', druga: [bd] }])
  })

  it('srečanje samo sebe ne šteje', () => {
    expect(zasedenostV(ab, 1, vnosi, 1)).toEqual([])
  })

  it('liga z dvema urama v kolu prenese dve srečanji ekipe', () => {
    expect(zasedenostV(ab, 2, vnosi, 2)).toEqual([])
  })
})

/* Tri kola: v drugem igrata A in B vsak svoje srečanje ob 18.00, v tretjem nobeden. */
function primer(ostalo: Partial<StanjeTerminov> = {}): StanjeTerminov {
  return {
    kola: [kolo(1, '2026-10-03'), kolo(2, '2026-10-10'), kolo(3, '2026-10-17', '17:00')],
    srecanja: [
      vnos(1, 'A', 'B', 1), vnos(2, 'C', 'D', 1),
      vnos(3, 'A', 'C', 2), vnos(4, 'B', 'D', 2),
      vnos(5, 'C', 'D', 3),
    ],
    ...ostalo,
  }
}

describe('predlog ure', () => {
  const ab = primer().srecanja[0]

  it('prost dan: ura kola', () => {
    expect(predlogUre(ab, 3, '2026-10-17', primer(), null)).toBe('17:00')
  })

  it('zaseden dan: zadnje srečanje ene od ekip + 90 minut', () => {
    expect(predlogUre(ab, 2, '2026-10-10', primer(), null)).toBe('19:30')
    const stanje = primer()
    stanje.srecanja.push(vnos(6, 'B', 'C', 2, { izvirnoKolo: 3, ura: '19:30' }))
    expect(predlogUre(ab, 2, '2026-10-10', stanje, null)).toBe('21:00')
  })

  it('šteje dan in ne kolo: srečanje drugega kola na isti dan', () => {
    const stanje = primer()
    stanje.kola[2].datum = '2026-10-10'
    expect(predlogUre(ab, 3, '2026-10-10', stanje, null)).toBe('19:30')
    /* V drugem kolu ekipi igrata, izbrani dan pa ne. */
    expect(predlogUre(ab, 2, '2026-10-11', primer(), null)).toBe('18:00')
  })

  it('po 22.00 predloga ni; natanko 22.00 je še v redu', () => {
    const stanje = primer()
    stanje.kola[1].ura = '20:30'
    expect(predlogUre(ab, 2, '2026-10-10', stanje, null)).toBe('22:00')
    stanje.kola[1].ura = '20:45'
    expect(predlogUre(ab, 2, '2026-10-10', stanje, null)).toBe('')
  })

  it('prazna ura drugih srečanj ali kolo brez datuma: predloga ni', () => {
    const stanje = primer()
    stanje.kola[1].ura = ''
    expect(predlogUre(ab, 2, '2026-10-10', stanje, null)).toBe('')
    expect(predlogUre(ab, 3, '', primer(), null)).toBe('')
  })

  it('liga z urami: ura kroga kola, v dodanem kolu ura iz pravil', () => {
    const ure = ['18:00', '19:30']
    const drugiKrog = vnos(1, 'A', 'B', 1, { uraVKolu: 1, ura: '19:30' })
    const stanje: StanjeTerminov = {
      kola: [kolo(1, '2026-10-03', ''), kolo(2, '2026-10-10', ''), kolo(3, '2026-10-17', '', true)],
      srecanja: [drugiKrog, vnos(2, 'C', 'D', 2, { uraVKolu: 1, ura: '20:00' })],
    }
    expect(predlogUre(drugiKrog, 2, '2026-10-10', stanje, ure)).toBe('20:00')
    expect(predlogUre(drugiKrog, 3, '2026-10-17', stanje, ure)).toBe('19:30')
  })
})

describe('osnutek prestavitve', () => {
  const stanje = primer()
  const ab = stanje.srecanja[0]

  it('izbira kola vpiše dan kola in predlog ure', () => {
    const osnutek = izberiCilj(zacetniOsnutek(ab, stanje), ab, 2, stanje, null)
    expect(osnutek).toMatchObject({ cilj: 2, dan: '2026-10-10', ura: '19:30' })
  })

  it('menjava dneva osveži predlog, ure, ki jo je vpisal človek, pa ne', () => {
    const osnutek = izberiCilj(zacetniOsnutek(ab, stanje), ab, 2, stanje, null)
    expect(spremeniDan(osnutek, ab, '2026-10-11', stanje, null).ura).toBe('18:00')
    expect(spremeniDan({ ...osnutek, ura: '20:15', uraRocna: true }, ab, '2026-10-11', stanje, null).ura).toBe('20:15')
  })

  it('že prestavljeno srečanje se odpre s svojim dnem, uro in razlogom', () => {
    const s = vnos(9, 'A', 'B', 3, { izvirnoKolo: 1, datum: '2026-10-19', ura: '20:00', razlog: 'dvorana' })
    expect(zacetniOsnutek(s, stanje)).toEqual({
      cilj: 3, dan: '2026-10-19', ura: '20:00', uraRocna: true, razlog: 'dvorana',
    })
    const drugam = izberiCilj(zacetniOsnutek(s, stanje), s, 2, stanje, null)
    expect(izberiCilj(drugam, s, 3, stanje, null)).toMatchObject({ dan: '2026-10-19', ura: '20:00' })
  })

  it('napis potrditve pove izid', () => {
    const prestavljeno = vnos(9, 'A', 'B', 3, { izvirnoKolo: 1 })
    const cakajoce = vnos(9, 'A', 'B', null, { izvirnoKolo: 1 })
    expect(besedaPotrditve(ab, null)).toBe('Izberi kolo')
    expect(besedaPotrditve(ab, 2)).toBe('Prestavi v 2. kolo')
    expect(besedaPotrditve(ab, CAKA)).toBe('Pusti brez termina')
    expect(besedaPotrditve(prestavljeno, 1)).toBe('Vrni v 1. kolo')
    expect(besedaPotrditve(prestavljeno, 3)).toBe('Potrdi')
    expect(besedaPotrditve(cakajoce, CAKA)).toBe('Potrdi')
    expect(besedaPotrditve(cakajoce, 1)).toBe('Vrni v 1. kolo')
  })
})

describe('opozorilo o prekrivanju', () => {
  const stanje = primer()
  const ab = stanje.srecanja[0]
  const osnutek = (cilj: number, dan: string, ura: string) =>
    ({ cilj, dan, ura, uraRocna: true, razlog: '' })

  it('enaka ura je trk, ki ga strežnik zavrne', () => {
    const o = opozoriloPrestavitve(ab, osnutek(2, '2026-10-10', '18:00'), stanje, null)
    expect(o?.raven).toBe('trk')
    expect(o?.besedilo).toBe('Ta dan A že igra ob 18:00 (A – C), B ob 18:00 (B – D). '
      + 'Ob 18:00 bi obe ekipi igrali dve srečanji hkrati.')
    expect(o?.predlog).toBe('19:30')
  })

  it('trk ene ekipe jo poimenuje', () => {
    const samoA = { ...stanje, srecanja: stanje.srecanja.filter((s) => s.id !== 4) }
    expect(opozoriloPrestavitve(ab, osnutek(2, '2026-10-10', '18:00'), samoA, null)?.besedilo)
      .toContain('Ob 18:00 bi A igrala dve srečanji hkrati.')
  })

  it('manj kot 90 minut je tesno, 90 pa ne več; o prekrivanju se ne izreka', () => {
    const tesno = opozoriloPrestavitve(ab, osnutek(2, '2026-10-10', '18:15'), stanje, null)
    expect(tesno?.raven).toBe('blizu')
    expect(tesno?.besedilo).toContain('Med srečanjema je samo 15 min.')
    const dovolj = opozoriloPrestavitve(ab, osnutek(2, '2026-10-10', '19:30'), stanje, null)
    expect(dovolj?.raven).toBe('navadno')
    expect(dovolj?.besedilo).not.toContain('prekriva')
    expect(dovolj?.predlog).toBe('')
  })

  it('primerja isti dan, tudi iz drugega kola, in ne istega kola', () => {
    expect(opozoriloPrestavitve(ab, osnutek(3, '2026-10-10', '18:00'), stanje, null)?.raven).toBe('trk')
    expect(opozoriloPrestavitve(ab, osnutek(2, '2026-10-11', '18:00'), stanje, null)?.besedilo)
      .toBe('Nobena od ekip ta dan še ne igra.')
  })

  it('brez vpisane ure trditve o razmiku ni', () => {
    const o = opozoriloPrestavitve(ab, osnutek(2, '2026-10-10', ''), stanje, null)
    expect(o?.raven).toBe('navadno')
    expect(o?.predlog).toBe('19:30')
  })

  it('vrnitev v kolo iz žreba pove, kaj izgine, in trk vseeno ujame', () => {
    const s = vnos(9, 'A', 'B', 3, { izvirnoKolo: 2, ura: '20:00', razlog: 'dvorana' })
    const o = opozoriloPrestavitve(s, osnutek(2, '2026-10-10', '18:00'), stanje, null)
    expect(o?.besedilo).toContain('Srečanje se vrne v 2. kolo po žrebu, na dan in uro kola. '
      + 'Oznaka »iz 2. kola« in razlog izgineta.')
    expect(o?.raven).toBe('trk')
    expect(o?.predlog).toBe('')
  })
})

describe('ploščice kol', () => {
  it('stanje kola, kratko in v celi povedi', () => {
    const stanje = primer()
    const ploscice = plosciceKol(stanje.srecanja[0], stanje, null)
    expect(ploscice.map((p) => p.stanje)).toEqual(['zdaj tu', 'obe igrata', 'prosto', 'neznano'])
    expect(ploscice[1].opis).toBe('2. kolo, sobota 10. 10., obe ekipi že igrata')
    expect(ploscice[1].datum).toBe('sob 10. 10.')
  })

  it('svoje kolo iz žreba je pri ligi brez ur onemogočeno, pri ligi z urami odpre uro', () => {
    const stanje = primer()
    const s = stanje.srecanja[0]
    expect(plosciceKol(s, stanje, null)[0].onemogocena).toBe(true)
    expect(plosciceKol(s, stanje, ['18:00', '19:30'])[0].onemogocena).toBe(false)
  })

  it('odigrano srečanje se sme prestaviti, čakati pa ne', () => {
    const stanje = primer()
    const s = { ...stanje.srecanja[0], odigrano: true, smeCakati: false }
    expect(plosciceKol(s, stanje, null).map((p) => p.cilj)).toEqual([1, 2, 3])
  })

  it('kolo iz žreba, odigrano kolo in kolo brez datuma', () => {
    const stanje = primer({ kola: [kolo(1, '2026-10-03'), kolo(2, ''), kolo(3, '2026-10-17')] })
    stanje.srecanja[1] = { ...stanje.srecanja[1], odigrano: true }
    const s = vnos(1, 'A', 'B', 3, { izvirnoKolo: 2 })
    stanje.srecanja[0] = s
    const ploscice = plosciceKol(s, stanje, null)
    expect(ploscice.map((p) => p.stanje)).toEqual(['odigrano', 'žreb', 'zdaj tu', 'neznano'])
    expect(ploscice[1].opis).toBe('2. kolo, brez datuma, kolo po žrebu, obe ekipi že igrata')
  })
})
