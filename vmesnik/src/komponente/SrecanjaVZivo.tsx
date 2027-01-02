/* Blok »Zdaj se igra« na strani lige (V91): srečanja, ki jih ekipi ali sodniki vpisujejo na
   tablicah. Ko se na tablicah nič ne igra, bloka ni. */
import { Link } from 'react-router-dom'

import type { SrecanjeVZivoDto } from '../api/tipi'
import { mizeSrecanja, potekSrecanja } from '../pomozno/srecanjeVZivo'

export function SrecanjaVZivo({ srecanja }: { srecanja: SrecanjeVZivoDto[] }) {
  if (srecanja.length === 0) return null
  return (
    <section className="zdaj-liga" aria-label="Zdaj se igra">
      <div className="naslovna-vrstica">
        <h2>Zdaj se igra</h2>
        <span className="sekcija__meta">{kola(srecanja)}</span>
      </div>
      <ul className="zdaj-liga__seznam">
        {srecanja.map((s) => {
          const mizi = mizeSrecanja(s)
          return (
            <li key={s.idSrecanja}>
              <Link to={`/srecanja/${s.idSrecanja}`} className="zdaj-liga__srecanje">
                <span className="zdaj-liga__mizi">{mizi && <><span>Mizi</span> {mizi}</>}</span>
                <span className="zdaj-liga__domaci">{s.ekipa1}</span>
                <b className="zdaj-liga__izid">{s.dobljene1} : {s.dobljene2}</b>
                <span className="zdaj-liga__gost">{s.ekipa2}</span>
                <span className="zdaj-liga__potek">
                  {potekSrecanja(s).map((v) => <span key={v}>{v}</span>)}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/* »3. kolo«, pri prestavljenih srečanjih »2. in 3. kolo«. */
function kola(srecanja: SrecanjeVZivoDto[]): string {
  const vsa = [...new Set(srecanja.map((s) => s.kolo))].sort((a, b) => a - b).map((k) => `${k}.`)
  return `${vsa.length > 1 ? `${vsa.slice(0, -1).join(', ')} in ${vsa.at(-1)}` : vsa[0]} kolo`
}
