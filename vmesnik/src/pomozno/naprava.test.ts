import { describe, expect, it, onTestFinished, vi } from 'vitest'

import type { IgraNapraveDto, PotekDto, SrecanjeNapraveDto, TekmaNapraveDto } from '../api/tipi'
import {
  brisi,
  dajRdeci,
  dajRumeni,
  kartoniSrecanja,
  kljucTekme,
  naprej,
  naslednjaIgra,
  nastaviRdeci,
  nastaviRumeni,
  nizIzVnosa,
  odpriOdmor,
  prazenVnos,
  preklopiRdeci,
  prenesiKartone,
  tekmaIgre,
  dodajNiz,
  dodajTocko,
  kdoServira,
  naDobljeneNize,
  nastaviServisNiza,
  servisNiza,
  konecNizaVeljaven,
  odstraniZadnjiNiz,
  opisNaprave,
  prazenPotek,
  tipka,
  vpisiNiz,
  vzemiTimeout,
  zmagovalecTekme,
  kazenOdvzema,
  odvzemiRdeci,
  izberiNadaljevanje,
  jePoslana,
  organizatorPrisel,
  prevzemiTekmo,
  pokliciOrganizatorja,
  pozabiRdeci,
  prekliciOrganizatorja,
  vUroNaprave,
  zacetniNacin,
  zapisiRdeci,
  zapomniNacin,
  zapomnjenNacin,
  type TekmaNaNapravi,
  type VnosListka,
} from './naprava'

describe('pravila niza', () => {
  it('konec niza', () => {
    expect(konecNizaVeljaven({ tocke1: 11, tocke2: 9 })).toBe(true)
    expect(konecNizaVeljaven({ tocke1: 11, tocke2: 10 })).toBe(false)
    expect(konecNizaVeljaven({ tocke1: 12, tocke2: 10 })).toBe(true)
    expect(konecNizaVeljaven({ tocke1: 13, tocke2: 10 })).toBe(false)
  })

  it('odmor po nizu, ne po odločenem', () => {
    let p = prazenPotek()
    p = dodajNiz(p, { tocke1: 11, tocke2: 5 }, 2, 1000)
    expect(p.casovnik?.vrsta).toBe('ODMOR')
    expect(p.zacetekOb).toBe(1000)
    p = dodajNiz(p, { tocke1: 11, tocke2: 5 }, 2, 2000)
    expect(p.casovnik).toBeNull()
    expect(zmagovalecTekme(p.nizi, 2)).toBe(1)
  })

  it('popravek zadnjega niza pri štetju vrne točke v števec', () => {
    let p = prazenPotek('TOCKE')
    p = dodajNiz(p, { tocke1: 11, tocke2: 8 }, 3, 1)
    const { potek, niz } = odstraniZadnjiNiz(p)
    expect(niz).toEqual({ tocke1: 11, tocke2: 8 })
    expect(potek.nizi).toEqual([])
    expect(potek.tocke).toEqual({ tocke1: 11, tocke2: 8 })
  })
})

describe('servis', () => {
  const s = (odigranih: number, t1: number, t2: number) =>
    kdoServira({
      ...prazenPotek('TOCKE'),
      servisPrvi: 1,
      nizi: Array.from({ length: odigranih }, () => ({ tocke1: 11, tocke2: 5 })),
      tocke: { tocke1: t1, tocke2: t2 },
    })

  it('menjava na dve točki, od 10 : 10 na vsako', () => {
    expect(s(0, 0, 0)).toBe(1)
    expect(s(0, 1, 0)).toBe(1)
    expect(s(0, 2, 0)).toBe(2)
    expect(s(0, 10, 10)).toBe(1)
    expect(s(0, 11, 10)).toBe(2)
    expect(s(1, 0, 0)).toBe(2)
  })

  it('pri vpisu niza: nizi se menjajo, sodnik lahko označi katerikoli niz', () => {
    const p = { ...prazenPotek(), servisPrvi: 2 as const }
    expect([0, 1, 2, 3, 4].map((i) => servisNiza(p, i))).toEqual([2, 1, 2, 1, 2])
    expect(servisNiza(prazenPotek(), 0)).toBeNull()
    expect(nastaviServisNiza(prazenPotek(), 0, 1).servisPrvi).toBe(1)
    // v 2. nizu je začel B, torej je tekmo začel A
    expect(nastaviServisNiza(prazenPotek(), 1, 2).servisPrvi).toBe(1)
    expect(nastaviServisNiza(p, 2, 2)).toBe(p)
  })

  it('opis števila nizov', () => {
    expect(naDobljeneNize(2)).toBe('na 2 dobljena niza')
    expect(naDobljeneNize(3)).toBe('na 3 dobljene nize')
    expect(naDobljeneNize(4)).toBe('na 4 dobljene nize')
    expect(naDobljeneNize(5)).toBe('na 5 dobljenih nizov')
  })
})

