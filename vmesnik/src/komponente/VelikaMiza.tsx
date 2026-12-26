/* Povečana miza (DESIGN.md 5n): ena tekma kot semafor čez cel okvir dvorane. Ni modalno okno:
   stran okoli nje ostane dosegljiva, tipkanje v iskanje jo zapre. Izid se samo zamenja, brez
   utripanja in poskakovanja (odločitev lastnika). */
import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

import type { TekmaVZivoDto } from '../api/tipi'
import { dobljeni } from '../pomozno/naprava'
import { POIZVEDBA_TELEFON } from '../pomozno/telefon'
import {
  casKlica,
  dobljeno,
  imeNaVelikiMizi,
  napisMize,
  opisMize,
  vrstaTekme,
  type VrstaTekme,
} from '../pomozno/zdajNaMizah'

/* Povečana miza: tekma in miza, s katere je bila odprta (srečanje ima dve). `zapira` med
   pomanjšanjem, ko je dvorana pod njo že spet vidna. */
export interface IzbranaMiza {
  idTekme: number
  miza: number
  zapira: boolean
}

function jeMirno(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function pomakniNaVrh(element: HTMLElement | null) {
  element?.scrollIntoView({ block: 'start', behavior: jeMirno() ? 'auto' : 'smooth' })
}

const CEL_OKVIR = 'inset(0px 0px 0px 0px round 0px)'

/* Lega tapnjene mize v okvirju dvorane; na telefonu je miza cel gumb. */
function izrezMize(velika: HTMLElement, miza: number): string | null {
  const gumb = velika.parentElement!.querySelector(`[data-miza="${miza}"]`)
  const izhodisce = window.matchMedia(POIZVEDBA_TELEFON).matches ? gumb : gumb?.querySelector('.dvorana__miza')
  if (!izhodisce) return null
  const o = velika.getBoundingClientRect()
  const m = izhodisce.getBoundingClientRect()
  return `inset(${m.top - o.top}px ${o.right - m.right}px ${o.bottom - m.bottom}px ${m.left - o.left}px round 4px)`
}

/* Kje se začne vidni del strani pod lepljivo glavo (glej scroll-padding-top in
   scroll-margin-top v slog.css). */
function vidniVrh(element: HTMLElement): number {
  return (
    (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0)
    + (parseFloat(getComputedStyle(element).scrollMarginTop) || 0)
  )
}

interface Lastnosti {
  tekma: TekmaVZivoDto
  izbrana: IzbranaMiza
  obPremiku: (za: 1 | -1) => void
  /* začetek pomanjšanja in njegov konec (ob zmanjšanem gibanju takoj konec) */
  obZapiranju: () => void
  obZaprtju: () => void
}

export function VelikaMiza({ tekma, izbrana, obPremiku, obZapiranju, obZaprtju }: Lastnosti) {
  const koren = useRef<HTMLDivElement>(null)
  const nazaj = useRef<HTMLButtonElement>(null)
  const gibanje = useRef<Animation | null>(null)

  /* Samo ob odprtju; premik na sosednjo mizo zamenja le vsebino. Meri se po izrisu, ko je
     okvir že povišan (.dvorana--odprta). */
  const odprtaZMize = useRef(izbrana.miza)
  useLayoutEffect(() => {
    const velika = koren.current!
    const izrez = jeMirno() ? null : izrezMize(velika, odprtaZMize.current)
    if (izrez) {
      gibanje.current = velika.animate([{ clipPath: izrez }, { clipPath: CEL_OKVIR }], {
        duration: 380,
        easing: 'cubic-bezier(.2,.8,.2,1)',
      })
    }
    nazaj.current!.focus({ preventScroll: true })
    /* Kdor je tapnil spodnjo mizo, bi sicer ostal pod gumbi povečane mize. */
    const okvir = velika.parentElement!
    if (okvir.getBoundingClientRect().top < vidniVrh(okvir)) pomakniNaVrh(okvir)
    return () => gibanje.current?.cancel()
  }, [])

  const zapri = () => {
    if (izbrana.zapira) return
    const izrez = jeMirno() ? null : izrezMize(koren.current!, izbrana.miza)
    if (!izrez) {
      obZaprtju()
      return
    }
    obZapiranju()
    gibanje.current = koren.current!.animate([{ clipPath: CEL_OKVIR }, { clipPath: izrez }], {
      duration: 240,
      easing: 'ease-in',
      fill: 'forwards',
    })
    gibanje.current.onfinish = obZaprtju
  }

  const premakni = (za: 1 | -1) => {
    if (!izbrana.zapira) obPremiku(za)
  }

  /* S pomožno tipko je puščica bližnjica brskalnika (Alt + ← je »nazaj«). */
  const obTipki = (d: KeyboardEvent) => {
    if (d.altKey || d.ctrlKey || d.metaKey || d.shiftKey) return
    if (d.key === 'Escape') zapri()
    else if (d.key === 'ArrowLeft') premakni(-1)
    else if (d.key === 'ArrowRight') premakni(1)
  }

  const vrsta = vrstaTekme(tekma)
  const razredi = [
    'velika-miza',
    vrsta === 'POKLICANA' && 'velika-miza--poklicana',
    (vrsta === 'POKLICANA' || vrsta === 'BREZ_IZIDA') && 'velika-miza--brez-izida',
  ]

  return (
    <div
      ref={koren}
      role="group"
      className={razredi.filter(Boolean).join(' ')}
      aria-label={opisMize(tekma)}
      onKeyDown={obTipki}
    >
      <div className="velika-miza__glava">
        <div className="velika-miza__naslov">
          <span className="velika-miza__stevilka">{napisMize(tekma)}</span>
          <Link className="velika-miza__del" to={`/dogodki/${tekma.idDogodka}`}>
            {tekma.kategorija}, {tekma.del}
          </Link>
        </div>
        <div className="velika-miza__gumbi">
          <button
            type="button"
            className="velika-miza__gumb"
            aria-label="Prejšnja miza"
            onClick={() => premakni(-1)}
          >
            <Ikona pot="M12.5 4 6.5 10l6 6" />
          </button>
          <button
            type="button"
            className="velika-miza__gumb"
            aria-label="Naslednja miza"
            onClick={() => premakni(1)}
          >
            <Ikona pot="m7.5 4 6 6-6 6" />
          </button>
          <button
            ref={nazaj}
            type="button"
            className="velika-miza__gumb velika-miza__gumb--zapri"
            aria-label="Nazaj na vse mize"
            onClick={zapri}
          >
            <Ikona pot="M4 4l12 12M16 4 4 16" />
            <span className="velika-miza__gumb-napis">Vse mize</span>
          </button>
        </div>
      </div>
      <div className="velika-miza__telo">
        <Stran tekma={tekma} vrsta={vrsta} stran={1} />
        <Listek tekma={tekma} vrsta={vrsta} />
        <Stran tekma={tekma} vrsta={vrsta} stran={2} />
      </div>
    </div>
  )
}

function Ikona({ pot }: { pot: string }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      aria-hidden="true"
    >
      <path d={pot} />
    </svg>
  )
}

