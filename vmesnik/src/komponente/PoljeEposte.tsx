/* Polje za e-pošto v registraciji: zatipkano domeno (gmail.con) pove takoj, ko oseba polje
   zapusti, in jo popravi z enim klikom. Med tipkanjem molči, ker je »gmail.co« na poti do
   »gmail.com«. Kdaj se napaka pokaže, drži klicatelj (`prikaziNapako`): pokazati jo mora tudi
   ob kliku na Naprej, kadar je naslov izpolnil brskalnik in polja nihče ni zapustil. */
import { useId, useRef, type ReactNode } from 'react'

import { napakaEposte } from '../pomozno/eposta'

export function PoljeEposte({
  oznaka,
  vrednost,
  naSpremembo,
  prikaziNapako,
  naPrikazNapake,
  autoComplete,
  autoFocus,
  pripis,
}: {
  oznaka: string
  vrednost: string
  naSpremembo: (vrednost: string) => void
  prikaziNapako: boolean
  naPrikazNapake: (prikazi: boolean) => void
  autoComplete?: string
  /* Oseba se je na korak vrnila popravit prav to polje. */
  autoFocus?: boolean
  pripis?: ReactNode
}) {
  const polje = useRef<HTMLInputElement>(null)
  const idNapake = useId()
  const napaka = prikaziNapako && vrednost.trim() ? napakaEposte(vrednost) : null

  function spremeni(nova: string) {
    naPrikazNapake(false)
    naSpremembo(nova)
  }

  return (
    <div className="polje-eposte">
      <label className="obrazec__polje">
        <span>{oznaka}</span>
        <input
          ref={polje}
          type="email"
          value={vrednost}
          onChange={(d) => spremeni(d.target.value)}
          onBlur={() => naPrikazNapake(true)}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          aria-invalid={napaka ? true : undefined}
          aria-describedby={napaka ? idNapake : undefined}
        />
        {pripis}
      </label>
      {/* Zunaj oznake: klik na gumb v <label> bi sprožil še polje. */}
      {napaka && (
        <div className="napaka napaka__vrsta" id={idNapake} role="alert">
          <span>{napaka.sporocilo}</span>
          {napaka.popravek && (
            <button
              type="button"
              className="gumb"
              onClick={() => {
                spremeni(napaka.popravek!.naslov)
                polje.current?.focus()
              }}
            >
              Popravi v {napaka.popravek.domena}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
