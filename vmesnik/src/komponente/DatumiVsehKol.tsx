/* Pogled »Datumi vseh kol«: prvi datum in razmik, iz katerih se izračunajo datumi
   naslednjih kol, s predogledom staro → novo.

   Predogled je pogoj in ne okras: polnilo prepiše tudi datume, ki jih je nekdo
   vpisal na roke, zato mora organizator videti, katera kola se spremenijo, še
   preden izračun uporabi. Dodana kola tu niso našteta — so nadomestni termini
   zunaj ritma lige in jih polnilo ne premakne. */
import { najdiKolo, odigranoKolo, type StanjeTerminov, type UreLige } from '../pomozno/srecanjaPoKolih'
import { kolTekst, obsegKol } from '../pomozno/terminiKola'
import { napolniKola, opisKola } from '../pomozno/terminiVnos'
import { sklon } from '../pomozno/oblikovanje'
import { StevilskoPolje } from './StevilskoPolje'

const NAJVEC_DNI = 365

export interface OsnutekVseh {
  od: number
  datum: string
  ura: string
  ureKrogov: string[]
  /* Vpis razmika v dneh; niz, ker je polje med tipkanjem lahko prazno. */
  razmik: string
  poMeri: boolean
}

/* Stanje, kakršno bo po uporabi, in kola, ki se spremenijo. */
export function napovedVseh(stanje: StanjeTerminov, osnutek: OsnutekVseh, ure: UreLige) {
  const razmik = Number(osnutek.razmik)
  const novo = razmik >= 1 ? napolniKola(stanje, { ...osnutek, razmik }, ure) : stanje
  const spremenjena = stanje.kola.filter((k) => {
    const n = najdiKolo(novo, k.kolo)
    return n?.datum !== k.datum || n.ura !== k.ura
      || stanje.srecanja.some((s, i) => s.kolo === k.kolo && s.ura !== novo.srecanja[i].ura)
  }).map((k) => k.kolo)
  return { novo, spremenjena }
}

interface Lastnosti {
  stanje: StanjeTerminov
  ure: UreLige
  naslednje: number | null
  osnutek: OsnutekVseh
  naSpremembo: (osnutek: OsnutekVseh) => void
  naUporabi: (novo: StanjeTerminov) => void
  naZbrisi: () => void
  naNazaj: () => void
}

