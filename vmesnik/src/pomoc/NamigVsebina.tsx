/* Gumb »?« z oblačkom — telo komponente Namig (Namig.tsx), ki ga prenese samo
   organizator: sem spadajo besedila in sheme vseh navodil.

   Oblaček gre prek portala v body, da ga ne poreže `overflow` ali
   `content-visibility` prednika; zato ustavi širjenje klikov po drevesu Reacta
   — sicer bi klik v oblaček sprožil še vrstico ali okno, v katerem gumb stoji.
   Na telefonu je oblaček spodnji list.

   Glava z »Zapri« in noga s »Preberi več« stojita, drsi samo telo med njima:
   gumb, prilepljen na dno drseče vsebine, je prekril narisani prikaz. */
import { useEffect, useId, useLayoutEffect, useRef, useState, type SyntheticEvent } from 'react'
import { createPortal } from 'react-dom'

import { useTelefon } from '../pomozno/telefon'
import { Besedilo, SkokPomociKontekst } from './Besedilo'
import { IkonaPomoci, type LastnostiNamiga } from './Namig'
import { ROB, SIRINA, legaNamiga, type Lega } from './legaNamiga'
import { usePomocNeobvezno } from './PomocKontekst'
import { Shema } from './sheme'
import { najdiClanek, vsebinaNamiga } from './vsebina'

function ustavi(dogodek: SyntheticEvent) {
  dogodek.stopPropagation()
}

