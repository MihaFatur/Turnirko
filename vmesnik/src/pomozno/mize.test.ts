import { describe, expect, it } from 'vitest'

import type { KandidatMizeDto, MizaDto, MizeTurnirjaDto, PotekDto, TekmaMizeDto } from '../api/tipi'
import { prazenPotek } from './naprava'
import {
  MEJA_PREDOLGO_MIN,
  drugaMizaEkipnega,
  imenaTekme,
  jePredolgo,
  kliciOrganizatorja,
  kratekDel,
  kratkoImenaTekme,
  lahkoSodi,
  minutOd,
  mizSklon,
  mizeTekme,
  najdljeIgra,
  novaOpozorila,
  preklicaniKlici,
  prisliIgralci,
  oznakaMize,
  predMinutami,
  priimekNaMizi,
  privzetiSodnik,
  prosteMize,
  prviPredlogi,
  razlogiPredloga,
  razlogiZasedenosti,
  sOznakamiKategorij,
  sirinaTraka,
  sprosceneMize,
  tekmeVIgri,
  uraIzCasa,
  veljavniPreskoki,
  zadnjaBeseda,
} from './mize'

function tekma(id: number, osebe: number[] = [1, 2], miza: number | null = null): TekmaMizeDto {
  return {
    tekma: {
      id,
      udelezenec1: { idPrijave: 10, polnoIme: 'Ana Novak', klub: null, polnoIme2: null, klub2: null, priimek: 'Novak', priimek2: null },
      udelezenec2: { idPrijave: 11, polnoIme: 'Bor Kovač', klub: null, polnoIme2: null, klub2: null, priimek: 'Kovač', priimek2: null },
    } as unknown as TekmaMizeDto['tekma'],
    idDogodka: 1,
    imeDogodka: 'Člani',
    del: 'Skupina B',
    ekipno: false,
    idSrecanje: null,
    miza,
    miza2: null,
    poklicanaOb: null,
    sodnik: null,
    idTurnir: 1,
    imeTurnirja: 'Turnir',
    osebe,
    potek: null,
    potekOb: null,
    zacetekOb: null,
    ponovniKlici: 0,
    ekipnoNaMizah: null,
  }
}

function miza(stevilka: number, dodatno: Partial<MizaDto> = {}): MizaDto {
  return { stevilka, izklopljena: false, tekma: null, prostaOd: null, cakajociSodnik: null, predlogi: [], naprava: null, ...dodatno }
}

/* Skupne mize (V78): enako imenovane kategorije dveh turnirjev se ločijo po turnirju. */
describe('sOznakamiKategorij', () => {
  const kat = (idDogodka: number, ime: string, idTurnir: number, imeTurnirja: string) => ({
    idDogodka, ime, idTurnir, imeTurnirja, status: 'V_TEKU' as const, ekipno: false, kola: [], redKolNastavljen: false,
  })
  const pregled = (turnirjev: number): MizeTurnirjaDto => ({
    idTurnir: 1, imeTurnirja: 'U15', steviloMiz: 2, izklopljeneMize: [], porazenecSodi: false, pocitekMin: 3, napraveNaMizah: false,
    dogodkiVTeku: true, casStreznika: '2026-11-28T10:00:00', casStreznikaMs: Date.parse('2026-11-28T10:00:00'), rocniVrstniRed: false, prostiSodniki: [],
    mize: [{ stevilka: 1, izklopljena: false, tekma: { ...tekma(1), imeDogodka: 'Moški', imeTurnirja: 'U21' },
      prostaOd: null, cakajociSodnik: null, predlogi: [], naprava: null }],
    kandidati: [
      { tekma: { ...tekma(2), imeDogodka: 'Moški', imeTurnirja: 'U15' }, zaseden: false, razlogi: [] },
      { tekma: { ...tekma(3), imeDogodka: 'Mladinci', imeTurnirja: 'U15' }, zaseden: false, razlogi: [] },
    ],
    skupne: {
      turnirji: Array.from({ length: turnirjev }, (_, i) => ({ id: i + 1, ime: i ? 'U21' : 'U15', datumZacetka: null })),
      kategorije: [kat(1, 'Moški', 1, 'U15'), kat(2, 'Mladinci', 1, 'U15'), kat(3, 'Moški', 2, 'U21')],
      redNastavljen: false,
    },
  })

  it('doda ime turnirja samo enako imenovanim kategorijam', () => {
    const p = sOznakamiKategorij(pregled(2))
    expect(p.mize[0].tekma?.imeDogodka).toBe('Moški · U21')
    expect(p.kandidati.map((k) => k.tekma.imeDogodka)).toEqual(['Moški · U15', 'Mladinci'])
  })

  it('brez povezave ostane vse, kot je', () => {
    const p = pregled(1)
    expect(sOznakamiKategorij(p)).toBe(p)
  })
})

