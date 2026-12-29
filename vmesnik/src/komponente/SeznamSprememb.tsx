/* »Neshranjene spremembe«: vse, kar se od odprtja okna razlikuje, staro → novo.

   Seznam je izračunan iz stanja (pomozno/terminiVnos), ne zapisan ob klikih, zato
   se njegova dolžina vedno ujema s »Shrani (n)«. */
import type { Sprememba } from '../pomozno/terminiVnos'

interface Lastnosti {
  spremembe: Sprememba[]
  /* Odprt in spremenjen urejevalnik računa s tem stanjem; razveljavitev bi mu ga
     izmaknila. */
  onemogoceno: boolean
  naRazveljavi: (sprememba: Sprememba) => void
}

export function SeznamSprememb({ spremembe, onemogoceno, naRazveljavi }: Lastnosti) {
  return (
    <div className="termini__spremembe" id="termini-spremembe" role="region" aria-label="Neshranjene spremembe">
      <span className="termini__razdelek">Neshranjene spremembe</span>
      <ul>
        {spremembe.map((s) => (
          <li key={s.kljuc}>
            <div>
              <span className="termini__sprememba-naslov">{s.naslov}</span>
              <span className="termini__sprememba-opis">
                <s>{s.prej}</s> → <b>{s.zdaj}</b>
              </span>
            </div>
            <button type="button" className="gumb gumb--majhen" disabled={onemogoceno}
              aria-label={`Razveljavi: ${s.naslov}`} onClick={() => naRazveljavi(s)}>
              Razveljavi
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
