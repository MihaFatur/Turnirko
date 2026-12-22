/* Iskanje po imenu nad seznamom: turnirji, lige, lestvica (in prijave dogodka).
   Lestvica ima svoj videz z lupo (IskalnikZLupo, oznakaLupe), vedenje je isto.

   Na namizju je iskalnik polje skrajno desno v naslovni vrstici seznama, števec
   seznama pa pod njim - krmilo TE tabele in ne svoj pas nad njo. Na telefonu je preklopnik »Išči« v vrsti
   naslova strani, desno ob njem (»Turnirji … Išči«), pas s poljem pa se odpre
   pod debelo črto lepljive glave šele na klik: stalno polje nad seznamom bi
   stalo 60 px zaslona, iskanje pa je redko opravilo. Pas ostane v glavi, da
   polje med drsenjem po zadetkih ne uide z zaslona.

   Vpisano živi v stanju strani in ne v naslovu - je opravilo enega obiska, ne
   stanje, ki bi ga kdo delil s povezavo. Stran z njim zoži seznam PRED filtri,
   zato so števci ob merilih števci tega, kar gledalec vidi. */
import { type ReactNode, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

import { GlavaNaslov } from './GlavaTelefona'

interface LastnostiIskanja {
  iskanje: string
  naIskanje: (iskanje: string) => void
  /* Po čem se išče, z malo začetnico (»po imenu ali klubu«) - iz tega sta
     napis v polju in oznaka za bralnik zaslona. */
  poCem: string
}

/* Polje in pod njim števec seznama (»329 turnirjev«), oba na desnem robu.
   Stran ga postavi kot ZADNJEGA otroka .naslovna-vrstica__desno--iskanje, da
   stoji skrajno desno tudi ob gumbu urejevalca. Brez števca (seznam, ki se
   še nalaga) ostane samo polje. */
export function IskalnikSeznama({
  iskanje,
  naIskanje,
  poCem,
  stevec,
}: LastnostiIskanja & { stevec?: ReactNode }) {
  return (
    <div className="naslovna-vrstica__iskanje">
      <input
        className="iskalnik iskalnik--kratek"
        type="search"
        value={iskanje}
        onChange={(dogodek) => naIskanje(dogodek.target.value)}
        placeholder={`išči ${poCem}`}
        aria-label={`Išči ${poCem}`}
      />
      {stevec != null && <span className="sekcija__meta">{stevec}</span>}
    </div>
  )
}

/* Ikona iskanja: samo na strani Lestvica (izjema v DESIGN.md, razdelek 5m). */
function IkonaLupa() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5 21 21" />
    </svg>
  )
}

/* Namizno polje strani Lestvica: lupa in polje v skupnem okvirju. Okvir je
   <label>, zato klik na lupo postavi kazalec v polje. */
export function IskalnikZLupo({
  iskanje,
  naIskanje,
  poCem,
  namestnik,
}: LastnostiIskanja & { namestnik: string }) {
  return (
    <label className="iskalnik-lupa">
      <IkonaLupa />
      <input
        type="text"
        enterKeyHint="search"
        autoComplete="off"
        value={iskanje}
        onChange={(dogodek) => naIskanje(dogodek.target.value)}
        placeholder={namestnik}
        aria-label={`Išči ${poCem}`}
      />
    </label>
  )
}

/* Preklopnik in pas s poljem. Preklopnik se izriše tam, kamor ga postavi
   stran (v .naslov-mobi__vrsta ob h1), pas pa gre skozi portal v glavo.
   Dejanja urejevalca (»+ Turnir«) ostanejo v glavi in jih stran vloži sama
   skozi GlavaDejanja. */
export function IskanjeTelefona({
  iskanje,
  naIskanje,
  poCem,
  oznakaLupe,
}: LastnostiIskanja & {
  /* Podana: preklopnik je lupa s to oznako za bralnik zaslona (Lestvica);
     sicer gumb »Išči«. */
  oznakaLupe?: string
}) {
  const [odprto, nastaviOdprto] = useState(false)
  const polje = useRef<HTMLInputElement>(null)

  /* Safari na iOS odpre tipkovnico samo, kadar je focus() klican NEPOSREDNO v
     obravnavi dotika. autoFocus ob izrisu tega ne zagotavlja (polje se izriše
     šele za klikom, v portalu glave), zato se je pas odprl brez tipkovnice in
     je bilo treba tapniti še v polje. Pas se zato izriše sinhrono
     (flushSync) in polje dobi fokus v istem kliku. */
  const odpri = () => {
    flushSync(() => nastaviOdprto(true))
    polje.current?.focus()
  }

  /* Preklic izbriše iskanje in pas zapre: pas, ki ostane odprt s praznim
     poljem, gledalcu jemlje 68 px zaslona za nič. */
  const zapri = () => {
    naIskanje('')
    nastaviOdprto(false)
  }

  return (
    <>
      {/* Mere (36 px vidno, 44 px zadetek) so iste kot pri gumbih glave,
          zato si razred deli z njimi, čeprav stoji ob naslovu. */}
      {oznakaLupe ? (
        <button
          type="button"
          className="lupa-gumb"
          aria-label={oznakaLupe}
          aria-expanded={odprto}
          onClick={() => (odprto ? zapri() : odpri())}
        >
          <IkonaLupa />
        </button>
      ) : (
        <button
          type="button"
          className="glava-telefon__gumb glava-telefon__gumb--preklop"
          aria-pressed={odprto}
          onClick={() => (odprto ? zapri() : odpri())}
        >
          Išči
        </button>
      )}

      {odprto && (
        <GlavaNaslov>
          <div className="iskanje-mobi">
            <input
              ref={polje}
              className="iskalnik"
              aria-label={`Išči ${poCem}`}
              placeholder={`Išči ${poCem} …`}
              value={iskanje}
              onChange={(dogodek) => naIskanje(dogodek.target.value)}
            />
            <button type="button" className="iskanje-mobi__preklic" onClick={zapri}>
              Prekliči
            </button>
          </div>
        </GlavaNaslov>
      )}
    </>
  )
}
