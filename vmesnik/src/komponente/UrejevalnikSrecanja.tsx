/* Urejevalnik »Prestavi« pod vrstico srečanja: v katero kolo gre, kdaj in zakaj.

   Kolo se izbere s ploščico in ne s seznamom: organizator ob izbiri vidi, katera
   kola so ekipama prosta, in mu tega ni treba iskati po razporedu. Vnos je
   osnutek — v stanje okna gre šele s potrditvijo, na strežnik pa s »Shrani«. */
import type { FormEvent } from 'react'

import {
  besedaPotrditve,
  izberiCilj,
  jePrestavljeno,
  najdiKolo,
  NAJVEC_ZNAKOV_RAZLOGA,
  opozoriloPrestavitve,
  ostajaVSvojemKolu,
  oznakaSrecanja,
  plosciceKol,
  seVraca,
  spremeniDan,
  type OsnutekPrestavitve,
  type StanjeTerminov,
  type UreLige,
  type VnosSrecanja,
} from '../pomozno/srecanjaPoKolih'
import { danDolgo } from '../pomozno/terminiKola'

interface Lastnosti {
  srecanje: VnosSrecanja
  stanje: StanjeTerminov
  ure: UreLige
  osnutek: OsnutekPrestavitve
  naSpremembo: (osnutek: OsnutekPrestavitve) => void
  naPotrdi: () => void
  naPreklici: () => void
}

export function UrejevalnikSrecanja({
  srecanje: s, stanje, ure, osnutek, naSpremembo, naPotrdi, naPreklici,
}: Lastnosti) {
  const { cilj } = osnutek
  const kolo = typeof cilj === 'number' ? najdiKolo(stanje, cilj) : undefined
  const opozorilo = opozoriloPrestavitve(s, osnutek, stanje, ure)
  /* V kolu iz žreba sta dan in razlog od kola; ura je srečanjeva samo pri ligi z urami. */
  const vKoluIzZreba = seVraca(s, cilj) || ostajaVSvojemKolu(s, cilj)
  const zDnem = kolo !== undefined && !vKoluIzZreba
  const zUro = kolo !== undefined && (!vKoluIzZreba || ure !== null)
  const zRazlogom = cilj !== null && !vKoluIzZreba

  function obOddaji(dogodek: FormEvent) {
    dogodek.preventDefault()
    if (cilj !== null && opozorilo?.raven !== 'trk') naPotrdi()
  }

  const danes = s.kolo === null ? 'brez termina' : `v ${s.kolo}. kolu`
  return (
    <form className="termini__urejevalnik termini__urejevalnik--srecanje" data-urejevalnik tabIndex={-1}
      aria-label={`Kam prestaviš ${oznakaSrecanja(s)}?`} onSubmit={obOddaji}>
      <div className="termini__vprasanje">
        <strong>Kam prestaviš {oznakaSrecanja(s)}?</strong>
        <span className="termini__mono">
          po žrebu {s.izvirnoKolo}. kolo{jePrestavljeno(s) && ` · zdaj ${danes}`}
        </span>
      </div>

      <div className="termini__ploscice" role="group" aria-label="Kolo, v katerem se bo igralo">
        {plosciceKol(s, stanje, ure).map((p) => (
          <button key={p.cilj} type="button" disabled={p.onemogocena}
            className={`termini__ploscica termini__ploscica--${p.videz}`
              + (cilj === p.cilj ? ' termini__ploscica--izbrana' : '')}
            aria-pressed={cilj === p.cilj} aria-label={p.opis}
            onClick={() => naSpremembo(izberiCilj(osnutek, s, p.cilj, stanje, ure))}>
            <span className="termini__ploscica-stevilka">{p.stevilka}</span>
            <span className="termini__ploscica-datum">{p.datum}</span>
            <span className="termini__ploscica-stanje">{p.stanje}</span>
          </button>
        ))}
      </div>
      <p className="termini__legenda">
        <b className="termini__legenda-prosto">Prosto</b>{' '}
        {ure ? 'ekipi imata tam še prosto uro' : 'ekipi tam ne igrata'} ·{' '}
        <b className="termini__legenda-igra">Igra</b> ekipa tam že igra, potrebna je druga ura ·{' '}
        <b className="termini__legenda-zreb">Žreb</b> kolo po žrebu
      </p>

      {cilj !== null && (
        <div className="termini__izbrano">
          {zUro && (
            <div className="termini__polja">
              {zDnem && (
                <label className="termini__polje termini__polje--datum">
                  <span className="oznaka-polja">Dan</span>
                  <input type="date" value={osnutek.dan}
                    onChange={(d) => naSpremembo(spremeniDan(osnutek, s, d.target.value, stanje, ure))} />
                  <span className="termini__polje-opis">
                    {osnutek.dan
                      ? `${danDolgo(osnutek.dan)} · ${osnutek.dan === kolo.datum ? 'dan kola' : 'ne na dan kola'}`
                      : 'brez datuma'}
                  </span>
                </label>
              )}
              <label className="termini__polje termini__polje--ura">
                <span className="oznaka-polja">Ura</span>
                <input type="time" value={osnutek.ura}
                  onChange={(d) => naSpremembo({ ...osnutek, ura: d.target.value, uraRocna: true })} />
              </label>
            </div>
          )}
          {/* Živo območje stoji ves čas: bralnik prebere samo spremembo v njem. */}
          <div role="status">
            {opozorilo && (
              <div className={`termini__opozorilo termini__opozorilo--${opozorilo.raven}`}>
                <p>{opozorilo.besedilo}</p>
                {opozorilo.predlog && (
                  <button type="button" className="gumb"
                    onClick={() => naSpremembo({ ...osnutek, ura: opozorilo.predlog, uraRocna: true })}>
                    Uporabi {opozorilo.predlog}
                  </button>
                )}
              </div>
            )}
          </div>
          {zRazlogom && (
            <label className="termini__polje">
              <span className="oznaka-polja termini__razlog-oznaka">
                <span>Razlog · neobvezno</span>
                <span>{osnutek.razlog.length}/{NAJVEC_ZNAKOV_RAZLOGA}</span>
              </span>
              <input type="text" value={osnutek.razlog} maxLength={NAJVEC_ZNAKOV_RAZLOGA}
                placeholder="npr. dvorana zasedena"
                onChange={(d) => naSpremembo({ ...osnutek, razlog: d.target.value })} />
              <span className="termini__pojasnilo">
                Razlog je javen na strani lige. Brez osebnih podatkov.
              </span>
            </label>
          )}
        </div>
      )}

      <div className="termini__gumbi">
        <button type="submit" className="gumb gumb--glavni"
          disabled={cilj === null || opozorilo?.raven === 'trk'}>
          {besedaPotrditve(s, cilj)}
        </button>
        <button type="button" className="gumb gumb--majhen" onClick={naPreklici}>Prekliči</button>
      </div>
    </form>
  )
}

