/* "1 na 1": izid med dvema igralcema prek vseh tekmovanj z vrvjo vseh
   medsebojnih tekem. Vidno vsem (tudi gostom).

   Vidnega naslova stran nima: naslov sta imeni obeh igralcev, ki ju izriše
   komponenta EnaNaEna. */
import { EnaNaEna } from '../komponente/EnaNaEna'
import { GlavaDejanja, useNazaj } from '../komponente/GlavaTelefona'
import { useNaslovStrani } from '../pomozno/naslovStrani'

export function DvobojStran() {
  useNaslovStrani('1 na 1')
  useNazaj('/', 'Domov')
  return (
    <section className="dvoboj">
      {/* Naslov je viden samo bralniku zaslona: maketa ga nima, dokument brez
          imena pa je za tipkovnico in bralnik slepa stran. */}
      <h1 className="samo-za-bralnik">Primerjava dveh igralcev, 1 na 1</h1>
      <GlavaDejanja>
        <span className="dvoboj__glava">1 na 1</span>
      </GlavaDejanja>
      <EnaNaEna pokaziZgodovino />
    </section>
  )
}
