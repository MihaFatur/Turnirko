/* Okno izračuna enega kroga (prenova skupin 8. 12. 2026, design_handoff_skupine_matrika,
   DESIGN.md 5l). Odpre ga modri oklepaj ob mestih v matriki oz. tap na mesto na
   telefonu — samo za krog, ki mu pripada vrstica, ne za vse kroge skupine.

   Bralec mora iz okna razbrati tri stvari: kdo je na katerem mestu (pas z mesti na
   vrhu), katero merilo je odločilo (merila po vrsti, odločeno poudarjeno) in zakaj ne
   šteje cela skupina (najpogostejše vprašanje ob mizi). Kaj je štelo, pove strežnik
   (KrogDto); besedila izpelje pomozno/skupine.

   Na telefonu je okno spodnji list (90 % višine, drsi samo vsebina lista). Krožni
   sistem in SV regija še uporabljata starejše IzracunKrogaOkno. */
import type { KrogDto, TekmaDto } from '../api/tipi'
import {
  celicaMatrike,
  korakiKroga,
  naslovKroga,
  uvodKroga,
  zakajKroga,
  type ClanSkupine,
  type KorakIzracuna,
} from '../pomozno/skupine'
import { ModalnoOkno } from './ModalnoOkno'

interface Lastnosti {
  /* Oznaka skupine (»A«). */
  oznaka: string
  krog: KrogDto
  clani: ClanSkupine[]
  tekme: TekmaDto[]
  ekipno: boolean
  onZapri: () => void
}