/* Polovica mize: igralec in velika številka (točke, nizi ali dobljene tekme). */
function Stran({ tekma, vrsta, stran }: { tekma: TekmaVZivoDto; vrsta: VrstaTekme; stran: 1 | 2 }) {
  const { ime, priimek, dolg } = imeNaVelikiMizi(tekma, stran)
  return (
    <div className="velika-miza__stran">
      <div className="velika-miza__igralec">
        {ime && <span className="velika-miza__ime">{ime}</span>}
        <span className={'velika-miza__priimek' + (dolg ? ' velika-miza__priimek--dolg' : '')}>{priimek}</span>
      </div>
      {vrsta !== 'POKLICANA' && vrsta !== 'BREZ_IZIDA' && (
        <div className="velika-miza__izid">
          <span>
            {vrsta === 'TOCKE' ? 'točke' : vrsta === 'EKIPNO' ? 'dobljene tekme' : 'dobljeni nizi'}
          </span>
          <span className="velika-miza__stevilo">
            {tekma.tocke && vrsta === 'TOCKE'
              ? tekma.tocke[stran === 1 ? 'tocke1' : 'tocke2']
              : dobljeno(tekma)[stran - 1]}
          </span>
          {tekma.servis === stran ? (
            <span className="velika-miza__servis velika-miza__servis--ja">servira</span>
          ) : (
            <span className="velika-miza__servis" />
          )}
        </div>
      )}
    </div>
  )
}

/* Listek na mreži: kar velika številka ne pove. */
function Listek({ tekma, vrsta }: { tekma: TekmaVZivoDto; vrsta: VrstaTekme }) {
  if (vrsta === 'EKIPNO') {
    const igre = tekma.igre ?? []
    if (igre.length === 0) {
      return (
        <div className="velika-miza__listek">
          <span className="velika-miza__opomba">Zdaj se ne igra nobena tekma srečanja.</span>
        </div>
      )
    }
    return (
      <div className="velika-miza__listek velika-miza__listek--igre">
        <ul className="velika-miza__igre">
          {igre.map((i) => {
            const d = dobljeni(i.nizi)
            return (
              <li key={`${i.miza}-${i.oznaka}`}>
                <span className="velika-miza__oznaka">Miza {i.miza}</span>
                <strong>{i.ime1} – {i.ime2}</strong>
                <span>
                  nizi {d[1]} : {d[2]}
                  {i.tocke && `, točke ${i.tocke.tocke1} : ${i.tocke.tocke2}`}
                </span>
              </li>
            )
          })}
        </ul>
      </div>
    )
  }

  if (vrsta === 'POKLICANA' || vrsta === 'BREZ_IZIDA') {
    const klic = casKlica(tekma)
    return (
      <div className="velika-miza__listek">
        {klic && <Povzetek oznaka={klic.oznaka}>{klic.vrednost}</Povzetek>}
        <span className="velika-miza__opomba">
          {vrsta === 'POKLICANA' ? 'Izida v živo še ni.' : 'Ni izida v živo.'}
        </span>
      </div>
    )
  }

  const [a, b] = dobljeno(tekma)
  return (
    <div className="velika-miza__listek">
      {vrsta === 'TOCKE' && <Povzetek oznaka="Nizi">{a} : {b}</Povzetek>}
      {tekma.nizi.length > 0 ? (
        <ol className="velika-miza__potek">
          {tekma.nizi.map((n, i) => (
            <li key={i}>
              <span className="velika-miza__oznaka">{i + 1}. niz</span>
              <span className="velika-miza__niz">
                {n.tocke1 > n.tocke2 ? <b>{n.tocke1}</b> : <span>{n.tocke1}</span>}
                <span>:</span>
                {n.tocke2 > n.tocke1 ? <b>{n.tocke2}</b> : <span>{n.tocke2}</span>}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <span className="velika-miza__opomba">Igra se prvi niz.</span>
      )}
    </div>
  )
}

function Povzetek({ oznaka, children }: { oznaka: string; children: ReactNode }) {
  return (
    <div className="velika-miza__povzetek">
      <span className="velika-miza__oznaka">{oznaka}</span>
      <span className="velika-miza__nizi">{children}</span>
    </div>
  )
}