describe('minutOd', () => {
  it('šteje cele minute po uri strežnika', () => {
    expect(minutOd('2026-12-05T10:00:00', '2026-12-05T10:12:59')).toBe(12)
    expect(minutOd('2026-12-05T10:00:00', '2026-12-05T09:59:00')).toBe(0)
    expect(minutOd(null, '2026-12-05T10:00:00')).toBeNull()
  })
})

describe('prikaz tekme', () => {
  it('imena in mize', () => {
    expect(imenaTekme(tekma(1))).toBe('Ana Novak – Bor Kovač')
    expect(mizeTekme({ ...tekma(1), miza: 3, miza2: 4 })).toBe('3 in 4')
    expect(mizeTekme(tekma(1, [1, 2], 5))).toBe('5')
    expect(predMinutami(0)).toBe('pravkar')
    expect(predMinutami(4)).toBe('pred 4 min')
  })
})

describe('privzetiSodnik', () => {
  it('je poraženec zadnje tekme na mizi, razen če igra v tej tekmi', () => {
    const m = miza(2, { cakajociSodnik: { id: 7, ime: 'Cene Zajc' } })
    expect(privzetiSodnik(m, tekma(1, [1, 2]))).toEqual({ id: 7, ime: 'Cene Zajc' })
    expect(privzetiSodnik(m, tekma(1, [7, 2]))).toBeNull()
    expect(privzetiSodnik(miza(3), tekma(1))).toBeNull()
    expect(privzetiSodnik(undefined, tekma(1))).toBeNull()
  })
})

describe('proste in sproščene mize', () => {
  const zasedena = miza(1, { tekma: tekma(5, [1, 2], 1) })
  it('prosta je miza brez tekme, ki ni izklopljena', () => {
    expect(prosteMize([zasedena, miza(2), miza(3, { izklopljena: true })])).toEqual([2])
  })
  it('sproščena je miza, ki je bila zasedena in je zdaj prosta', () => {
    expect(sprosceneMize(undefined, [miza(1)])).toEqual([])
    expect(sprosceneMize([zasedena, miza(2)], [miza(1), miza(2)])).toEqual([1])
    // izklopljena miza ne piska
    expect(sprosceneMize([zasedena], [miza(1, { izklopljena: true })])).toEqual([])
  })
})

/* Pisk ob opozorilu naprave (lastnik 13. 12. 2026): vsako javljanje »ni prišel« in vsak
   rdeči karton od tretjega naprej zapiska enkrat. */