export function KrogOkno({ oznaka, krog, clani, tekme, ekipno, onZapri }: Lastnosti) {
  const naslov = naslovKroga(krog)
  const vKrogu = krog.clani
    .map((c) => clani.find((x) => x.idPrijave === c.idPrijave))
    .filter((c): c is ClanSkupine => c !== undefined)
  const koraki = korakiKroga(krog, clani, ekipno)
  const zakaj = zakajKroga(krog, clani, ekipno)
  return (
    <ModalnoOkno naslov={`Skupina ${oznaka}: ${naslov}`} krog onZapri={onZapri}>
      <div className="krog-okno__glava">
        <h2 className="krog-okno__naslov">
          <span className="krog-okno__nad">Skupina {oznaka} · izračun kroga</span>
          {naslov}
        </h2>
        {/* Vidno besedilo je ime gumba; znak »×« ni ikona. */}
        <button type="button" className="krog-okno__zapri" onClick={onZapri}>
          Zapri ×
        </button>
      </div>

      <div className="krog-okno__izid">
        {vKrogu.map((c) => (
          <div key={c.idPrijave} className="krog-okno__clan">
            <span className="krog-okno__mesto">{c.mesto}.</span>
            <span className="krog-okno__ime">{c.priimek}</span>
            <span className="krog-okno__cela">
              V skupini {c.niziZa}:{c.niziProti}
            </span>
          </div>
        ))}
      </div>

      <div className="krog-okno__telo">
        <p className="krog-okno__uvod">{uvodKroga(krog, clani, ekipno)}</p>
        {!krog.vseTekmeOdigrane && (
          <p className="krog-okno__opomba">Vse tekme še niso odigrane, zato se izračun lahko spremeni.</p>
        )}

        <div className="krog-okno__sklop">
          <span className="krog-okno__oznaka">Kako je odločeno · merila po vrsti</span>
          {koraki.map((korak) => (
            <Korak key={korak.st} korak={korak} />
          ))}
        </div>

        {vKrogu.length > 2 && (
          <div className="krog-okno__sklop">
            <span className="krog-okno__oznaka">Dokaz · {ekipno ? 'srečanja' : 'tekme'} med njimi</span>
            <div className="krog-okno__dokaz" role="table" aria-label={`${ekipno ? 'Srečanja' : 'Tekme'} med člani kroga`}>
              <div className="krog-okno__dokaz-vrstica" role="row">
                <span aria-hidden="true" />
                <span className="krog-okno__dokaz-celice" role="none">
                  {vKrogu.map((c) => (
                    <span key={c.idPrijave} className="krog-okno__dokaz-stolpec" role="columnheader">
                      {c.priimek}
                    </span>
                  ))}
                </span>
              </div>
              {vKrogu.map((vrstica) => (
                <div key={vrstica.idPrijave} className="krog-okno__dokaz-vrstica" role="row">
                  <span className="krog-okno__dokaz-ime" role="rowheader">
                    {vrstica.mesto}. {vrstica.priimek}
                  </span>
                  <span className="krog-okno__dokaz-celice" role="none">
                    {vKrogu.map((stolpec) => {
                      const celica = celicaMatrike(tekme, vrstica.idPrijave, stolpec.idPrijave)
                      if (celica.vrsta === 'jaz') {
                        return <span key={stolpec.idPrijave} className="krog-okno__dokaz-celica krog-okno__dokaz-celica--jaz" role="cell" aria-hidden="true" />
                      }
                      const odigrana = celica.vrsta === 'zmaga' || celica.vrsta === 'poraz'
                      return (
                        <span
                          key={stolpec.idPrijave}
                          className={`krog-okno__dokaz-celica krog-okno__dokaz-celica--${odigrana ? celica.vrsta : 'ni'}`}
                          role="cell"
                          aria-label={`${vrstica.priimek} proti ${stolpec.priimek}: ${
                            odigrana ? `${celica.izid}, ${celica.vrsta}` : 'še ni odigrano'
                          }`}
                        >
                          {odigrana ? celica.izid : '–'}
                        </span>
                      )
                    })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {zakaj && (
          <div className="krog-okno__zakaj">
            <span className="krog-okno__oznaka">Zakaj ne šteje cela skupina?</span>
            <span className="krog-okno__zakaj-besedilo">{zakaj}</span>
          </div>
        )}
      </div>
    </ModalnoOkno>
  )
}

const OZNAKA_KORAKA: Record<KorakIzracuna['vrsta'], string> = {
  izenaceno: 'Izenačeno',
  odloceno: 'Odločeno',
  preskok: 'Ni bilo treba',
}

function Korak({ korak }: { korak: KorakIzracuna }) {
  if (korak.vrsta === 'odloceno') {
    return (
      <div className="krog-okno__korak krog-okno__korak--odloceno">
        <div className="krog-okno__korak-vrsta">
          <span className="krog-okno__st">{korak.st}</span>
          <span className="krog-okno__merilo">{korak.merilo}</span>
          <span className="krog-okno__znacka">{OZNAKA_KORAKA.odloceno}</span>
        </div>
        <div className="krog-okno__vrednosti">
          {korak.vrednosti.map((v) => (
            <span key={v.ime} className="krog-okno__vrednost">
              <span className="krog-okno__vrednost-ime">{v.ime}</span>
              <span className="krog-okno__vrednost-st">{v.vrednost}</span>
              {v.pod && <span className="krog-okno__vrednost-pod">{v.pod}</span>}
            </span>
          ))}
        </div>
      </div>
    )
  }
  return (
    <div className={`krog-okno__korak krog-okno__korak-vrsta krog-okno__korak--${korak.vrsta}`}>
      <span className="krog-okno__st">{korak.st}</span>
      {korak.vrsta === 'izenaceno' ? (
        <span className="krog-okno__merilo-sklop">
          <span className="krog-okno__merilo">{korak.merilo}</span>
          <span className="krog-okno__vrstica">
            {korak.vrednosti.map((v) => `${v.ime} ${v.vrednost}`).join(' · ')}
          </span>
        </span>
      ) : (
        <span className="krog-okno__merilo">{korak.merilo}</span>
      )}
      <span className="krog-okno__znacka">{OZNAKA_KORAKA[korak.vrsta]}</span>
    </div>
  )
}