describe('kartoni in time-out', () => {
  it('rdeči pri štetju točk prišteje kazen nasprotniku, tretji ne', () => {
    let p = prazenPotek('TOCKE')
    p = dajRdeci(p, 1)
    expect(p.tocke).toEqual({ tocke1: 0, tocke2: 1 })
    p = dajRdeci(p, 1)
    expect(p.tocke).toEqual({ tocke1: 0, tocke2: 3 })
    p = dajRdeci(p, 1)
    expect(p.tocke).toEqual({ tocke1: 0, tocke2: 3 })
    expect(p.rdeci1).toBe(3)
  })

  it('rdeči pri vpisu niza samo šteje', () => {
    const p = dajRdeci(prazenPotek(), 2)
    expect(p.rdeci2).toBe(1)
    expect(p.tocke).toBeNull()
  })

  it('time-out enkrat na stran, z nizom, v katerem je bil vzet', () => {
    const p = vzemiTimeout({ ...prazenPotek(), nizi: [{ tocke1: 11, tocke2: 8 }] }, 2, 500)
    expect(p.timeout2).toBe(true)
    expect(p.timeoutNiz2).toBe(2)
    expect(p.timeoutNiz1).toBeNull()
    expect(p.casovnik).toEqual({ vrsta: 'TIMEOUT_2', zacetekOb: 500, trajanje: 60 })
    expect(vzemiTimeout(p, 2, 900)).toBe(p)
  })

  it('kartoni na listku: vklop in izklop brez kazni v točkah', () => {
    let p = nastaviRumeni(prazenPotek(), 1, true)
    expect(p.rumeni1).toBe(true)
    p = nastaviRumeni(p, 1, false)
    expect(p.rumeni1).toBe(false)
    expect(preklopiRdeci(0, 1)).toBe(1)
    expect(preklopiRdeci(1, 1)).toBe(0)
    expect(preklopiRdeci(2, 1)).toBe(0)
    expect(preklopiRdeci(0, 2)).toBe(2)
    expect(preklopiRdeci(1, 2)).toBe(2)
    expect(preklopiRdeci(2, 2)).toBe(1)
    p = nastaviRdeci(p, 2, 2)
    expect(p.rdeci2).toBe(2)
    expect(p.tocke).toBeNull()
  })

  it('prva točka zapiše začetek igre', () => {
    expect(dodajTocko(prazenPotek('TOCKE'), 1, 42).zacetekOb).toBe(42)
  })

  /* Karton, dan po pomoti, pri štetju točk (lastnik 14. 12. 2026). */
  it('odvzem rdečega v nizu, ki teče, odšteje njegovo kazen', () => {
    let p: PotekDto = { ...prazenPotek('TOCKE'), tocke: { tocke1: 4, tocke2: 6 } }
    let z = zapisiRdeci(undefined, p, 1)
    p = dajRdeci(p, 1)
    z = zapisiRdeci(z, p, 1)
    p = dajRdeci(p, 1)
    expect(p.tocke).toEqual({ tocke1: 4, tocke2: 9 })
    // drugi rdeči je dal 2 točki, prvi 1
    expect(kazenOdvzema(p, 1, z)).toBe(2)
    p = odvzemiRdeci(p, 1, kazenOdvzema(p, 1, z))
    z = pozabiRdeci(z, { ...p, rdeci1: 2 }, 1)
    expect(p).toMatchObject({ rdeci1: 1, tocke: { tocke1: 4, tocke2: 7 } })
    expect(kazenOdvzema(p, 1, z)).toBe(1)
    p = odvzemiRdeci(p, 1, 1)
    expect(p).toMatchObject({ rdeci1: 0, tocke: { tocke1: 4, tocke2: 6 } })
    expect(odvzemiRdeci(p, 1, 1)).toBe(p)
  })

  it('kazen v končanem nizu ostane, po popravku zadnjega niza se odšteje', () => {
    let p: PotekDto = { ...prazenPotek('TOCKE'), tocke: { tocke1: 9, tocke2: 10 } }
    const z = zapisiRdeci(undefined, p, 1)
    p = dajRdeci(p, 1)
    p = dodajNiz(p, { tocke1: 9, tocke2: 11 }, 3, 0)
    expect(kazenOdvzema(p, 1, z)).toBe(0)
    p = odstraniZadnjiNiz(p).potek
    expect(kazenOdvzema(p, 1, z)).toBe(1)
  })

  it('brez zapisa naprave (prevzem, Listek) in pri vpisu niza kazen ostane', () => {
    const p = dajRdeci({ ...prazenPotek('TOCKE'), tocke: { tocke1: 0, tocke2: 0 } }, 2)
    expect(kazenOdvzema(p, 2, undefined)).toBe(0)
    const niz = dajRdeci(prazenPotek(), 2)
    expect(kazenOdvzema(niz, 2, zapisiRdeci(undefined, prazenPotek(), 2))).toBe(0)
    expect(odvzemiRdeci(niz, 2, 0)).toMatchObject({ rdeci2: 0, tocke: null })
  })

  it('kazen ne gre pod nič, tretji rdeči nima kazni', () => {
    let p: PotekDto = { ...prazenPotek('TOCKE'), rdeci2: 1, tocke: { tocke1: 0, tocke2: 0 } }
    const z = zapisiRdeci({ 2: { 1: 0 } }, p, 2)
    p = dajRdeci(p, 2)
    // sodnik je kazen že sam odvzel z −1 točka
    p = { ...p, tocke: { tocke1: 1, tocke2: 0 } }
    expect(kazenOdvzema(p, 2, z)).toBe(1)
    const tretji = dajRdeci(p, 2)
    expect(kazenOdvzema(tretji, 2, zapisiRdeci(z, p, 2))).toBe(0)
  })
})