describe('novaOpozorila', () => {
  const sPotekom = (st: number, p: Partial<PotekDto>) =>
    miza(st, { tekma: { ...tekma(st * 10, [1, 2], st), potek: { ...prazenPotek(), ...p } } })

  it('ob odprtju strani ne piska', () => {
    expect(novaOpozorila(undefined, [sPotekom(1, { niPrisel: 1, niPriselJavljen: 1 })])).toEqual([])
  })

  it('vsako javljanje »ni prišel« zapiska enkrat', () => {
    const brez = sPotekom(2, {})
    const prvic = sPotekom(2, { niPrisel: 1, niPriselJavljen: 1 })
    const drugic = sPotekom(2, { niPrisel: 1, niPriselJavljen: 2 })
    expect(novaOpozorila([brez], [prvic])).toEqual([2])
    expect(novaOpozorila([prvic], [prvic])).toEqual([])
    expect(novaOpozorila([prvic], [drugic])).toEqual([2])
    // tekma, ki je ob prejšnji osvežitvi še ni bilo na mizi
    expect(novaOpozorila([miza(2)], [prvic])).toEqual([2])
    // starejši zapis brez števca šteje kot prvo javljanje
    expect(novaOpozorila([brez], [sPotekom(2, { niPrisel: 2 })])).toEqual([2])
    // igralec je prišel: brez piska
    expect(novaOpozorila([prvic], [brez])).toEqual([])
  })

  it('rdeči karton zapiska šele od tretjega naprej', () => {
    expect(novaOpozorila([sPotekom(3, { rdeci1: 1 })], [sPotekom(3, { rdeci1: 2 })])).toEqual([])
    expect(novaOpozorila([sPotekom(3, { rdeci2: 2 })], [sPotekom(3, { rdeci2: 3 })])).toEqual([3])
    expect(novaOpozorila([sPotekom(3, { rdeci2: 3 })], [sPotekom(3, { rdeci2: 3 })])).toEqual([])
  })

  it('tekme ekipnega srečanja loči po oznaki in miza je miza tekme', () => {
    const srecanje = (p: Partial<PotekDto>) => miza(4, {
      tekma: {
        ...tekma(40, [1, 2], 4), ekipno: true,
        ekipnoNaMizah: {
          dobljene1: 0, dobljene2: 0,
          igre: [
            { miza: 4, oznaka: 'A-X', priimek1: 'Novak', priimek2: 'Kovač', potek: prazenPotek(), potekOb: null },
            { miza: 5, oznaka: 'B-Y', priimek1: 'Zajc', priimek2: 'Kos', potek: { ...prazenPotek(), ...p }, potekOb: null },
          ],
        },
      },
    })
    expect(novaOpozorila([srecanje({})], [srecanje({ niPrisel: 2, niPriselJavljen: 1 })])).toEqual([5])
  })
})

/* Zeleno obvestilo pod mizo (lastnik 14. 12. 2026): igralec, ki ga je sodnik javil kot
   »ni prišel«, je vendarle prišel. */
describe('prisliIgralci', () => {
  const sPotekom = (st: number, p: Partial<PotekDto>) =>
    miza(st, { tekma: { ...tekma(st * 10, [1, 2], st), potek: { ...prazenPotek(), ...p } } })

  it('igralec je prišel po javljanju ali po klicu organizatorja', () => {
    const brez = sPotekom(2, {})
    expect(prisliIgralci([sPotekom(2, { niPrisel: 2, niPriselJavljen: 1 })], [brez])).toEqual([[2, 'Kovač']])
    expect(prisliIgralci([sPotekom(2, { niPrisel: 1, niPriselJavljen: 3 })], [brez])).toEqual([[2, 'Novak']])
  })

  it('brez prihoda ni obvestila', () => {
    const manjka = sPotekom(2, { niPrisel: 1, niPriselJavljen: 1 })
    // ob odprtju strani, še vedno manjka, znova javljen
    expect(prisliIgralci(undefined, [sPotekom(2, {})])).toEqual([])
    expect(prisliIgralci([manjka], [manjka])).toEqual([])
    expect(prisliIgralci([manjka], [sPotekom(2, { niPrisel: 1, niPriselJavljen: 2 })])).toEqual([])
    // brez boja: tekma je mizo zapustila
    expect(prisliIgralci([manjka], [miza(2)])).toEqual([])
  })

  it('tekma ekipnega srečanja: priimek iz igre, miza igre', () => {
    const srecanje = (p: Partial<PotekDto>) => miza(4, {
      tekma: {
        ...tekma(40, [1, 2], 4), ekipno: true,
        ekipnoNaMizah: {
          dobljene1: 0, dobljene2: 0,
          igre: [{ miza: 5, oznaka: 'B-Y', priimek1: 'Zajc', priimek2: 'Kos', potek: { ...prazenPotek(), ...p }, potekOb: null }],
        },
      },
    })
    expect(prisliIgralci([srecanje({ niPrisel: 2 })], [srecanje({})])).toEqual([[5, 'Kos']])
  })
})

