/* Kam na namizju stopi oblaček gumba »?«. Mere gumba, oblačka in okna prebere
   NamigVsebina po izrisu; tu je samo odločitev, da jo test preveri brez brskalnika.

   Vrstni red: cel pod gumbom, cel nad njim, nato OB gumbu. Obrazec stoji na
   sredini zaslona, zato je na prenosniku pod »?« in nad njim le polovica višine
   okna in je bil oblaček s sliko odrezan; ob gumbu ima na voljo vso višino.
   Šele kadar tudi ob gumbu ni širine (ozko okno), stoji na strani z več
   prostora in vsebina drsi. Gumba, ob katerem stoji, ne pokrije. */

/* Najmanjši odmik oblačka od roba okna. */
export const ROB = 16
export const SIRINA = 340

const ODMIK_OD_GUMBA = 8

/* Glava in »Preberi več« vzameta dobrih 110 px; pri manjši višini bi od besedila
   ostala reža. */
const NAJMANJSA_VISINA = 240

export interface Lega {
  levo: number
  zgoraj: number
  /* Omejitev višine, kadar oblaček ne gre cel v okno (vsebina drsi). */
  najvisje?: number
}

interface Mere {
  sirina: number
  visina: number
}

function stisni(vrednost: number, najmanj: number, najvec: number): number {
  return Math.max(najmanj, Math.min(vrednost, najvec))
}

export function legaNamiga(
  gumb: { left: number; right: number; top: number; bottom: number },
  oblacek: Mere,
  okno: Mere,
): Lega {
  const { sirina, visina } = oblacek
  const podGumbom = gumb.bottom + ODMIK_OD_GUMBA
  const spodaj = okno.visina - ROB - podGumbom
  const zgoraj = gumb.top - ODMIK_OD_GUMBA - ROB
  const levo = stisni(gumb.left - 12, ROB, okno.sirina - sirina - ROB)

  if (visina <= spodaj) return { levo, zgoraj: podGumbom }
  if (visina <= zgoraj) return { levo, zgoraj: gumb.top - ODMIK_OD_GUMBA - visina }

  const vsaVisina = okno.visina - 2 * ROB
  const cezVisino = (x: number): Lega =>
    visina <= vsaVisina
      ? { levo: x, zgoraj: stisni(gumb.top - 12, ROB, okno.visina - ROB - visina) }
      : { levo: x, zgoraj: ROB, najvisje: vsaVisina }

  /* Desno pred levo: oznaka polja je levo od gumba in ostane vidna. */
  const desno = gumb.right + ODMIK_OD_GUMBA
  if (desno + sirina <= okno.sirina - ROB) return cezVisino(desno)
  const levoOdGumba = gumb.left - ODMIK_OD_GUMBA - sirina
  if (levoOdGumba >= ROB) return cezVisino(levoOdGumba)

  /* Ozko in nizko okno: raje čez gumb kot drobna reža ob njem. */
  if (Math.max(spodaj, zgoraj) < NAJMANJSA_VISINA) return cezVisino(levo)
  return spodaj >= zgoraj
    ? { levo, zgoraj: podGumbom, najvisje: spodaj }
    : { levo, zgoraj: ROB, najvisje: zgoraj }
}