/* Klic organizatorja (lastnik 22. 12. 2026). */
describe('klic organizatorja', () => {
  it('časovnik in izid ostaneta, preklic in prihod se ločita', () => {
    const p = vzemiTimeout({ ...prazenPotek(), nizi: [{ tocke1: 11, tocke2: 8 }] }, 1, 500)
    const klic = pokliciOrganizatorja(p, 900)
    expect(klic).toMatchObject({ organizatorOb: 900, organizatorPreklican: null, casovnik: p.casovnik, nizi: p.nizi })
    expect(prekliciOrganizatorja(klic)).toMatchObject({ organizatorOb: null, organizatorPreklican: true })
    expect(organizatorPrisel(klic)).toEqual(p)
    // nov klic po preklicu
    expect(pokliciOrganizatorja(prekliciOrganizatorja(klic), 950)).toMatchObject({ organizatorOb: 950, organizatorPreklican: null })
  })

  it('nadomestna naprava dobi čas klica v svoji uri', () => {
    expect(vUroNaprave({ ...prazenPotek(), organizatorOb: 5000 }, 2000).organizatorOb).toBe(3000)
    expect(vUroNaprave(prazenPotek(), 2000).organizatorOb).toBeNull()
  })
})

/* Tablica si zapomni način vpisa (lastnik 14. 12. 2026). */
describe('tekma s strežnika na napravi', () => {
  const NIZ = { tocke1: 11, tocke2: 5 }
  const tekma = (x: Partial<TekmaNapraveDto> = {}): TekmaNapraveDto => ({
    id: 7, kategorija: 'Člani', del: 'polfinale', steviloNizov: 5, nizovZaZmago: 3, dvojice: false,
    igralec1: { ime: 'Ana', priimek: 'Novak', klub: null }, igralec2: { ime: 'Eva', priimek: 'Kos', klub: null },
    sodnik: null, poklicanaOb: '2026-12-24T10:00:00', potek: null, razlicica: 0, ...x,
  })
  const lokalna = (x: Partial<TekmaNaNapravi> = {}): TekmaNaNapravi => ({
    tekma: tekma(), potek: { ...prazenPotek(), nizi: [NIZ] }, razlicica: 4, poslana: 4, konec: null,
    zavrnjeno: null, shranjenoOb: 1, ...x,
  })
  const znova = { poklicanaOb: '2026-12-24T11:00:00' }

  it('ista tekma ostane, novejše stanje druge naprave se prevzame', () => {
    const l = lokalna()
    expect(prevzemiTekmo(l, tekma({ potek: l.potek, razlicica: 4 }), 0, 'NIZ').potek).toBe(l.potek)
    const novejsa = prevzemiTekmo(l, tekma({ potek: { ...prazenPotek(), nizi: [NIZ, NIZ] }, razlicica: 6 }), 0, 'NIZ')
    expect([novejsa.potek.nizi.length, novejsa.razlicica, novejsa.poslana]).toEqual([2, 6, 6])
    // nadomestna naprava sredi tekme nadaljuje brez vprašanja
    expect(prevzemiTekmo(undefined, tekma({ potek: l.potek, razlicica: 4 }), 0, 'NIZ').nadaljevanje).toBeUndefined()
  })

  it('ponoven klic čaka na izbiro; ta z višjo različico povozi stari zapis', () => {
    const potek: PotekDto = { ...prazenPotek(), nizi: [NIZ], niPrisel: 1, niPriselJavljen: 2, organizatorOb: 5,
      casovnik: { vrsta: 'ODMOR', zacetekOb: 1, trajanje: 60 } }
    const x = prevzemiTekmo(lokalna({ zavrnjeno: '' }), tekma({ ...znova, potek, razlicica: 4, prejsnjiKlic: true }), 0, 'NIZ')
    expect(x.nadaljevanje).toBe(true)
    expect(jePoslana(x)).toBe(true)
    expect([x.potek.niPrisel, x.potek.organizatorOb, x.potek.casovnik]).toEqual([null, null, null])
    // naslednje vprašanje strežnika izbire ne zapre
    expect(prevzemiTekmo(x, tekma({ ...znova, potek, razlicica: 4, prejsnjiKlic: true }), 0, 'NIZ').nadaljevanje).toBe(true)

    const naprejOd = izberiNadaljevanje(x, true, 'NIZ', 9)
    expect([naprejOd.nadaljevanje, naprejOd.potek.nizi.length, naprejOd.razlicica]).toEqual([undefined, 1, 5])
    expect(jePoslana(naprejOd)).toBe(false)
    const odZacetka = izberiNadaljevanje(x, false, 'NIZ', 9)
    expect([odZacetka.potek.nizi.length, odZacetka.razlicica]).toEqual([0, 5])
    expect(jePoslana(odZacetka)).toBe(false)
  })

  it('ponoven klic brez odigranega začne na novo brez vprašanja', () => {
    const x = prevzemiTekmo(undefined, tekma({ ...znova, prejsnjiKlic: true, razlicica: 2,
      potek: { ...prazenPotek(), niPrisel: 2, niPriselJavljen: 1 } }), 0, 'TOCKE')
    expect([x.nadaljevanje, x.potek.niPrisel, x.potek.nacin, x.razlicica]).toEqual([undefined, null, 'TOCKE', 2])
  })

  it('ponoven klic med izpadom povezave: na izbiro je, kar je na napravi', () => {
    const l = lokalna({ potek: { ...prazenPotek(), nizi: [NIZ, NIZ] }, razlicica: 8, poslana: 4 })
    const x = prevzemiTekmo(l, tekma({ ...znova, prejsnjiKlic: true, potek: { ...prazenPotek(), nizi: [NIZ] }, razlicica: 4 }), 0, 'NIZ')
    expect([x.nadaljevanje, x.potek.nizi.length, x.razlicica, jePoslana(x)]).toEqual([true, 2, 8, true])
    // klic preklican še pred izbiro (NapravaStran označi '') in tekma spet poklicana: nič ni izgubljeno
    const tretjic = prevzemiTekmo({ ...x, zavrnjeno: '' }, tekma({ poklicanaOb: '2026-12-24T12:00:00',
      prejsnjiKlic: true, potek: { ...prazenPotek(), nizi: [NIZ] }, razlicica: 4 }), 0, 'NIZ')
    expect([tretjic.zavrnjeno, tretjic.nadaljevanje, tretjic.potek.nizi.length]).toEqual([null, true, 2])
    // medtem je igrala na drugi mizi: velja, kar ima strežnik
    expect(prevzemiTekmo({ ...x, zavrnjeno: '' }, tekma({ ...znova, potek: { ...prazenPotek(), nizi: [NIZ] },
      razlicica: 9 }), 0, 'NIZ').razlicica).toBe(9)
    // že končana tekma, ki čaka na povezavo, gre na strežnik kot doslej
    const koncana = { ...l, konec: { vrsta: 'IGRANO' as const, predal: null, poslan: false } }
    expect(prevzemiTekmo(koncana, tekma({ ...znova, prejsnjiKlic: true }), 0, 'NIZ').konec?.poslan).toBe(false)
  })

  it('oddana tekma, ki se vrne na mizo, in druga igralca začneta na novo', () => {
    const oddana = lokalna({ konec: { vrsta: 'IGRANO', predal: null, poslan: true } })
    const x = prevzemiTekmo(oddana, tekma(znova), 0, 'NIZ')
    expect([x.konec, x.potek.nizi.length, x.razlicica]).toEqual([null, 0, 0])
    const drugi = tekma({ ...znova, igralec2: { ime: 'Mia', priimek: 'Zajc', klub: null } })
    const y = prevzemiTekmo(lokalna({ razlicica: 9 }), drugi, 0, 'NIZ')
    expect([y.potek.nizi.length, y.razlicica, y.nadaljevanje]).toEqual([0, 0, undefined])
  })

  it('zavrnjena tekma se ne pošilja več, tudi brez sporočila', () => {
    expect(jePoslana(lokalna({ zavrnjeno: '', razlicica: 5 }))).toBe(true)
    expect(jePoslana(lokalna({ zavrnjeno: 'Tekma ni več na tej mizi.', razlicica: 5 }))).toBe(true)
    expect(jePoslana(lokalna({ razlicica: 5 }))).toBe(false)
  })
})

