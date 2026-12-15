/* Sklop »Zadnji izidi« na domači strani: kola lig in zmagovalci turnirjev, ki so se
   nazadnje odigrali.

   Zakaj: gledalec brez prijave (uporabnik št. 1) pride v ponedeljek pogledat, kaj
   se je igralo konec tedna. Domača stran mu je doslej povedala, kdo je na vrhu
   lestvice in kaj sledi, izida pa nobenega — po vsakega je moral v svojo ligo.

   Izbor in vrstni red sta strežnikova (ZadnjiIzidiStoritev): po dnevu igranja,
   liga samo z zadnjim kolom. Kadar se dalj časa ni igralo, je seznam prazen in
   sklopa ni — stari izidi bi povedali le, da stran ne živi. */
import { Link } from 'react-router-dom'

import type { ZadnjiIzidiDto } from '../api/tipi'
import { oblikujObdobjeKratko } from '../pomozno/oblikovanje'
import { NapakaPoizvedbe } from './NapakaPoizvedbe'

/* Kolo ima največ pet do sedem srečanj, turnir pa tudi deset kategorij; ostalo
   pove stran tekmovanja. */
const VRSTIC = 5

export function ZadnjiIzidi({
  poizvedba,
  uvod,
  vrstaTekmovanja,
}: {
  poizvedba: {
    data: ZadnjiIzidiDto[] | undefined
    error: unknown
    isFetching: boolean
    isPending: boolean
    refetch: () => unknown
  }
  /* Vrsta naslova sklopa ob uvodni animaciji in vrsta i-tega tekmovanja pod njim. */
  uvod: number
  vrstaTekmovanja: (i: number) => number
}) {
  const izidi = poizvedba.data ?? []
  if (!poizvedba.isPending && !poizvedba.error && izidi.length === 0) return null

  return (
    <div className="domov__sklop">
      <div className="naslovna-vrstica" data-uvod={uvod}>
        <h2>Zadnji izidi</h2>
      </div>
      <NapakaPoizvedbe poizvedba={poizvedba} kaj="izidov" />
      {poizvedba.isPending && (
        <div className="domov__skelet" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span className="domov__skelet-vrstica" data-uvod={uvod + 1 + i} key={i} />
          ))}
        </div>
      )}
      {izidi.length > 0 && (
        <div className="domov__izidi">
          {izidi.map((t, i) => (
            <Tekmovanje
              tekmovanje={t}
              uvod={vrstaTekmovanja(i)}
              key={`${t.vrsta}-${t.idTekmovanja}`}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function Tekmovanje({ tekmovanje: t, uvod }: { tekmovanje: ZadnjiIzidiDto; uvod: number }) {
  const jeLiga = t.vrsta === 'LIGA'
  const pot = jeLiga ? `/lige/${t.idTekmovanja}` : `/turnirji/${t.idTekmovanja}`
  const meta = [
    t.kolo !== null ? `${t.kolo}. kolo` : t.koncnica ? 'končnica' : null,
    oblikujObdobjeKratko(t.datumOd, t.datumDo),
  ]
    .filter(Boolean)
    .join(' · ')
  const vseh = jeLiga ? t.srecanja.length : t.zmagovalci.length

  return (
    <div className="domov__izid" data-uvod={uvod}>
      <div className="domov__liga-glava domov__izid-glava">
        <Link to={pot} className="domov__liga-ime">
          {t.ime}
        </Link>
        <span className="domov__liga-kolo">{meta}</span>
      </div>

      <ul className="domov__izid-vrstice">
        {t.srecanja.slice(0, VRSTIC).map((s) => (
          <li key={s.idSrecanja}>
            <Link to={`/srecanja/${s.idSrecanja}`} className="domov__izid-vrstica">
              <span>
                <Ekipa ime={s.domaci} zmaga={s.dobljeneDomaci > s.dobljeneGost} />
                {' – '}
                <Ekipa ime={s.gost} zmaga={s.dobljeneGost > s.dobljeneDomaci} />
              </span>
              <span className="domov__izid-stevilke">
                {s.dobljeneDomaci} : {s.dobljeneGost}
                {s.brezBoja && <abbr title="brez boja"> b. b.</abbr>}
              </span>
            </Link>
          </li>
        ))}
        {t.zmagovalci.slice(0, VRSTIC).map((z) => (
          <li key={z.idDogodka}>
            <Link
              to={`/dogodki/${z.idDogodka}`}
              className="domov__izid-vrstica domov__izid-vrstica--turnir"
            >
              <span className="domov__izid-kategorija">{z.kategorija}</span>
              <span>
                <span className="domov__izid-mesto">1.</span> <b>{z.zmagovalec}</b>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {vseh > VRSTIC && (
        <Link to={pot} className="domov__izid-vec">
          {jeLiga ? 'Vsa srečanja' : 'Vse kategorije'} ({vseh}) →
        </Link>
      )}
    </div>
  )
}

/* Zmagovalka je krepka: izid se prebere z imen, še preden oko pride do številk. */
function Ekipa({ ime, zmaga }: { ime: string; zmaga: boolean }) {
  return zmaga ? <b>{ime}</b> : <>{ime}</>
}