export function NamigVsebina({ clanek, razdelek, className }: LastnostiNamiga) {
  const pomoc = usePomocNeobvezno()
  const kljuc = useId()
  const jeTelefon = useTelefon()
  const gumb = useRef<HTMLButtonElement>(null)
  const oblacek = useRef<HTMLDivElement>(null)
  const telo = useRef<HTMLDivElement>(null)
  /* Znana šele po izrisu (višina oblačka); do takrat je nevidno. */
  const [lega, nastaviLego] = useState<Lega | null>(null)
  const [drsi, nastaviDrsi] = useState(false)

  const odprt = pomoc?.odprtNamig === kljuc
  const zapri = () => pomoc?.nastaviOdprtNamig(null)

  /* Lego izbere legaNamiga; spodnji list na telefonu je ne potrebuje, oba pa
     povesta, ali vsebina drsi (takrat nogo loči črta). */
  useLayoutEffect(() => {
    if (!odprt) return
    function postavi() {
      const g = gumb.current?.getBoundingClientRect()
      const o = oblacek.current
      const t = telo.current
      if (!g || !o || !t) return
      if (jeTelefon) {
        nastaviDrsi(t.scrollHeight > t.clientHeight + 1)
        return
      }
      /* Naravna višina, tudi ko jo prejšnja lega že omejuje. */
      const visina = o.offsetHeight - t.clientHeight + t.scrollHeight
      /* Brez drsnika strani: fiksna lega se meri od njegovega roba. */
      const { clientWidth, clientHeight } = document.documentElement
      const nova = legaNamiga(g, { sirina: o.offsetWidth, visina }, { sirina: clientWidth, visina: clientHeight })
      nastaviLego(nova)
      nastaviDrsi(nova.najvisje !== undefined)
    }
    postavi()
    window.addEventListener('resize', postavi)
    window.addEventListener('scroll', postavi, true)
    return () => {
      window.removeEventListener('resize', postavi)
      window.removeEventListener('scroll', postavi, true)
      /* Naslednje odprtje meri na novo, brez omejitve iz prejšnjega. */
      nastaviLego(null)
      nastaviDrsi(false)
    }
  }, [odprt, jeTelefon])

  /* Klik zunaj zapre oblaček. */
  useEffect(() => {
    if (!odprt) return
    function obKliku(dogodek: PointerEvent) {
      const cilj = dogodek.target as Node
      if (oblacek.current?.contains(cilj) || gumb.current?.contains(cilj)) return
      pomoc?.nastaviOdprtNamig(null)
    }
    document.addEventListener('pointerdown', obKliku)
    return () => document.removeEventListener('pointerdown', obKliku)
  }, [odprt, pomoc])

  /* Fokus ob odprtju v telo, ki drsi: puščici in PageDown tako premikata navodilo,
     ne okna pod njim. Šele ko je oblaček viden, ker skrit element fokusa ne
     sprejme. Ob zaprtju oblačka ni več v drevesu in fokus v njem pade na stran;
     takrat gre nazaj na gumb. */
  const viden = odprt && (jeTelefon || lega !== null)
  useEffect(() => {
    if (!viden) return
    telo.current?.focus({ preventScroll: true })
    const g = gumb.current
    return () => {
      if (document.activeElement === document.body && g?.isConnected) g.focus({ preventScroll: true })
    }
  }, [viden])

  if (!pomoc || !pomoc.vidna || !pomoc.namigiVklopljeni) return null
  const podatki = najdiClanek(clanek)
  const vsebina = vsebinaNamiga(clanek, razdelek)
  if (!podatki || !vsebina || (podatki.samoAdmin && !pomoc.jeAdmin)) return null

  const idNaslova = `${kljuc}-naslov`

  return (
    <>
      <button
        ref={gumb}
        type="button"
        className={'namig-gumb' + (odprt ? ' namig-gumb--odprt' : '') + (className ? ' ' + className : '')}
        aria-label={`Pomoč: ${vsebina.naslov}`}
        aria-haspopup="dialog"
        aria-expanded={odprt}
        onClick={(dogodek) => {
          /* Gumb lahko stoji v oznaki polja ali vrstici s klikom. */
          dogodek.preventDefault()
          dogodek.stopPropagation()
          pomoc.nastaviOdprtNamig(odprt ? null : kljuc)
        }}
      >
        <IkonaPomoci />
      </button>
      {odprt &&
        createPortal(
          <>
            {jeTelefon && (
              <div
                className="namig-zastor"
                aria-hidden="true"
                onClick={(dogodek) => {
                  dogodek.stopPropagation()
                  zapri()
                }}
              />
            )}
            <div
              ref={oblacek}
              className={
                'namig-oblacek' +
                (jeTelefon ? ' namig-oblacek--telefon' : '') +
                (drsi ? ' namig-oblacek--drsi' : '')
              }
              style={
                jeTelefon
                  ? undefined
                  : {
                      left: lega?.levo ?? ROB,
                      top: lega?.zgoraj ?? 0,
                      maxHeight: lega?.najvisje,
                      width: Math.min(SIRINA, window.innerWidth - 2 * ROB),
                      visibility: lega ? 'visible' : 'hidden',
                    }
              }
              role="dialog"
              aria-labelledby={idNaslova}
              onClick={ustavi}
              onPointerDown={ustavi}
              onMouseDown={ustavi}
              onKeyDown={ustavi}
            >
              <div className="namig-oblacek__glava">
                <span className="namig-oblacek__nad">Pomoč</span>
                <button type="button" className="namig-oblacek__zapri" onClick={zapri}>
                  Zapri ×
                </button>
              </div>
              <div ref={telo} className="namig-oblacek__telo" tabIndex={-1}>
                <h2 id={idNaslova} className="namig-oblacek__naslov">
                  {vsebina.naslov}
                </h2>
                <p className="namig-oblacek__besedilo">
                  <SkokPomociKontekst.Provider value={(mesto) => pomoc.odpriVPredalu(mesto)}>
                    <Besedilo besedilo={vsebina.besedilo} />
                  </SkokPomociKontekst.Provider>
                </p>
                {vsebina.shema && (
                  <div className="namig-oblacek__shema">
                    <Shema kljuc={vsebina.shema} />
                  </div>
                )}
              </div>
              <div className="namig-oblacek__noga">
                <button
                  type="button"
                  className="namig-oblacek__vec"
                  onClick={() => pomoc.odpriVPredalu({ clanek, razdelek })}
                >
                  Preberi več <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          </>,
          document.body,
        )}
    </>
  )
}