describe('začetni način tekme', () => {
  it('privzeto vpis niza, nato zadnja izbira; ko sodi poraženec, vedno vpis niza', () => {
    // testi tečejo v okolju node: shramba naprave v pomnilniku
    const shramba = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => shramba.get(k) ?? null,
      setItem: (k: string, v: string) => void shramba.set(k, v),
    })
    onTestFinished(() => void vi.unstubAllGlobals())
    expect(zapomnjenNacin()).toBe('NIZ')
    expect(zacetniNacin(false)).toBe('NIZ')
    zapomniNacin('TOCKE')
    expect(zacetniNacin(false)).toBe('TOCKE')
    expect(zacetniNacin(true)).toBe('NIZ')
    zapomniNacin('NIZ')
    expect(zacetniNacin(false)).toBe('NIZ')
  })
})

describe('listek: vpis niza s tipkovnico', () => {
  const vnos = (x: Partial<VnosListka>): VnosListka => ({ ...prazenVnos(2), ...x })

  it('dve števki ali števka 3–9 in 0 premakneta vpis na prazno drugo polje', () => {
    let v = tipka(prazenVnos(2), '1')
    expect(v).toMatchObject({ 1: '1', polje: 1, svez: false })
    v = tipka(v, '1')
    expect(v).toMatchObject({ 1: '11', 2: '', polje: 2, svez: true })
    v = tipka(v, '7')
    expect(v).toMatchObject({ 1: '11', 2: '7', polje: 2, svez: false })
    expect(tipka(prazenVnos(0), '0')).toMatchObject({ 1: '0', polje: 2 })
    expect(tipka(prazenVnos(0), '5')).toMatchObject({ 1: '5', polje: 2 })
    expect(tipka(prazenVnos(0), '2')).toMatchObject({ 1: '2', polje: 1 })
  })

  it('polno drugo polje vpisa ne premakne; vodilna 0 in tretja števka', () => {
    const v = tipka(tipka(vnos({ 1: '11', polje: 2, svez: true }), '1'), '0')
    expect(v).toMatchObject({ 1: '11', 2: '10', polje: 2, svez: false })
    expect(tipka(vnos({ 1: '0', svez: false }), '7')).toMatchObject({ 1: '7' })
    expect(tipka(vnos({ 1: '11', svez: false, 2: '3' }), '4')).toMatchObject({ 1: '4', polje: 1 })
    expect(tipka(vnos({ 1: '9', svez: true, 2: '11' }), '5')).toMatchObject({ 1: '5', polje: 1 })
  })

  it('brisanje in naprej', () => {
    expect(brisi(vnos({ 1: '11', svez: false }))).toMatchObject({ 1: '1' })
    expect(brisi(vnos({ 1: '11', svez: true }))).toMatchObject({ 1: '' })
    expect(brisi(vnos({ 1: '11', 2: '', polje: 2 }))).toMatchObject({ polje: 1, svez: false })
    expect(naprej(vnos({ polje: 1, svez: false }))).toMatchObject({ polje: 2, svez: true })
    expect(nizIzVnosa(vnos({ 1: '11', 2: '' }))).toBeNull()
    expect(nizIzVnosa(vnos({ 1: '12', 2: '10' }))).toEqual({ tocke1: 12, tocke2: 10 })
  })

  it('odmor brez niza, vpis zapre časovnik, popravek zamenja niz', () => {
    let p: PotekDto = { ...prazenPotek(), zacetekOb: 1, nizi: [{ tocke1: 11, tocke2: 8 }] }
    p = odpriOdmor(p, 1000)
    expect(p.casovnik).toEqual({ vrsta: 'ODMOR', zacetekOb: 1000, trajanje: 60 })
    expect(p.nizi).toHaveLength(1)
    p = vpisiNiz(p, 1, { tocke1: 9, tocke2: 11 }, 3)
    expect(p.casovnik).toBeNull()
    expect(p.nizi).toEqual([{ tocke1: 11, tocke2: 8 }, { tocke1: 9, tocke2: 11 }])
    p = vpisiNiz(p, 0, { tocke1: 7, tocke2: 11 }, 3)
    expect(p.nizi[0]).toEqual({ tocke1: 7, tocke2: 11 })
  })

  it('popravek, ki tekmo odloči prej, odreže nize za odločilnim', () => {
    const p = {
      ...prazenPotek(),
      nizi: [{ tocke1: 11, tocke2: 8 }, { tocke1: 9, tocke2: 11 }, { tocke1: 11, tocke2: 7 }, { tocke1: 12, tocke2: 10 }],
    }
    const q = vpisiNiz(p, 1, { tocke1: 11, tocke2: 9 }, 3)
    expect(q.nizi).toHaveLength(3)
    expect(zmagovalecTekme(q.nizi, 3)).toBe(1)
  })
})

