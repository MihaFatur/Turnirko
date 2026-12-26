/* Zavihek »Zdaj na mizah« pod dogodki turnirja (predaja design_handoff_zdaj_na_mizah,
   26. 12. 2026, DESIGN.md 5n): tloris dvorane z izidi v živo, ki jih sodniki vpisujejo na
   napravah miz (V81), in iskanje igralca. Vidi ga vsak brez prijave; ko se nič ne igra, ga
   ni. Ob vsakem obisku je zaprt: gledalec pride najprej po dogodke. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { besedeIskanja } from '../pomozno/iskanje'
import { useDvorana, useVZivo } from '../pomozno/vZivo'
import { odgovorIskanja, povzetekMiz } from '../pomozno/zdajNaMizah'
import { Dvorana } from './Dvorana'
import { pomakniNaVrh, type IzbranaMiza } from './VelikaMiza'

const ID_VSEBINE = 'zdaj-na-mizah-vsebina'

/* Kako dolgo po odprtju dvorana, ki se šele naloži, še sme znova pomakniti stran. */
const MEJA_POMIKA_MS = 1500

export function ZdajNaMizah({ idTurnirja, vTeku }: { idTurnirja: number; vTeku: boolean }) {
  const tekme = useVZivo(idTurnirja, vTeku)
  const [odprt, nastaviOdprt] = useState(false)
  const [iskanje, nastaviIskanje] = useState('')
  const [izbrana, nastaviIzbrana] = useState<IzbranaMiza | null>(null)
  const [koncana, nastaviKoncana] = useState(false)
  const dvorana = useDvorana(idTurnirja, odprt && tekme.length > 0)
  const besede = useMemo(() => besedeIskanja(iskanje), [iskanje])
  const blok = useRef<HTMLElement>(null)
  const polje = useRef<HTMLInputElement>(null)

  const odprtOb = useRef(-Infinity)
  useLayoutEffect(() => {
    if (!odprt) return
    odprtOb.current = performance.now()
    pomakniNaVrh(blok.current)
  }, [odprt])
  /* Dokler dvorana ni naložena, so na njej samo mize s tekmami in stran je lahko prekratka,
     da bi naslov prišel do vrha. */
  const dvoranaZnana = dvorana !== null
  useLayoutEffect(() => {
    if (dvoranaZnana && performance.now() - odprtOb.current < MEJA_POMIKA_MS) pomakniNaVrh(blok.current)
  }, [dvoranaZnana])

  const izbranaSeIgra = izbrana !== null && tekme.some((t) => t.idTekme === izbrana.idTekme)
  useEffect(() => {
    if (!izbrana || izbranaSeIgra) return
    nastaviIzbrana(null)
    nastaviKoncana(true)
  }, [izbrana, izbranaSeIgra])

  /* Ko povečana miza izgine, je fokus padel na stran: vrne se na tapnjeno mizo, po koncu
     tekme (te mize ni več) pa v iskanje. Kdor je medtem drugje, ostane tam. */
  const prejsnja = useRef<IzbranaMiza | null>(null)
  useLayoutEffect(() => {
    const prej = prejsnja.current
    prejsnja.current = izbrana
    if (!prej || izbrana || document.activeElement !== document.body) return
    const gumb = blok.current?.querySelector<HTMLElement>(`[data-miza="${prej.miza}"]`)
    ;(koncana ? polje.current : gumb)?.focus({ preventScroll: true })
  }, [izbrana, koncana])

  if (tekme.length === 0) return null

  const preklopi = () => {
    nastaviOdprt(!odprt)
    nastaviIskanje('')
    nastaviIzbrana(null)
    nastaviKoncana(false)
  }

  return (
    <section
      ref={blok}
      className={'zdaj-na-mizah' + (odprt ? ' zdaj-na-mizah--odprt' : '')}
      aria-label="Zdaj na mizah"
    >
      <h2 className="zdaj-na-mizah__naslov">
        <button
          type="button"
          className="zdaj-na-mizah__preklop"
          aria-expanded={odprt}
          aria-controls={ID_VSEBINE}
          onClick={preklopi}
        >
          <span className="zdaj-na-mizah__napis">
            <span className="zdaj-na-mizah__ime">Zdaj na mizah</span>
            <span className="zdaj-na-mizah__povzetek">{povzetekMiz(tekme)}</span>
          </span>
          <svg
            className="zdaj-na-mizah__puscica"
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            aria-hidden="true"
          >
            <path d="m6 10 8 8 8-8" />
          </svg>
        </button>
      </h2>

      {odprt && (
        <div id={ID_VSEBINE}>
          <div className="zdaj-na-mizah__iskanje">
            <label className="zdaj-na-mizah__polje">
              <svg
                width="22"
                height="22"
                viewBox="0 0 22 22"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <circle cx="9.5" cy="9.5" r="6" />
                <path d="m14 14 5 5" />
              </svg>
              <input
                ref={polje}
                type="search"
                aria-label="Poišči igralca"
                placeholder="Kje igra …?"
                value={iskanje}
                onChange={(d) => {
                  nastaviIskanje(d.target.value)
                  nastaviIzbrana(null)
                  nastaviKoncana(false)
                }}
              />
            </label>
            {/* Edini živi del bloka: izidov bralnik zaslona ne bere sam, sicer bi vsako točko. */}
            <p className="zdaj-na-mizah__zadetek" role="status">
              {koncana ? 'Tekma je končana.' : odgovorIskanja(tekme, besede)}
            </p>
          </div>
          <Dvorana
            tekme={tekme}
            dvorana={dvorana}
            besede={besede}
            izbrana={izbrana}
            obIzbiri={(nova) => {
              nastaviIzbrana(nova)
              nastaviKoncana(false)
            }}
          />
        </div>
      )}
    </section>
  )
}
