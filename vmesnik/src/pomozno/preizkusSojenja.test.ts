import { describe, expect, it } from 'vitest'

import {
  dajRdeci,
  dodajTocko,
  igralecPrisel,
  javiNiPrisel,
  kazenOdvzema,
  priimek,
  seVednoNiPrisel,
  vpisiNiz,
  zapisiRdeci,
} from './naprava'
import {
  cakaOrganizatorja,
  koncajPreizkus,
  novPreizkus,
  odlociOrganizator,
  spremeniPreizkus,
  type PreizkusSojenja,
} from './preizkusSojenja'

const poNizih = (...nizi: [number, number][]): PreizkusSojenja =>
  nizi.reduce((x, [tocke1, tocke2], i) => spremeniPreizkus(x, (p) => vpisiNiz(p, i, { tocke1, tocke2 }, 3)),
    novPreizkus('NIZ'))

describe('preizkus sojenja', () => {
  it('začne kot pravkar poklicana tekma, v načinu tablice', () => {
    const x = novPreizkus('TOCKE')
    expect(priimek(x.tekma.tekma, 1)).toBe('Medved')
    expect(priimek(x.tekma.tekma, 2)).toBe('Potočnik')
    expect(x.tekma.potek.nacin).toBe('TOCKE')
    expect(x.tekma.potek.zacetekOb).toBeNull()
    expect(x.konec).toBeNull()
  })

  it('vsak preizkus je nov: prejšnji ne pusti ničesar', () => {
    poNizih([11, 8])
    expect(novPreizkus('NIZ').tekma.potek.nizi).toEqual([])
  })

  it('oddaja: poraženec je nasprotnik zmagovalca, ob predaji tisti, ki preda', () => {
    const odigrana = koncajPreizkus(poNizih([11, 8], [9, 11], [11, 7], [12, 10]), 'IGRANO', null)
    expect(odigrana.konec).toEqual({ vrsta: 'IGRANO', porazenec: 2 })
    expect(koncajPreizkus(poNizih([11, 8]), 'PREDAJA', 1).konec).toEqual({ vrsta: 'PREDAJA', porazenec: 1 })
  })

  it('neodločene tekme brez predaje ne konča', () => {
    expect(koncajPreizkus(poNizih([11, 8]), 'IGRANO', null).konec).toBeNull()
  })

  it('rdeči pri štetju točk: odvzem v istem nizu vrne kazensko točko', () => {
    const x = spremeniPreizkus(spremeniPreizkus(novPreizkus('TOCKE'), (p) => dodajTocko(p, 2, 0)),
      (p) => dajRdeci(p, 1), (z) => zapisiRdeci(z, { ...novPreizkus('TOCKE').tekma.potek }, 1))
    expect(x.tekma.potek.tocke).toEqual({ tocke1: 0, tocke2: 2 })
    expect(kazenOdvzema(x.tekma.potek, 1, x.tekma.rdeciVNizih)).toBe(1)
  })
})

describe('namišljeni organizator pri »ni prišel«', () => {
  const javljen = spremeniPreizkus(novPreizkus('NIZ'), (p) => javiNiPrisel(p, 2, 1000))
  const drugic = spremeniPreizkus(javljen, (p) => seVednoNiPrisel(p, 2000))

  it('na prvo javljanje ne odloča: igralca samo pokliče', () => {
    expect(cakaOrganizatorja(javljen)).toBe(false)
    expect(odlociOrganizator(javljen)).toBe(javljen)
  })

  it('najprej ga pokliče še enkrat, nato tekma brez boja', () => {
    expect(cakaOrganizatorja(drugic)).toBe(true)
    const poKlicu = odlociOrganizator(drugic)
    expect(poKlicu.konec).toBeNull()
    expect(cakaOrganizatorja(poKlicu)).toBe(false)
    const tretjic = spremeniPreizkus(poKlicu, (p) => seVednoNiPrisel(p, 3000))
    expect(cakaOrganizatorja(tretjic)).toBe(true)
    expect(odlociOrganizator(tretjic).konec).toEqual({ vrsta: 'BREZ_BOJA', porazenec: 2 })
  })

  it('igralec, ki med odločanjem pride, igra', () => {
    const prisel = spremeniPreizkus(drugic, igralecPrisel)
    expect(cakaOrganizatorja(prisel)).toBe(false)
    expect(odlociOrganizator(prisel)).toBe(prisel)
  })

  it('po prihodu se klici štejejo znova', () => {
    const prisel = spremeniPreizkus(odlociOrganizator(drugic), igralecPrisel)
    const znova = spremeniPreizkus(spremeniPreizkus(prisel, (p) => javiNiPrisel(p, 1, 4000)), (p) => seVednoNiPrisel(p, 5000))
    expect(cakaOrganizatorja(znova)).toBe(true)
    expect(odlociOrganizator(znova).konec).toBeNull()
  })
})