describe('opis naprave', () => {
  it('samo vrsta naprave in brskalnik', () => {
    expect(opisNaprave('Mozilla/5.0 (Linux; Android 13; SM-X200) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'))
      .toBe('Android tablica · Chrome')
    expect(opisNaprave('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'))
      .toBe('iPhone · Safari')
  })
})

/* ---------- ekipno srečanje (V82) ---------- */

function igra(id: number, oznaka: string, stanje: IgraNapraveDto['stanje'], miza: number | null = null): IgraNapraveDto {
  const [a, b] = oznaka.split('-')
  return {
    id, zaporedje: id, oznaka, dvojice: oznaka === 'dvojice',
    igralec1: { ime: 'I', priimek: `Dom${a}`, klub: 'Ekipa 1' },
    igralec2: { ime: 'I', priimek: `Gost${b}`, klub: 'Ekipa 2' },
    stanje, nizi1: 0, nizi2: 0, miza, potek: null, razlicica: 0,
  }
}

function srecanje(igre: IgraNapraveDto[]): SrecanjeNapraveDto {
  return {
    idTekme: 50, idSrecanja: 7, kategorija: 'U15 ekipno', del: 'polfinale', ekipa1: 'Ekipa 1', ekipa2: 'Ekipa 2',
    prag: 3, dobljene1: 0, dobljene2: 0, steviloNizov: 5, nizovZaZmago: 3, miza: 1, miza2: 2, postava: null, igre,
  }
}