/* Klic organizatorja (lastnik 22. 12. 2026): rdeče in pisk ob klicu, zeleno in pisk ob
   preklicu, ob prihodu organizatorja nič. */
describe('klic organizatorja', () => {
  const sPotekom = (st: number, p: Partial<PotekDto>) =>
    miza(st, { tekma: { ...tekma(st * 10, [1, 2], st), potek: { ...prazenPotek(), ...p } } })
  const brez = sPotekom(2, {})
  const klic = sPotekom(2, { organizatorOb: 1000 })
  const preklic = sPotekom(2, { organizatorPreklican: true })

  it('klic zapiska enkrat, tudi če se njegov čas zaradi zamika ur premakne', () => {
    expect(novaOpozorila(undefined, [klic])).toEqual([])
    expect(novaOpozorila([brez], [klic])).toEqual([2])
    expect(novaOpozorila([klic], [sPotekom(2, { organizatorOb: 1040 })])).toEqual([])
    // po preklicu nov klic
    expect(novaOpozorila([preklic], [klic])).toEqual([2])
    // starejši zapis naprave polja nima
    expect(novaOpozorila([sPotekom(2, { organizatorOb: undefined })], [klic])).toEqual([2])
  })

  it('preklic javi samo klic, ki ga je stran že pokazala', () => {
    expect(preklicaniKlici([klic], [preklic])).toEqual([2])
    expect(preklicaniKlici([preklic], [preklic])).toEqual([])
    expect(preklicaniKlici([brez], [preklic])).toEqual([])
    expect(preklicaniKlici(undefined, [preklic])).toEqual([])
    // organizator je prišel; tekma je mizo zapustila
    expect(preklicaniKlici([klic], [brez])).toEqual([])
    expect(preklicaniKlici([klic], [miza(2)])).toEqual([])
  })

  it('ekipno srečanje: kliče miza tekme', () => {
    const srecanje = (p: Partial<PotekDto>) => ({
      ...tekma(40, [1, 2], 4), ekipno: true, miza2: 5,
      ekipnoNaMizah: {
        dobljene1: 0, dobljene2: 0,
        igre: [
          { miza: 4, oznaka: 'A-X', priimek1: 'Novak', priimek2: 'Kovač', potek: prazenPotek(), potekOb: null },
          { miza: 5, oznaka: 'B-Y', priimek1: 'Zajc', priimek2: 'Kos', potek: { ...prazenPotek(), ...p }, potekOb: null },
        ],
      },
    })
    expect(kliciOrganizatorja(srecanje({ organizatorOb: 1000 }))).toEqual([[5, 1000]])
    expect(kliciOrganizatorja(srecanje({}))).toEqual([])
    expect(preklicaniKlici([miza(4, { tekma: srecanje({ organizatorOb: 1000 }) })],
      [miza(4, { tekma: srecanje({ organizatorPreklican: true }) })])).toEqual([5])
  })
})

describe('prviPredlogi', () => {
  it('vzame prvi predlog vsake proste mize, zasedenih ne', () => {
    const k = (id: number, zaseden = false): KandidatMizeDto => ({ tekma: tekma(id), zaseden, razlogi: [] })
    const mize = [miza(1, { predlogi: [11, 12] }), miza(2, { predlogi: [12] }), miza(3, { tekma: tekma(9, [5, 6], 3), predlogi: [] })]
    const pari = prviPredlogi(mize, [k(11), k(12)])
    expect(pari.map(([m, kand]) => [m.stevilka, kand.tekma.tekma.id])).toEqual([[1, 11], [2, 12]])
    expect(prviPredlogi(mize, [k(11, true), k(12)]).map(([m]) => m.stevilka)).toEqual([2])
  })
})

