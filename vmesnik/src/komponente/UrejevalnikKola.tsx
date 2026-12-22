/* Urejevalnik termina enega kola in vnos novega kola (isti polji, drug izid).

   Prestavljeno kolo naslednjih NE premakne samo — ta so že objavljena in bi se
   tiho zamaknila. Organizator zamik izbere s kljukico, ki poimenuje, katera kola
   gredo z njim in za koliko. */
import type { FormEvent } from 'react'

import { najdiKolo, type StanjeTerminov, type UreLige } from '../pomozno/srecanjaPoKolih'
import {
  danDolgo,
  danKratica,
  dniTekst,
  kolTekst,
  obsegKol,
  polnoImeDneva,
  razlikaDni,
} from '../pomozno/terminiKola'
import { kolaZaZamik, smeOdstraniti, type Ritem, type TerminKolaVnos } from '../pomozno/terminiVnos'

export interface OsnutekKola extends TerminKolaVnos {
  zamakni: boolean
}

interface Lastnosti {
  /* Številka kola; pri novem kolu tista, ki jo bo dobilo. */
  kolo: number
  novo?: boolean
  stanje: StanjeTerminov
  ure: UreLige
  ritem: Ritem
  osnutek: OsnutekKola
  naSpremembo: (osnutek: OsnutekKola) => void
  naPotrdi: () => void
  naPreklici: () => void
  naOdstrani?: () => void
}

/* Za koliko dni in katera kola premakne potrjen osnutek; prazno = nič. */
export function zamikOsnutka(stanje: StanjeTerminov, kolo: number, osnutek: OsnutekKola) {
  const prej = najdiKolo(stanje, kolo)?.datum ?? ''
  const dni = prej && osnutek.datum ? razlikaDni(prej, osnutek.datum) : 0
  return { dni, kola: dni === 0 ? [] : kolaZaZamik(stanje, kolo) }
}

export function UrejevalnikKola({
  kolo, novo = false, stanje, ure, ritem, osnutek, naSpremembo, naPotrdi, naPreklici, naOdstrani,
}: Lastnosti) {
  const zapis = najdiKolo(stanje, kolo)
  const dodano = novo || zapis?.dodano === true
  /* Dodano kolo brez dneva ne obstaja (zapis ga zahteva); kolu iz žreba se datum
     sme zbrisati. */
  const manjkaDatum = dodano && osnutek.datum === ''
  const odstopa = osnutek.datum !== '' && ritem.dan !== null && danKratica(osnutek.datum) !== ritem.dan
  const zamik = novo ? { dni: 0, kola: [] } : zamikOsnutka(stanje, kolo, osnutek)
  const premaknjenih = osnutek.zamakni ? zamik.kola.length : 0
  const prazno = dodano && !novo && !stanje.srecanja.some((s) => s.kolo === kolo)
  const naslov = novo ? `Kdaj se igra novo, ${kolo}. kolo?` : `Kdaj se igra ${kolo}. kolo?`

  function obOddaji(dogodek: FormEvent) {
    dogodek.preventDefault()
    if (!manjkaDatum) naPotrdi()
  }

  return (
    <form className="termini__urejevalnik" data-urejevalnik tabIndex={-1} aria-label={naslov} onSubmit={obOddaji}>
      <div className="termini__vprasanje">
        <strong>{naslov}</strong>
        {novo && (
          <span className="termini__pojasnilo">
            Kolo se doda med ostala, zaenkrat brez srečanj. Srečanja vanj prestaviš s »Prestavi«.
          </span>
        )}
      </div>
      <div className="termini__polja">
        <label className="termini__polje termini__polje--datum">
          <span className="oznaka-polja">Datum</span>
          <input type="date" value={osnutek.datum} required={dodano}
            onChange={(d) => naSpremembo({ ...osnutek, datum: d.target.value })} />
          <span className={'termini__polje-opis' + (odstopa ? ' termini__polje-opis--odstopa' : '')}>
            {osnutek.datum
              ? danDolgo(osnutek.datum) + (odstopa ? ` · druga kola: ${polnoImeDneva(ritem.dan ?? '')}` : '')
              : dodano ? 'datum je obvezen' : 'brez datuma'}
          </span>
        </label>
        {/* Pri ligi z urami uro nosijo srečanja; dodano kolo jih iz žreba nima. */}
        {ure
          ? osnutek.ureKrogov.map((ura, krog) => ura !== null && (
            <label key={krog} className="termini__polje termini__polje--ura">
              <span className="oznaka-polja">{krog + 1}. krog</span>
              <input type="time" value={ura} disabled={osnutek.datum === ''}
                onChange={(d) => naSpremembo({
                  ...osnutek,
                  ureKrogov: osnutek.ureKrogov.map((u, i) => (i === krog ? d.target.value : u)),
                })} />
            </label>
          ))
          : (
            <label className="termini__polje termini__polje--ura">
              <span className="oznaka-polja">Ura</span>
              <input type="time" value={osnutek.ura} disabled={osnutek.datum === ''}
                onChange={(d) => naSpremembo({ ...osnutek, ura: d.target.value })} />
            </label>
          )}
      </div>

      {zamik.kola.length > 0 && (
        <label className="termini__zamik">
          <input type="checkbox" checked={osnutek.zamakni}
            onChange={(d) => naSpremembo({ ...osnutek, zamakni: d.target.checked })} />
          <span>
            Zamakni tudi {obsegKol(zamik.kola)} za {zamik.dni > 0 ? '+' : '−'}{dniTekst(zamik.dni)}
          </span>
        </label>
      )}

      <div className="termini__gumbi">
        <button type="submit" className="gumb gumb--glavni" disabled={manjkaDatum}>
          {novo
            ? `Dodaj ${kolo}. kolo`
            : premaknjenih > 0 ? `Potrdi ${premaknjenih + 1} ${kolTekst(premaknjenih + 1)}` : 'Potrdi'}
        </button>
        <button type="button" className="gumb gumb--majhen" onClick={naPreklici}>Prekliči</button>
        {prazno && naOdstrani && smeOdstraniti(stanje, kolo) && (
          <button type="button" className="gumb gumb--majhen gumb--nevaren termini__odstrani" onClick={naOdstrani}>
            Odstrani kolo
          </button>
        )}
      </div>
      {prazno && !smeOdstraniti(stanje, kolo) && (
        <p className="termini__pojasnilo">Odstrani se lahko samo zadnje dodano kolo.</p>
      )}
    </form>
  )
}