describe('ekipno srečanje na napravi', () => {
  it('ključ tekme loči tekmo turnirja od tekme srečanja z istim id', () => {
    const s = srecanje([igra(50, 'A-X', 'CAKA')])
    const t = tekmaIgre(s, s.igre[0])
    expect(t.id).toBe(50)
    expect(kljucTekme(t)).toBe('i50')
    expect(kljucTekme({ ...t, idIgre: null })).toBe('t50')
    expect(t.del).toBe('polfinale · 50. tekma (A-X)')
  })

  it('naslednja tekma: najprej, kar vodi ta miza, nato prva prosta', () => {
    const s = srecanje([igra(1, 'A-X', 'KONCANA'), igra(2, 'B-Y', 'CAKA', 2), igra(3, 'C-Z', 'CAKA'), igra(4, 'A-Y', 'CAKA')])
    expect(naslednjaIgra(s, 1)?.id).toBe(3)
    expect(naslednjaIgra(s, 2)?.id).toBe(2)
    const vse = srecanje([igra(1, 'A-X', 'KONCANA'), igra(2, 'B-Y', 'CAKA', 2), igra(3, 'C-Z', 'NEODIGRANA')])
    expect(naslednjaIgra(vse, 1)).toBeNull()
  })

  it('naslednja tekma preskoči igralca, ki še igra na drugi mizi (V91)', () => {
    const kdo = (ime: string, priimek: string) => ({ ime, priimek, klub: '' })
    const dvojice = { ...igra(1, 'dvojice', 'CAKA', 1), igralec1: kdo('', 'Novak / Kos'), igralec2: kdo('', 'Zupan / Golob') }
    const ax = { ...igra(2, 'A-X', 'CAKA'), igralec1: kdo('Ana', 'Novak'), igralec2: kdo('Eva', 'Breznik') }
    const by = { ...igra(3, 'B-Y', 'CAKA'), igralec1: kdo('Iva', 'Horvat'), igralec2: kdo('Maja', 'Vidmar') }
    expect(naslednjaIgra(srecanje([dvojice, ax, by]), 2)?.id).toBe(3)
    expect(naslednjaIgra(srecanje([dvojice, ax]), 2)).toBeNull()
  })

  it('kartoni srečanja iz potekov na napravi in strežniku', () => {
    const s = srecanje([igra(1, 'A-X', 'KONCANA'), igra(2, 'B-Y', 'CAKA')])
    s.igre[0].potek = dajRumeni(prazenPotek(), 1)
    const lokalni = new Map([[2, dajRdeci(dajRdeci(prazenPotek(), 2), 2)]])
    expect(kartoniSrecanja(s, lokalni)).toEqual([
      { igra: 'A-X', priimek: 'DomA', barva: 'rumen', stevilo: 1 },
      { igra: 'B-Y', priimek: 'GostY', barva: 'rdec', stevilo: 2 },
    ])
  })

  it('kartoni preidejo na listek naslednje tekme istih igralcev in se ne podvojijo', () => {
    const s = srecanje([igra(1, 'A-X', 'KONCANA'), igra(2, 'A-Y', 'KONCANA'), igra(3, 'B-X', 'CAKA')])
    s.igre[0].potek = dajRdeci(dajRumeni(prazenPotek(), 2), 2)
    const t = tekmaIgre(s, s.igre[2])
    const p = prenesiKartone(prazenPotek(), t, kartoniSrecanja(s, new Map()))
    expect(p).toMatchObject({ rumeni1: false, rdeci1: 0, rumeni2: true, rdeci2: 1 })
    s.igre[1].potek = { ...prazenPotek(), rumeni1: true }
    s.igre[2].potek = p
    expect(kartoniSrecanja(s, new Map())).toEqual([
      { igra: 'A-X', priimek: 'GostX', barva: 'rdec', stevilo: 1 },
      { igra: 'A-Y', priimek: 'DomA', barva: 'rumen', stevilo: 1 },
    ])
  })
})