describe('imena na tlorisu', () => {
  const u = (polnoIme: string, priimek: string, dodatno: object = {}) =>
    ({ idPrijave: 1, polnoIme, klub: null, polnoIme2: null, klub2: null, priimek, priimek2: null, ...dodatno }) as never

  it('je priimek tisto, kar pošlje strežnik; dvojica z » / «, ekipa z imenom', () => {
    expect(priimekNaMizi(u('Anže Vidmar', 'Vidmar'))).toBe('Vidmar')
    expect(priimekNaMizi(u('Ana Kokalj', 'Kokalj', { polnoIme2: 'Eva Logar', priimek2: 'Logar' }))).toBe('Kokalj / Logar')
    expect(priimekNaMizi(u('NTK Savinja', 'NTK Savinja'))).toBe('NTK Savinja')
  })

  it('brez priimka pade na zadnjo besedo imena, brez udeleženca je vprašaj', () => {
    expect(priimekNaMizi(u('Anže Vidmar', ''))).toBe('Vidmar')
    expect(priimekNaMizi(u('Ana Kokalj / Eva Logar', ''))).toBe('Kokalj / Logar')
    expect(priimekNaMizi(null)).toBe('?')
    expect(zadnjaBeseda('  Tadej  Mihelič ')).toBe('Mihelič')
  })

  it('priimka tekme in skrajšan del', () => {
    expect(kratkoImenaTekme(tekma(1))).toBe('Novak – Kovač')
    expect(kratekDel('Skupina 2')).toBe('sk. 2')
    expect(kratekDel('1/8 finala')).toBe('1/8 finala')
  })
})

describe('mize ekipnega srečanja', () => {
  it('oznaka mize', () => {
    expect(oznakaMize({ miza: 5, miza2: null })).toBe('5')
    expect(oznakaMize({ miza: 11, miza2: 12 })).toBe('11 + 12')
    expect(oznakaMize({ miza: 11, miza2: 12 }, '+')).toBe('11+12')
    expect(oznakaMize({ miza: null, miza2: null })).toBe('')
  })

  it('druga miza je sosednja prosta: najprej +1, nato −1, sicer prva prosta', () => {
    expect(drugaMizaEkipnega([3, 4, 9], 3)).toBe(4)
    expect(drugaMizaEkipnega([2, 3, 9], 3)).toBe(2)
    expect(drugaMizaEkipnega([3, 9, 15], 3)).toBe(9)
    expect(drugaMizaEkipnega([3], 3)).toBeNull()
    expect(drugaMizaEkipnega([], 3)).toBeNull()
  })
})

describe('tekme v igri in čas', () => {
  const ekipna = { ...tekma(9, [1, 2], 11), miza2: 12, ekipno: true, poklicanaOb: '2026-12-05T10:01:00' }
  const posamicna = { ...tekma(8, [3, 4], 5), poklicanaOb: '2026-12-05T10:08:00' }
  const mize = [
    miza(5, { tekma: posamicna }),
    miza(11, { tekma: ekipna }),
    miza(12, { tekma: ekipna }),
    miza(13),
  ]

  it('ekipno srečanje na dveh mizah je ena tekma', () => {
    expect(tekmeVIgri(mize).map((t) => t.tekma.id)).toEqual([8, 9])
  })

  it('najdlje igra tekma z največ minutami, miza ekipnega je »11 + 12«', () => {
    expect(najdljeIgra(mize, '2026-12-05T10:42:30')).toEqual({ oznaka: '11 + 12', minute: 41 })
    expect(najdljeIgra([miza(1)], '2026-12-05T10:42:30')).toBeNull()
  })

  it('predolgo velja od meje naprej in ne za ekipno srečanje', () => {
    expect(MEJA_PREDOLGO_MIN).toBe(30)
    expect(jePredolgo(posamicna, 29)).toBe(false)
    expect(jePredolgo(posamicna, 30)).toBe(true)
    expect(jePredolgo(ekipna, 41)).toBe(false)
    expect(jePredolgo(posamicna, null)).toBe(false)
  })

  it('trak časa raste do meje in se tam ustavi', () => {
    expect(sirinaTraka(12)).toBe(40)
    expect(sirinaTraka(8)).toBe(27)
    expect(sirinaTraka(34)).toBe(100)
  })

  it('ura iz časa strežnika', () => {
    expect(uraIzCasa('2026-11-24T10:42:07')).toBe('10:42')
    expect(uraIzCasa('2026-11-24T09:05')).toBe('09:05')
    expect(uraIzCasa(null)).toBe('')
  })
})

