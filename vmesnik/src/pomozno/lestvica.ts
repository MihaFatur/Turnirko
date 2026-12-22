/* Katera lestvica je odprta in kaj na njej piše - čista logika strani
   /lestvica (spol × kategorija), brez Reacta, da se jo da preizkusiti.

   Spol in kategorija sta IZBIRA ENE lestvice in ne filtra: med spoloma ni
   obračunanih tekem, starostne kategorije pa so vgnezdene (U19 zajame U11 …
   U19). Rekreativci so svoja kategorija ne glede na starost. */
import type { LestvicaIgralcaDto, Spol, StarostniPas } from '../api/tipi'

export type Kategorija = 'CLANI' | 'U21' | 'U19' | 'U17' | 'U15' | 'U13' | 'U11' | 'REKREATIVCI'

export interface IzbranaLestvica {
  spol: Spol
  kategorija: Kategorija
}

/* Vrstni red v traku kategorij; na obeh širinah isti. */
export const KATEGORIJE: Kategorija[] = [
  'CLANI', 'U21', 'U19', 'U17', 'U15', 'U13', 'U11', 'REKREATIVCI',
]

const MLADINSKI_PASOVI: StarostniPas[] = ['U11', 'U13', 'U15', 'U17', 'U19', 'U21']

const SPOL_V_NASLOVU: Record<Spol, string> = { MOSKI: 'moski', ZENSKI: 'zenske' }

/* Polno ime je za bralnik zaslona in široko namizje, kratko za ozek trak. */
export function imeKategorije(kategorija: Kategorija, spol: Spol, kratko = false): string {
  if (kategorija === 'CLANI') return spol === 'ZENSKI' ? 'Članice' : 'Člani'
  if (kategorija === 'REKREATIVCI') {
    if (kratko) return 'Rekr.'
    return spol === 'ZENSKI' ? 'Rekreativke' : 'Rekreativci'
  }
  return kategorija
}

/* Pas je NAJOŽJI, ki mu igralec ustreza. Med člani so vsi tekmovalci, tudi
   veterani in igralci brez letnice; v mladinsko kategorijo igralca brez
   letnice ne uvrstimo, ker ne vemo, da sodi vanjo. */
export function vKategoriji(igralec: LestvicaIgralcaDto, kategorija: Kategorija): boolean {
  if (kategorija === 'REKREATIVCI') return igralec.rekreativec
  if (igralec.rekreativec) return false
  if (kategorija === 'CLANI') return true
  if (igralec.starostniPas === null) return false
  const mesto = MLADINSKI_PASOVI.indexOf(igralec.starostniPas)
  return mesto !== -1 && mesto <= MLADINSKI_PASOVI.indexOf(kategorija)
}

/* Igralčeva lastna kategorija: najožja, v kateri je. */
export function kategorijaIgralca(igralec: LestvicaIgralcaDto): Kategorija {
  if (igralec.rekreativec) return 'REKREATIVCI'
  const pas = igralec.starostniPas
  return pas !== null && MLADINSKI_PASOVI.includes(pas) ? (pas as Kategorija) : 'CLANI'
}

/* Izbira iz naslova (?spol=zenske&kategorija=u15). Neznana ali manjkajoča
   vrednost je null in ne napaka: povezavo je lahko kdo prepisal na roke. */
export function izNaslova(parametri: URLSearchParams): Partial<IzbranaLestvica> {
  const spol = (Object.keys(SPOL_V_NASLOVU) as Spol[]).find(
    (s) => SPOL_V_NASLOVU[s] === parametri.get('spol')?.toLowerCase(),
  )
  const kategorija = KATEGORIJE.find((k) => k === parametri.get('kategorija')?.toUpperCase())
  return { ...(spol && { spol }), ...(kategorija && { kategorija }) }
}

export function vNaslov({ spol, kategorija }: IzbranaLestvica): Record<string, string> {
  return { spol: SPOL_V_NASLOVU[spol], kategorija: kategorija.toLowerCase() }
}

/* Zapis na napravi je lahko star ali pokvarjen, zato gre skozi isto sito kot
   naslov. */
export function izShrambe(zapis: string | null): Partial<IzbranaLestvica> {
  return zapis ? izNaslova(new URLSearchParams(zapis)) : {}
}

export function vShrambo(izbira: IzbranaLestvica): string {
  return new URLSearchParams(vNaslov(izbira)).toString()
}

/* Kaj se odpre: naslov (deljena povezava) > lastna lestvica prijavljenega
   igralca > zadnja izbira na tej napravi > člani večje (moške) lestvice.
   Naslov s samo enim podatkom dopolni privzetek, ne naslednji vir: povezava
   ?kategorija=u15 mora vsem gostom pokazati isto. */
export function odprtaLestvica(
  naslov: Partial<IzbranaLestvica>,
  jaz: LestvicaIgralcaDto | undefined,
  shranjena: Partial<IzbranaLestvica>,
): IzbranaLestvica {
  const privzeta: IzbranaLestvica = { spol: 'MOSKI', kategorija: 'CLANI' }
  if (naslov.spol || naslov.kategorija) return { ...privzeta, ...naslov }
  if (jaz && jaz.spol !== null) return { spol: jaz.spol, kategorija: kategorijaIgralca(jaz) }
  return { ...privzeta, ...shranjena }
}

export interface VrsticaLestvice {
  igralec: LestvicaIgralcaDto
  mesto: number
  /* Premik v TEJ kategoriji; null = pred mesecem ga na lestvici še ni bilo. */
  premik: number | null
}

/* Izbrana lestvica z mesti od 1 in premikom. Vhod je v vrstnem redu strežnika
   (v njem odločajo tudi izenačenja), zato se tu ne razvršča znova.

   igralec.premik s strežnika je premik med VSEMI člani (oz. rekreativci): v
   U15 bi pisalo »↑6« nekomu, ki je med vrstniki pridobil eno mesto. Za
   mladinske kategorije se zato izpelje iz ratinga izpred 30 dni
   (rating − spremembaRatinga), ki ga vmesnik že ima. Izenačeni pred mesecem
   obdržijo današnji vrstni red (sort je stabilen), da izenačenje ne naredi
   premika, ki ga ni bilo. */
export function vrsticeLestvice(
  vsi: LestvicaIgralcaDto[],
  { spol, kategorija }: IzbranaLestvica,
): VrsticaLestvice[] {
  const izbrani = vsi.filter((v) => v.spol === spol && vKategoriji(v, kategorija))
  const izStreznika = kategorija === 'CLANI' || kategorija === 'REKREATIVCI'
  const mestaPrej = new Map<number, number>()
  if (!izStreznika) {
    izbrani
      .flatMap((v) =>
        v.rating !== null && v.spremembaRatinga !== null
          ? [{ id: v.idIgralca, prej: v.rating - v.spremembaRatinga }]
          : [],
      )
      .sort((a, b) => b.prej - a.prej)
      .forEach(({ id }, indeks) => mestaPrej.set(id, indeks + 1))
  }
  return izbrani.map((igralec, indeks) => {
    const mesto = indeks + 1
    const prej = mestaPrej.get(igralec.idIgralca)
    return {
      igralec,
      mesto,
      premik: izStreznika ? igralec.premik : prej === undefined ? null : prej - mesto,
    }
  })
}
