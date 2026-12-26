/* Poročilo samodejnega uvoza iz Stupe v vrstice za stran /uvoz. Vrstni red je isti kot v
   e-pošti (SporociloOUvozu): najprej, kar čaka na admina, nato vpisano, na koncu obvestila. */
import type { PorociloSamodejnegaUvoza, StanjeSamodejnegaTurnirja } from '../api/tipi'

export interface VrsticaPorocila {
  kaj: string
  pripis: string
  pot: string | null
}

export interface SklopPorocila {
  naslov: string
  /* Odprt je samo sklop, ki zahteva odločitev. */
  odprt: boolean
  vrstice: VrsticaPorocila[]
}

function sklanjaj(n: number, ena: string, dve: string, tri: string, pet: string): string {
  const ostanek = n % 100
  return `${n} ${ostanek === 1 ? ena : ostanek === 2 ? dve : ostanek === 3 || ostanek === 4 ? tri : pet}`
}

export function vrsticePorocila(p: PorociloSamodejnegaUvoza): {
  povzetek: string
  dobro: boolean
  sklopi: SklopPorocila[]
} {
  const turnirji = (stanje: StanjeSamodejnegaTurnirja): VrsticaPorocila[] =>
    p.turnirji
      .filter((t) => t.stanje === stanje)
      .map((t) => ({
        kaj: t.ime,
        pripis: t.razlogi.join(' '),
        pot: t.idTurnir !== null ? `/turnirji/${t.idTurnir}` : null,
      }))
  const vLigah = (vrstice: (l: PorociloSamodejnegaUvoza['lige'][number]) => string[]): VrsticaPorocila[] =>
    p.lige.flatMap((l) => vrstice(l).map((kaj) => ({ kaj, pripis: l.ime, pot: null })))

  const caka: VrsticaPorocila[] = [
    ...turnirji('CAKA_ADMINA'),
    ...p.lige.flatMap((l) => [
      ...(l.napaka ? [{ kaj: l.ime, pripis: l.napaka, pot: null }] : []),
      ...l.cakajo.map((c) => ({ kaj: c.kaj, pripis: `${l.ime}: ${c.razlog}`, pot: null })),
    ]),
  ]
  const srecanja = p.lige.flatMap((l) =>
    l.vpisana.map((s) => ({
      kaj: `${s.ekipi}  ${s.izid}`,
      pripis: l.ime,
      // poskusni zagon srečanja ni vpisal, zato zapisnika še ni
      pot: s.idSrecanje !== null && !p.poskus ? `/srecanja/${s.idSrecanje}` : null,
    })),
  )
  const uvozeni = turnirji(p.poskus ? 'PRIPRAVLJEN' : 'UVOZEN')
  const novi: VrsticaPorocila[] = [
    ...p.lige.flatMap((l) => l.vpisana.flatMap((s) => s.noviIgralci.map((kaj) => ({ kaj, pripis: s.ekipi, pot: null })))),
    ...p.turnirji.flatMap((t) => t.noviIgralci.map((kaj) => ({ kaj, pripis: t.ime, pot: null }))),
  ]

  const deli = [
    srecanja.length > 0 ? sklanjaj(srecanja.length, 'srečanje', 'srečanji', 'srečanja', 'srečanj') : null,
    uvozeni.length > 0 ? sklanjaj(uvozeni.length, 'turnir', 'turnirja', 'turnirji', 'turnirjev') : null,
  ].filter(Boolean)
  const glavni = deli.length === 0 ? 'Nič novega za uvoz.' : `${p.poskus ? 'Za uvoz' : 'Vpisano'}: ${deli.join(', ')}.`
  const povzetek = [
    p.napaka ? 'Uvoz ni uspel v celoti.' : null,
    glavni,
    caka.length > 0 ? `Čaka na odločitev: ${caka.length}.` : null,
  ].filter(Boolean).join(' ')

  const sklopi: SklopPorocila[] = [
    { naslov: 'Čaka na odločitev', odprt: true, vrstice: caka },
    { naslov: p.poskus ? 'Srečanja za vpis' : 'Vpisana srečanja', odprt: false, vrstice: srecanja },
    { naslov: p.poskus ? 'Turnirji za uvoz' : 'Uvoženi turnirji', odprt: false, vrstice: uvozeni },
    { naslov: 'Novi igralci v šifrantu', odprt: false, vrstice: novi },
    {
      naslov: 'Izida pri Stupi še ni',
      odprt: false,
      vrstice: [...vLigah((l) => l.brezIzida), ...turnirji('CAKA_IZIDE')],
    },
    {
      naslov: 'Stupa ima drugače kot Turnirko',
      odprt: false,
      vrstice: [...turnirji('SPREMENJEN'), ...vLigah((l) => l.razlike)],
    },
    {
      naslov: 'Opombe',
      odprt: false,
      vrstice: [...vLigah((l) => l.opombe), ...p.opombe.map((kaj) => ({ kaj, pripis: '', pot: null }))],
    },
  ]
  return { povzetek, dobro: !p.napaka && caka.length === 0, sklopi: sklopi.filter((s) => s.vrstice.length > 0) }
}