describe('razlogi kandidata', () => {
  const k = (razlogi: string[], zaseden = true): KandidatMizeDto => ({ tekma: tekma(1), zaseden, razlogi })

  it('zasedenost ločimo od razlogov za predlog', () => {
    const kand = k(['Kos igra na mizi 2', 'do konca skupine še 2 kola', 'Zajc naj sodi'])
    expect(razlogiZasedenosti(kand)).toEqual(['Kos igra na mizi 2'])
    expect(razlogiPredloga(kand)).toEqual(['do konca skupine še 2 kola', 'Zajc naj sodi'])
  })

  it('brez poimenovane zasedenosti ostanejo vsi razlogi', () => {
    const kand = k(['igralec je zaseden'])
    expect(razlogiZasedenosti(kand)).toEqual(['igralec je zaseden'])
    // razlog, ki ni zasedenost, je razlog za predlog (tudi kadar ga zasedenost ne izpodrine)
    expect(razlogiPredloga(kand)).toEqual(['igralec je zaseden'])
    expect(razlogiPredloga(k(['do konca skupine še 2 kola'], false))).toEqual(['do konca skupine še 2 kola'])
  })
})

describe('mizSklon', () => {
  it('sklanja po številu', () => {
    expect([1, 2, 3, 4, 5, 20, 21, 22, 101, 111].map(mizSklon)).toEqual([
      'miza', 'mizi', 'mize', 'mize', 'miz', 'miz', 'miz', 'miz', 'miza', 'miz',
    ])
  })
})

describe('prosti za sojenje', () => {
  const tekma = (osebe: number[], sodnik: number | null, ekipno = false) =>
    ({ osebe, ekipno, sodnik: sodnik === null ? null : { id: sodnik, ime: 'S' } }) as unknown as TekmaMizeDto
  const miza = (t: TekmaMizeDto | null, izklopljena = false) => ({ tekma: t, izklopljena }) as unknown as MizaDto
  const predlog = (t: TekmaMizeDto) => ({ tekma: t }) as unknown as KandidatMizeDto
  const jaz = { id: 7, ime: 'Jan Horvat' }

  it('sodi tekmo v igri ali predlagano, ne svoje, ekipne ali tiste, ki jo že sodi', () => {
    expect(lahkoSodi(jaz, miza(tekma([1, 2], 3)), undefined)).toBe(true)
    expect(lahkoSodi(jaz, miza(tekma([1, 7], null)), undefined)).toBe(false)
    expect(lahkoSodi(jaz, miza(tekma([1, 2], 7)), undefined)).toBe(false)
    expect(lahkoSodi(jaz, miza(tekma([1, 2], null, true)), undefined)).toBe(false)
    expect(lahkoSodi(jaz, miza(null), predlog(tekma([1, 2], null)))).toBe(true)
    expect(lahkoSodi(jaz, miza(null), predlog(tekma([7, 2], null)))).toBe(false)
    expect(lahkoSodi(jaz, miza(null), undefined)).toBe(false)
    expect(lahkoSodi(jaz, miza(null, true), predlog(tekma([1, 2], null)))).toBe(false)
  })

  it('pretečen preskok ne velja več', () => {
    expect(veljavniPreskoki({ 1: 100, 2: 300 }, 200)).toEqual({ 2: 300 })
  })
})
