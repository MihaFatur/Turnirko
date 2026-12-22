/* Splosno modalno okno; zapre se s klikom na zastor, gumb za zapiranje ali Escape.
   Izrise se prek portala v document.body, da "position: fixed" zastora vedno
   meri na okno in ne na morebitnega prednika s transform/filter/backdrop-filter
   (npr. glava aplikacije), ki bi sicer postal referencni okvir in okno stlacil. */
import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface Lastnosti {
  naslov: string
  /* Mono nadnaslov nad naslovom (npr. "Turnirko" nad "Prijava"). */
  nadnaslov?: string
  /* Mono vrstica pod naslovom, kadar je naslov ime in vrstica njegovo stanje
     (ekipa lige: "2. mesto · 30 točk"). */
  podnaslov?: string
  /* Nepovratno dejanje: crta pod naslovom je rjasta namesto crne. */
  nevarno?: boolean
  /* Sirse okno za obrazce z vec stolpci. */
  siroko?: boolean
  /* Vmes med navadnim (560) in širokim (720): 640 px, za okna s tabelo ali
     več stolpci, ki pa niso obrazec za pregled vsega. */
  srednje?: boolean
  /* Razdeljeno okno (registracija): temen stolpec korakov na levi, glava/
     noga/telo pa NISO standardni .modal__glava/.modal__telo, ampak jih v
     celoti izriše klicatelj (glej slog.css ".registracija" in README v
     design_handoff_onboarding) - okno tu poskrbi le za lupino (zastor,
     portal, fokus, Escape), ne za njeno vsebino. */
  razdeljeno?: boolean
  /* Okno »zapisnik« (stran Igralci): 680 px, papir, 3 px črna črta na vrhu,
     naslov h3 in mono »ZAPRI ×« v glavi; noga z gumbi je del vsebine. Okno
     brez obrazca (potrditev, rating) ima telo zgoraj 8 px odmika. */
  zapisnik?: boolean
  brezObrazca?: boolean
  /* Na telefonu (≤ 640 px) spodnji list čez širino zaslona namesto okna pod
     vrhom - zgornji del strani ostane viden (poziv k računu, DESIGN.md 5f). */
  spodaj?: boolean
  /* Predal dejanj strani (»Uredi turnir«, DESIGN.md 4f): na namizju ob desnem robu
     čez celo višino (460 px). Na telefonu je spodnji list, zato gre skupaj s
     `spodaj`. Za razliko od predala pomoči je modalen. */
  predal?: boolean
  /* Delovna ploskev žreba (prenova »Popravi skupine«, 23. 11. 2026): zelo široko
     okno (1180 px, na višino zaslona), na telefonu celozaslonski list. Okno
     poskrbi samo za lupino (zastor, portal, fokus, Escape); glavo, orodno
     vrstico, telo in nogo izriše klicatelj, ker telo drsi, glava in noga pa
     stojita. Klik na zastor okna ne zapre: pol ure dela ne sme izginiti zaradi
     zgrešenega klika. */
  zeloSiroko?: boolean
  /* Delovna ploskev čez cel zaslon (»Popravi mrežo«): črna glava, brez okvira,
     vlečenje z miško. Lupina kot pri zeloSiroko. */
  celZaslon?: boolean
  /* Okno izračuna kroga (prenova skupin, 8. 12. 2026): 640 px, črna glava, na telefonu
     spodnji list do 90 % višine. Lupina kot pri razdeljeno; vsebino izriše KrogOkno.
     Klik na zastor okno zapre (samo branje, nič se ne izgubi). */
  krog?: boolean
  /* Dodaten razred okna (stran Mize, prenova 24. 11. 2026: okno stoji 140 px pod vrhom in
     ima na telefonu lastno glavo). Samo kljuka za CSS, vsebine okna ne spreminja. */
  razred?: string
  /* Naslov je samo za bralnik zaslona (spodnji list izida na telefonu: glava nosi le nadnaslov). */
  skritNaslov?: boolean
  onZapri: () => void
  children: ReactNode
}

