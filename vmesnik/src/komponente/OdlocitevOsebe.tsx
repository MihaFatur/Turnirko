/* Oseba iz Stupe, ki je strežnik ne zna varno povezati z registrom: admin izbere igralca ali
   vpiše novega (uvoz NTZS in prenos žreba). */
import { Link } from 'react-router-dom'

import type { OdlocitevIstovetnosti, OdlocitevUvoza, Spol } from '../api/tipi'
import { odlocitevPopolna } from '../pomozno/odlocitveUvoza'
import { oblikujDatum } from '../pomozno/oblikovanje'

export function OdlocitevOsebe({
  oseba,
  vrednost,
  onSprememba,
}: {
  oseba: OdlocitevIstovetnosti
  vrednost: OdlocitevUvoza | undefined
  onSprememba: (v: OdlocitevUvoza | null) => void
}) {
  const ime = `odlocitev-${oseba.idOsebe}`
  const nov = vrednost !== undefined && vrednost.idIgralec === null
  const podrobnosti = [
    oseba.rojstvo ? `r. ${oblikujDatum(oseba.rojstvo)}` : 'brez datuma rojstva',
    oseba.spol === 'MOSKI' ? 'moški' : oseba.spol === 'ZENSKI' ? 'ženska' : null,
    oseba.licenca ? `licenca ${oseba.licenca}` : null,
    oseba.klub,
    `Stupa ${oseba.idOsebe}`,
  ].filter(Boolean).join(' · ')

  function popravi(polja: Partial<OdlocitevUvoza>) {
    onSprememba({ ...(vrednost as OdlocitevUvoza), ...polja })
  }

  return (
    <fieldset className={'uvoz__oseba' + (odlocitevPopolna(oseba, vrednost) ? ' uvoz__oseba--odlocena' : '')}>
      <legend className="uvoz__oseba-ime">{oseba.ime ?? '(brez imena)'}</legend>
      <p className="uvoz__pod">{podrobnosti}</p>
      <p className="uvoz__razlog">{oseba.razlog}</p>

      {oseba.kandidati.map((k) => (
        <label key={k.idIgralec} className="uvoz__moznost">
          <input
            type="radio"
            name={ime}
            checked={vrednost?.idIgralec === k.idIgralec}
            onChange={() =>
              onSprememba({ idOsebe: oseba.idOsebe, idIgralec: k.idIgralec, ime: null, priimek: null, datumRojstva: null, spol: null })
            }
          />
          <span>
            Poveži z <Link to={`/igralci/${k.idIgralec}/profil`}>{k.polnoIme}</Link>
            <span className="uvoz__pod">
              {[k.rojstvo ? `r. ${oblikujDatum(k.rojstvo)}` : null, k.licenca ? `licenca ${k.licenca}` : null, k.klub]
                .filter(Boolean).join(' · ') || 'brez podatkov'}
            </span>
          </span>
        </label>
      ))}
      {oseba.kandidati.length === 0 && (
        <p className="namig">V registru ni igralca, ki bi lahko bil ta oseba.</p>
      )}

      <label className="uvoz__moznost">
        <input
          type="radio"
          name={ime}
          checked={nov}
          onChange={() =>
            onSprememba({
              idOsebe: oseba.idOsebe,
              idIgralec: null,
              ime: oseba.predlogIme,
              priimek: oseba.predlogPriimek,
              datumRojstva: null,
              spol: null,
            })
          }
        />
        <span>Nov igralec</span>
      </label>

      {nov && vrednost && (
        <div className="obrazec__vrstica uvoz__nov">
          <label className="obrazec__polje">
            <span>Ime{oseba.manjka.includes('IME') ? ' *' : ''}</span>
            <input value={vrednost.ime ?? ''} maxLength={30} onChange={(d) => popravi({ ime: d.target.value || null })} />
          </label>
          <label className="obrazec__polje">
            <span>Priimek{oseba.manjka.includes('IME') ? ' *' : ''}</span>
            <input
              value={vrednost.priimek ?? ''}
              maxLength={40}
              onChange={(d) => popravi({ priimek: d.target.value || null })}
            />
          </label>
          {oseba.manjka.includes('ROJSTVO') && (
            <label className="obrazec__polje">
              <span>Datum rojstva *</span>
              <input
                type="date"
                value={vrednost.datumRojstva ?? ''}
                onChange={(d) => popravi({ datumRojstva: d.target.value || null })}
              />
            </label>
          )}
          {oseba.manjka.includes('SPOL') && (
            <label className="obrazec__polje">
              <span>Spol *</span>
              <select value={vrednost.spol ?? ''} onChange={(d) => popravi({ spol: (d.target.value || null) as Spol | null })}>
                <option value="">— izberi —</option>
                <option value="MOSKI">Moški</option>
                <option value="ZENSKI">Ženski</option>
              </select>
            </label>
          )}
        </div>
      )}
      {vrednost && (
        <button type="button" className="povezava-gumb" onClick={() => onSprememba(null)}>
          Počisti odločitev
        </button>
      )}
    </fieldset>
  )
}