export function DatumiVsehKol({
  stanje, ure, naslednje, osnutek, naSpremembo, naUporabi, naZbrisi, naNazaj,
}: Lastnosti) {
  const izZreba = stanje.kola.filter((k) => !k.dodano)
  const { novo, spremenjena } = napovedVseh(stanje, osnutek, ure)
  const n = spremenjena.length
  const pred = izZreba.filter((k) => k.kolo < osnutek.od).map((k) => k.kolo)
  const opisKolaIzbire = (kolo: number) =>
    kolo === naslednje ? ' (naslednje)' : odigranoKolo(stanje.srecanja, kolo) ? ' (odigrano)' : ''

  function nastaviRazmik(dni: string, poMeri: boolean) {
    naSpremembo({ ...osnutek, razmik: dni, poMeri })
  }

  return (
    <div className="termini__vsa" data-urejevalnik tabIndex={-1} role="group" aria-label="Datumi vseh kol">
      <button type="button" className="termini__povezava" onClick={naNazaj}>← Nazaj na razpored</button>
      <div className="termini__vsa-uvod">
        <h3>Datumi vseh kol</h3>
        <p className="termini__uvod">
          Vpiši prvi datum in razmik; datume naslednjih kol izračunamo sami. Spodaj vidiš, kaj se spremeni,
          še preden kar koli uporabiš.
        </p>
      </div>

      <div className="termini__racun">
        <div className="termini__polja">
          <label className="termini__polje termini__polje--izbira">
            <span className="oznaka-polja">Začni pri</span>
            <select value={osnutek.od}
              onChange={(d) => {
                const od = Number(d.target.value)
                naSpremembo({ ...osnutek, od, datum: najdiKolo(stanje, od)?.datum ?? '' })
              }}>
              {izZreba.map((k) => (
                <option key={k.kolo} value={k.kolo}>{k.kolo}. kolo{opisKolaIzbire(k.kolo)}</option>
              ))}
            </select>
          </label>
          <label className="termini__polje termini__polje--datum">
            <span className="oznaka-polja">Datum {osnutek.od}. kola</span>
            <input type="date" value={osnutek.datum}
              onChange={(d) => naSpremembo({ ...osnutek, datum: d.target.value })} />
          </label>
          {ure
            ? osnutek.ureKrogov.map((ura, krog) => (
              <label key={krog} className="termini__polje termini__polje--ura">
                <span className="oznaka-polja">{krog + 1}. krog</span>
                <input type="time" value={ura}
                  onChange={(d) => naSpremembo({
                    ...osnutek,
                    ureKrogov: osnutek.ureKrogov.map((u, i) => (i === krog ? d.target.value : u)),
                  })} />
              </label>
            ))
            : (
              <label className="termini__polje termini__polje--ura">
                <span className="oznaka-polja">Ura</span>
                <input type="time" value={osnutek.ura}
                  onChange={(d) => naSpremembo({ ...osnutek, ura: d.target.value })} />
              </label>
            )}
        </div>
        <div className="termini__polje">
          <span className="oznaka-polja">Kolo se igra vsakih</span>
          <div className="izbirnik termini__razmik" role="group" aria-label="Razmik med koli">
            {['7', '14'].map((dni) => (
              <button key={dni} type="button" className={gumbRazmika(!osnutek.poMeri && osnutek.razmik === dni)}
                aria-pressed={!osnutek.poMeri && osnutek.razmik === dni} onClick={() => nastaviRazmik(dni, false)}>
                {dni} dni
              </button>
            ))}
            <button type="button" className={gumbRazmika(osnutek.poMeri)} aria-pressed={osnutek.poMeri}
              onClick={() => nastaviRazmik(osnutek.razmik, true)}>
              Drugo
            </button>
            {osnutek.poMeri && (
              <label className="termini__dni">
                <StevilskoPolje aria-label="Razmik v dneh" najvec={NAJVEC_DNI} vrednost={osnutek.razmik}
                  naSpremembo={(v) => nastaviRazmik(v, true)} />
                <span>dni</span>
              </label>
            )}
          </div>
        </div>
      </div>

      <div>
        <div className="termini__razdelek">
          <span>Predogled</span>
          <span className={'termini__razdelek-povzetek' + (n > 0 ? ' termini__razdelek-povzetek--novo' : '')}
            role="status">
            {n > 0
              ? `${sklon(n, 'spremeni se', 'spremenita se', 'spremenijo se', 'spremeni se')} ${n} ${kolTekst(n)}`
              : 'nič se ne spremeni'}
          </span>
        </div>
        <table className="termini__napoved">
          <thead>
            <tr><th scope="col">Kolo</th><th scope="col">Zdaj</th><th scope="col">Novo</th></tr>
          </thead>
          <tbody>
            {izZreba.filter((k) => k.kolo >= osnutek.od).map((k) => {
              const spremenjeno = spremenjena.includes(k.kolo)
              const zdaj = opisKola(stanje, k.kolo, ure)
              return (
                <tr key={k.kolo} className={spremenjeno ? 'termini__napoved-novo' : undefined}>
                  <th scope="row">{k.kolo}. kolo</th>
                  <td>{spremenjeno ? <s>{zdaj}</s> : zdaj}</td>
                  <td>{spremenjeno ? opisKola(novo, k.kolo, ure) : 'enako'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="termini__pojasnilo termini__napoved-opomba">
          {pred.length > 0 && `${obsegKol(pred)} ${pred.length === 1 ? 'ostane' : 'ostanejo'}, kot so. `}
          Prestavljena srečanja{izZreba.length < stanje.kola.length && ' in dodana kola'} ostanejo, kot so.
          Spremembe se dodajo k ostalim in se shranijo šele s »Shrani«.
        </p>
      </div>

      <div className="termini__gumbi">
        <button type="button" className="gumb gumb--glavni" disabled={n === 0} onClick={() => naUporabi(novo)}>
          {n > 0 ? `Uporabi za ${n} ${kolTekst(n)}` : 'Ni sprememb'}
        </button>
        <button type="button" className="gumb gumb--majhen" onClick={naNazaj}>Prekliči</button>
        <button type="button" className="gumb gumb--majhen termini__odstrani" onClick={naZbrisi}
          disabled={izZreba.every((k) => k.datum === '')}>
          Zbriši vse datume
        </button>
      </div>
    </div>
  )
}

function gumbRazmika(aktiven: boolean): string {
  return 'izbirnik__gumb izbirnik__gumb--polje' + (aktiven ? ' izbirnik__gumb--aktiven' : '')
}
