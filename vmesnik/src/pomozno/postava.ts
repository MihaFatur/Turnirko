/* Postava na strani srečanja (V91): par za dvojice se izbere posebej, ker igralca nista
   nujno tista iz posamičnih tekem. */
import type { PostavaVnos, SrecanjePodrobnoDto, StranEkipe } from '../api/tipi'

/* Izbira ene ekipe: igralci po mestih in par. par = null: organizator ga še ni izbral;
   v formatu, kjer igrata oba, tedaj velja par iz posamičnih mest. */
export interface IzbiraPostave {
  mesta: Record<string, string>
  par: [string, string] | null
}

const pozicije = (p: SrecanjePodrobnoDto, stran: StranEkipe) =>
  stran === 'DOMACI' ? p.pozicijeDomaci : p.pozicijeGost

/* Zapisana postava. Kadar para ni v celoti na posamičnih mestih, ga pove tekma dvojic. */
export function zapisanaPostava(p: SrecanjePodrobnoDto, stran: StranEkipe): IzbiraPostave {
  const moje = p.postave.filter((x) => x.stran === stran)
  const mesta = Object.fromEntries(moje.map((x) => [x.pozicija, String(x.idIgralec)]))
  const oznacena = moje.filter((x) => x.vDvojici).map((x) => String(x.idIgralec))
  if (oznacena.length === 2) return { mesta, par: [oznacena[0], oznacena[1]] }
  const t = p.tekme.find((x) => x.tip === 'DVOJICE')
  const [a, b] = t ? (stran === 'DOMACI' ? [t.idDomaci, t.idDomaci2] : [t.idGost, t.idGost2]) : [null, null]
  return { mesta, par: a !== null && b !== null ? [String(a), String(b)] : null }
}

/* Par, kot velja zdaj; prazen niz = mesto še ni izbrano. */
export function veljavniPar(p: SrecanjePodrobnoDto, stran: StranEkipe, i: IzbiraPostave): [string, string] {
  if (i.par) return i.par
  if (p.izbiraDvojice) return ['', '']
  const [a = '', b = ''] = pozicije(p, stran).map((poz) => i.mesta[poz] ?? '')
  return [a, b]
}

export type NapakaPostave = 'nepopolna' | 'par' | null

export function napakaPostave(p: SrecanjePodrobnoDto, stran: StranEkipe, i: IzbiraPostave): NapakaPostave {
  const par = veljavniPar(p, stran, i)
  if (pozicije(p, stran).some((poz) => !i.mesta[poz])) return 'nepopolna'
  if (p.stVDvojici === 0) return null
  return par.some((x) => !x) ? 'nepopolna' : par[0] === par[1] ? 'par' : null
}

export function vnosPostave(p: SrecanjePodrobnoDto, domaci: IzbiraPostave, gost: IzbiraPostave): PostavaVnos {
  const mesta = (stran: StranEkipe, i: IzbiraPostave) => pozicije(p, stran).map((pozicija) =>
    ({ stran, pozicija, idIgralec: Number(i.mesta[pozicija]), vDvojici: false }))
  const par = (stran: StranEkipe, i: IzbiraPostave) =>
    p.stVDvojici > 0 ? veljavniPar(p, stran, i).map(Number) : null
  return {
    mesta: [...mesta('DOMACI', domaci), ...mesta('GOST', gost)],
    parDomaci: par('DOMACI', domaci),
    parGost: par('GOST', gost),
  }
}
