/* Tloris dvorane za gledalce (DESIGN.md 5n): mize po številkah, na vsaki igralca in izid v
   živo. Razporeditev ni prava lega miz, te aplikacija ne pozna. Namenoma ni skupna s tlorisom
   organizatorja (strani/Mize): tam so mize črne in vodijo turnir, tu so modre in se gledajo. */
import { Fragment } from 'react'

import type { DvoranaDto, TekmaVZivoDto } from '../api/tipi'
import {
  deliPriimka,
  igraNaMizi,
  mizeTekme,
  opisMize,
  opombaMize,
  sosednjaTekma,
  stevilkeMiz,
  tekmaUstreza,
  vrstaPrazneMize,
  vrstaTekme,
  type VrstaPrazneMize,
} from '../pomozno/zdajNaMizah'
import { VelikaMiza, type IzbranaMiza } from './VelikaMiza'

interface Lastnosti {
  tekme: TekmaVZivoDto[]
  /* null = mize dvorane niso znane; pokažemo samo tiste s tekmami */
  dvorana: DvoranaDto | null
  besede: string[]
  izbrana: IzbranaMiza | null
  obIzbiri: (izbrana: IzbranaMiza | null) => void
}

export function Dvorana({ tekme, dvorana, besede, izbrana, obIzbiri }: Lastnosti) {
  const povecana = izbrana && tekme.find((t) => t.idTekme === izbrana.idTekme)
  const razredi = [
    'dvorana',
    povecana && 'dvorana--odprta',
    povecana && izbrana.zapira && 'dvorana--zapira',
  ]

  return (
    <div className={razredi.filter(Boolean).join(' ')}>
      <ul className="dvorana__mize">
        {stevilkeMiz(dvorana, tekme).map((st) => {
          const tekma = tekme.find((t) => mizeTekme(t).includes(st))
          const zadetek = besede.length === 0 || (!!tekma && tekmaUstreza(tekma, besede))
          return (
            <li key={st} className={'dvorana__mesto' + (zadetek ? '' : ' dvorana__mesto--zatemnjeno')}>
              {tekma ? (
                <MizaSTekmo
                  tekma={tekma}
                  miza={st}
                  /* Med povečavo in pomanjšanjem so mize pod povečano še dosegljive. */
                  obKliku={() => izbrana || obIzbiri({ idTekme: tekma.idTekme, miza: st, zapira: false })}
                />
              ) : (
                <PraznaMiza miza={st} vrsta={vrstaPrazneMize(dvorana, st)} />
              )}
            </li>
          )
        })}
      </ul>
      {povecana && (
        <VelikaMiza
          tekma={povecana}
          izbrana={izbrana}
          obPremiku={(za) => {
            const nova = sosednjaTekma(tekme, povecana.idTekme, za)
            obIzbiri({ idTekme: nova.idTekme, miza: mizeTekme(nova)[0], zapira: false })
          }}
          obZapiranju={() => obIzbiri({ ...izbrana, zapira: true })}
          obZaprtju={() => obIzbiri(null)}
        />
      )}
    </div>
  )
}

function MizaSTekmo({ tekma, miza, obKliku }: { tekma: TekmaVZivoDto; miza: number; obKliku: () => void }) {
  const igra = igraNaMizi(tekma, miza)
  const tocke = igra ? igra.tocke : tekma.tocke
  const razredi = [
    'dvorana__gumb',
    vrstaTekme(tekma) === 'POKLICANA' && 'dvorana__gumb--poklicana',
    !tocke && 'dvorana__gumb--brez-tock',
  ]
  return (
    <button
      type="button"
      className={razredi.filter(Boolean).join(' ')}
      data-miza={miza}
      aria-label={opisMize(tekma)}
      onClick={obKliku}
    >
      <span className="dvorana__glava">
        <span className="dvorana__stevilka">{miza}</span>
        <span className="dvorana__opomba">{opombaMize(tekma)}</span>
      </span>
      <span className="dvorana__miza">
        <PriimekNaMizi priimek={igra ? igra.ime1 : tekma.priimek1} />
        <PriimekNaMizi priimek={igra ? igra.ime2 : tekma.priimek2} />
        {tocke && (
          <>
            <span className="dvorana__tocke">{tocke.tocke1}</span>
            <span className="dvorana__tocke">{tocke.tocke2}</span>
          </>
        )}
      </span>
    </button>
  )
}

/* Dvojica se na mizi prelomi samo za poševnico. */
function PriimekNaMizi({ priimek }: { priimek: string | null }) {
  return (
    <span className="dvorana__igralec">
      {deliPriimka(priimek).map((del, i) => (
        <Fragment key={i}>
          {i > 0 && <>/<wbr /></>}
          {del}
        </Fragment>
      ))}
    </span>
  )
}

const NAPISI_PRAZNE: Record<VrstaPrazneMize, string> = {
  izklopljena: 'ni v uporabi',
  drugje: 'drug turnir',
  prosta: 'prosta',
}

function PraznaMiza({ miza, vrsta }: { miza: number; vrsta: VrstaPrazneMize }) {
  return (
    <div className={'dvorana__prazno' + (vrsta === 'prosta' ? '' : ` dvorana__prazno--${vrsta}`)}>
      <span className="dvorana__glava">
        <span className="dvorana__stevilka">{miza}</span>
        <span className="dvorana__opomba">{NAPISI_PRAZNE[vrsta]}</span>
      </span>
      <span className="dvorana__obris" />
    </div>
  )
}