export function ModalnoOkno({
  naslov,
  nadnaslov,
  podnaslov,
  nevarno,
  siroko,
  srednje,
  razdeljeno,
  zapisnik,
  brezObrazca,
  spodaj,
  predal,
  zeloSiroko,
  celZaslon,
  krog,
  razred,
  skritNaslov,
  onZapri,
  children,
}: Lastnosti) {
  const okvir = useRef<HTMLDivElement>(null)

  /* Sprozilec zabelezimo ze med izrisom, ne v ucinku: React polje z "autoFocus"
     fokusira ob vgradnji, torej PRED ucinki - takrat je aktivni element ze
     znotraj okna in gumba, s katerim je bilo okno odprto, ne bi bilo vec mogoce
     najti. */
  const sprozilec = useRef<HTMLElement | null>(null)
  if (sprozilec.current === null && typeof document !== 'undefined') {
    sprozilec.current = document.activeElement as HTMLElement | null
  }

  useEffect(() => {
    const obEscape = (dogodek: KeyboardEvent) => {
      if (dogodek.key === 'Escape') onZapri()
    }
    window.addEventListener('keydown', obEscape)
    return () => window.removeEventListener('keydown', obEscape)
  }, [onZapri])

  /* Okno mora zadrzati tipkovnico in pogled. Ozadje dobi "inert" (izpade iz
     zaporedja s tabulatorjem in iz bralnika zaslona), telo neha drseti, ob
     zaprtju pa se fokus vrne na gumb, s katerim je bilo okno odprto - sicer
     uporabnik tipkovnice pristane na zacetku strani. */
  useEffect(() => {
    const koren = document.getElementById('koren')
    const prejsnjiOverflow = document.body.style.overflow
    /* Okno v oknu (vprašanje nad oknom »Termini kol«): ko se zapre, mora ozadje
       ostati nedostopno, ker je spodnje okno še odprto. */
    const zeNedostopno = koren?.hasAttribute('inert') ?? false
    koren?.setAttribute('inert', '')
    document.body.style.overflow = 'hidden'

    const vsebina = okvir.current
    if (vsebina && !vsebina.contains(document.activeElement)) {
      const prvi = vsebina.querySelector<HTMLElement>(
        'input:not([type="hidden"]), select, textarea, button, a[href]',
      )
      ;(prvi ?? vsebina).focus()
    }

    return () => {
      if (!zeNedostopno) koren?.removeAttribute('inert')
      document.body.style.overflow = prejsnjiOverflow
      /* Fokus vrnemo takoj (ne v requestAnimationFrame): v zavihku, ki ni v
         ospredju, se sliki ne izrisujeta in rAF se ne bi sprozil, okno pa se
         lahko zapre tudi takrat. Ce sprozilca ni vec (npr. meni se je zaprl),
         fokus ostane na telesu dokumenta. */
      const nazaj = sprozilec.current
      if (nazaj?.isConnected) nazaj.focus()
    }
  }, [])

  const razredi =
    'modal'
    + (siroko ? ' modal--siroko' : '')
    + (srednje ? ' modal--srednje' : '')
    + (nevarno ? ' modal--nevarno' : '')
    + (razdeljeno ? ' modal--razdeljeno' : '')
    + (zapisnik ? ' modal--zapisnik' : '')
    + (spodaj ? ' modal--spodaj' : '')
    + (predal ? ' modal--predal' : '')
    + (zeloSiroko ? ' modal--zelo-siroko' : '')
    + (celZaslon ? ' modal--cel-zaslon' : '')
    + (krog ? ' modal--krog' : '')
    + (razred ? ' ' + razred : '')

  const delovna = zeloSiroko || celZaslon

  return createPortal(
    <div
      className={
        'modal__zastor'
        + (spodaj ? ' modal__zastor--spodaj' : '')
        + (predal ? ' modal__zastor--predal' : '')
        + (zeloSiroko ? ' modal__zastor--zelo-siroko' : '')
        + (celZaslon ? ' modal__zastor--cel-zaslon' : '')
        + (krog ? ' modal__zastor--krog' : '')
      }
      onClick={delovna ? undefined : onZapri}
    >
      <div
        ref={okvir}
        tabIndex={-1}
        className={razredi}
        role="dialog"
        aria-modal="true"
        aria-label={naslov}
        onClick={(dogodek) => dogodek.stopPropagation()}
      >
        {razdeljeno || delovna || krog ? (
          children
        ) : zapisnik ? (
          <>
            <div className="zapisnik__glava">
              <h3>{naslov}</h3>
              {/* Vidno besedilo je ime gumba; znak »×« ni ikona. */}
              <button type="button" className="zapisnik__zapri" onClick={onZapri}>
                Zapri ×
              </button>
            </div>
            <div className={'zapisnik__telo' + (brezObrazca ? ' zapisnik__telo--besedilo' : '')}>
              {children}
            </div>
          </>
        ) : (
          <>
            <div className="modal__glava">
              <h2>
                {nadnaslov && <span className="modal__nad">{nadnaslov}</span>}
                {skritNaslov ? <span className="samo-za-bralnik">{naslov}</span> : naslov}
                {podnaslov && <span className="modal__pod">{podnaslov}</span>}
              </h2>
              {/* Ikon v vmesniku ni; pomen kriza nosi aria-label. */}
              <button type="button" className="modal__zapri" onClick={onZapri} aria-label="Zapri">
                ✕
              </button>
            </div>
            <div className="modal__telo">{children}</div>
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}
