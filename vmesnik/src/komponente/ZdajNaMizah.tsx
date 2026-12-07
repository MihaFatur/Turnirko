/* Blok »Zdaj na mizah« na vrhu strani turnirja (digitalno vodenje, V81; lastnik
   29. 11. 2026): tekme, ki se zdaj igrajo, z mizo in izidom v živo, ki ga sodnik vpisuje
   na napravi mize. Tekma brez naprave (listek) se pokaže kot »poklicana«. Gost ga vidi
   brez prijave; ko se nič ne igra, bloka ni. */
import { Link } from 'react-router-dom'

import { dobljeni } from '../pomozno/naprava'
import { useVZivo } from '../pomozno/vZivo'

export function ZdajNaMizah({ idTurnirja, vTeku }: { idTurnirja: number; vTeku: boolean }) {
  const tekme = useVZivo(idTurnirja, vTeku)
  if (tekme.length === 0) return null
  return (
    <section className="zdaj-na-mizah" aria-live="polite">
      <div className="naslovna-vrstica naslovna-vrstica--tesno">
        <h2>Zdaj na mizah</h2>
        <span className="sekcija__meta">{tekme.length} v igri · osvežuje se samo</span>
      </div>
      <ul className="zdaj-na-mizah__seznam">
        {tekme.map((t) => {
          const d = dobljeni(t.nizi)
          return (
            <li key={t.idTekme} className="zdaj-na-mizah__vrstica">
              <span className="zdaj-na-mizah__miza">{t.miza ?? '–'}</span>
              <span className="zdaj-na-mizah__tekma">
                <span className="zdaj-na-mizah__imena">
                  <span className={t.servis === 1 ? 'zdaj-na-mizah__servis' : undefined}>{t.ime1}</span>
                  {' – '}
                  <span className={t.servis === 2 ? 'zdaj-na-mizah__servis' : undefined}>{t.ime2}</span>
                </span>
                <Link to={`/dogodki/${t.idDogodka}`} className="zdaj-na-mizah__del">
                  {t.kategorija} · {t.del}
                </Link>
              </span>
              {t.igraSe && t.igre ? (
                <span className="zdaj-na-mizah__izid zdaj-na-mizah__izid--ekipno">
                  <span className="zdaj-na-mizah__nizi">{t.dobljene1} : {t.dobljene2}</span>
                  {t.igre.map((i) => {
                    const di = dobljeni(i.nizi)
                    return (
                      <span key={`${i.miza}-${i.oznaka}`} className="zdaj-na-mizah__potek">
                        Miza {i.miza} · {i.ime1} – {i.ime2} {di[1]} : {di[2]}
                        {i.tocke ? ` · ${i.tocke.tocke1} : ${i.tocke.tocke2}` : ''}
                      </span>
                    )
                  })}
                </span>
              ) : t.igraSe ? (
                <span className="zdaj-na-mizah__izid">
                  <span className="zdaj-na-mizah__nizi">{d[1]} : {d[2]}</span>
                  {t.tocke && (
                    <span className="zdaj-na-mizah__tocke">{t.tocke.tocke1} : {t.tocke.tocke2}</span>
                  )}
                  {t.nizi.length > 0 && (
                    <span className="zdaj-na-mizah__potek">
                      {t.nizi.map((n) => `${n.tocke1}:${n.tocke2}`).join(' · ')}
                    </span>
                  )}
                </span>
              ) : (
                <span className="zdaj-na-mizah__poklicana">poklicana</span>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
