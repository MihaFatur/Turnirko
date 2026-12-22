/* Vrv strani »1 na 1«: vse medsebojne tekme kot vlečenje vrvi (predaja
   design_handoff_ena_na_ena, december 2026). Vsaka zmaga premakne ploščico za
   korak k zmagovalcu; barva pomeni IGRALCA in ne zmage ali poraza.

   Vse vodoravne lege so odmiki od osi (sredine vsebnika), zato širine ni
   treba meriti: os je `left: 50%`, na njej pa stoji tudi dvopičje izida. */
import { useRef, useState, type CSSProperties } from 'react'

import type { DvobojDto, DvobojTekma } from '../api/tipi'
import { OZNAKE_IZID, izidNizov } from '../api/tipi'
import { oblikujDanSPolnimMesecem } from '../pomozno/koledar'
import { TEKEM_NA_VRVI, delObVrvi, izracunajVrv, vseTekme } from '../pomozno/vrvDvoboja'

/* Mere iz predaje. `vrhPloskve` je, koliko nad sredino najnovejše ploščice se
   začne barvna ploskev, `rep` pa dolžina vrvi pod najstarejšo. */
const RACUNALNIK = {
  najvecjiKorak: 96, doseg: 192, vrstica: 100, zgoraj: 64,
  debelina: 10, vrhPloskve: 0, rep: 86, spodaj: 96,
}
const TELEFON = {
  najvecjiKorak: 40, doseg: 120, vrstica: 96, zgoraj: 56,
  debelina: 8, vrhPloskve: 28, rep: 90, spodaj: 100,
}

/* Višina vrvi z danim številom tekem; z njo stran drži prostor tudi med
   nalaganjem, da ne poskoči. */
export function visinaVrvi(tekem: number, siroko: boolean): number {
  const m = siroko ? RACUNALNIK : TELEFON
  return m.zgoraj + m.vrstica * (tekem - 1) + m.spodaj
}

export function VrvDvoboja({ dvoboj, siroko }: { dvoboj: DvobojDto; siroko: boolean }) {
  const [vse, nastaviVse] = useState(false)
  const seznam = useRef<HTMLOListElement>(null)

  const m = siroko ? RACUNALNIK : TELEFON
  const vidne = vse ? dvoboj.tekme : dvoboj.tekme.slice(0, TEKEM_NA_VRVI)
  const { razlike, prej, korak } = izracunajVrv(dvoboj.tekme, vidne.length, m)

  const x = (razlika: number) => -korak * razlika
  const y = (i: number) => m.zgoraj + m.vrstica * i
  const visina = visinaVrvi(vidne.length, siroko)
  const zadnja = vidne.length - 1
  const konec = { x: x(prej.prvi - prej.drugi), y: y(zadnja) + m.rep }

  const vrv = [...razlike.map((r, i) => `${x(r)},${y(i)}`), `${konec.x},${konec.y}`].join(' ')
  const vrh = y(0) - m.vrhPloskve
  const ploskev = `0,${vrh} ${x(razlike[0])},${vrh} ${vrv} 0,${konec.y}`
  /* Ploskev se obreže na osi z vgnezdenima svg-jema: levi in desni kos sta
     isti lik v barvi igralca, na katerega stran je vrv potegnjena. */
  const sirina = m.doseg + 8

  /* Napis ob koncu stoji na strani, s katere vrv NE prihaja. */
  const koncNaLevi = x(razlike[zadnja]) > konec.x
  const vseVidne = vidne.length === dvoboj.tekme.length

  return (
    <>
      <div className={'vrv' + (siroko ? ' vrv--siroka' : '')} style={{ height: visina }}>
        <svg className="vrv__slika" width="1" height={visina} aria-hidden="true">
          <svg x={-sirina} width={sirina} height={visina} viewBox={`${-sirina} 0 ${sirina} ${visina}`}>
            <polygon className="vrv__ploskev--prvi" points={ploskev} />
          </svg>
          <svg x={0} width={sirina} height={visina} viewBox={`0 0 ${sirina} ${visina}`}>
            <polygon className="vrv__ploskev--drugi" points={ploskev} />
          </svg>
          {siroko && <line className="vrv__os" x1="0" y1="0" x2="0" y2={visina} />}
          <polyline className="vrv__crta" points={vrv} strokeWidth={m.debelina} />
        </svg>

        <ol
          className="vrv__tekme"
          ref={seznam}
          tabIndex={-1}
          aria-label="Medsebojne tekme, najnovejša prva"
        >
          {vidne.map((t, i) => (
            <TekmaNaVrvi
              key={(t.ligaska ? 'l' : 't') + t.idTekme}
              tekma={t}
              zmagovalec={(t.zmagalPrvi ? dvoboj.prvi : dvoboj.drugi).polnoIme}
              x={x(razlike[i])}
              y={y(i)}
              levo={siroko ? t.zmagalPrvi : razlike[i] < 0}
              siroko={siroko}
            />
          ))}
        </ol>

        <div
          className={
            'vrv__konec'
            + (koncNaLevi ? ' vrv__konec--levo' : '')
            + (vseVidne ? '' : ' vrv__konec--prej')
          }
          style={{ '--x': `${konec.x}px`, top: konec.y } as CSSProperties}
        >
          {vseVidne ? 'Začetek, 0:0' : `Prej ${prej.prvi}:${prej.drugi}`}
        </div>
      </div>

      {!vseVidne && (
        <button
          type="button"
          className="enanaena__gumb vrv__vse"
          onClick={() => {
            nastaviVse(true)
            // gumb izgine: fokus gre na seznam, da tipkovnica ne pade na vrh strani
            seznam.current?.focus({ preventScroll: true })
          }}
        >
          Pokaži {vseTekme(dvoboj.tekme.length).toLowerCase()}
        </button>
      )}
    </>
  )
}

function TekmaNaVrvi({
  tekma: t,
  zmagovalec,
  x,
  y,
  levo,
  siroko,
}: {
  tekma: DvobojTekma
  zmagovalec: string
  x: number
  y: number
  /* Ali besedilo stoji levo od ploščice. */
  levo: boolean
  siroko: boolean
}) {
  const izid = izidNizov(t.niziPrvega, t.niziDrugega, t.izidTip)
  const del = siroko ? delObVrvi(t) : ''
  const drugaVrstica = [
    t.datum ? oblikujDanSPolnimMesecem(t.datum) : '',
    t.izidTip && t.izidTip !== 'IGRANO' ? OZNAKE_IZID[t.izidTip] : '',
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <li style={{ '--x': `${x}px`, '--y': `${y}px` } as CSSProperties}>
      <span className="samo-za-bralnik">Zmaga: {zmagovalec}, izid </span>
      <span
        className={
          'vrv__ploscica vrv__ploscica--' + (t.zmagalPrvi ? 'prvi' : 'drugi')
          // uvožena tekma brez zapisanih nizov: beseda namesto številk
          + (izid.includes(':') ? '' : ' vrv__ploscica--beseda')
        }
      >
        {izid}
      </span>
      <div className={'vrv__besedilo' + (levo ? ' vrv__besedilo--levo' : '')}>
        <div className="vrv__tekmovanje">
          {t.tekmovanje}
          {del && <span className="vrv__del">, {del}</span>}
        </div>
        {drugaVrstica && <div className="vrv__datum">{drugaVrstica}</div>}
      </div>
    </li>
  )
}
