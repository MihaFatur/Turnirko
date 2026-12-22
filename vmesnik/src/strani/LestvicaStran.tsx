/* Lestvica igralcev po Turnirko ratingu. Vidna vsem (tudi gostom).

   KATEGORIJE SO VES ČAS VIDNE in vsaka je en klik stran (prenova dec 2026):
   prej sta bila spol in kategorija skrita v oknu »Filtriraj« in mladi igralci
   svoje lestvice niso našli. Spol in kategorija sta IZBIRA ENE lestvice in ne
   filtra - pravila o tem, kaj se odpre, kdo je v kategoriji in kakšen je premik
   v njej, so v pomozno/lestvica.ts.

   Izbrana lestvica živi v NASLOVU (?spol=zenske&kategorija=u15), da se jo da
   deliti in da »← Lestvica« s profila vrne na isto. Naslov se zapiše šele ob
   izbiri in vedno z replace: gumb Nazaj ne sme hoditi skozi vsako kliknjeno
   kategorijo. Ista izbira ostane tudi na napravi, za gosta ob vrnitvi.

   Na telefonu je vrstica DRUGO drevo in ne ožja tabela: mesto, ime s klubom pod
   njim in rating s premikom in spremembo ob desnem robu.

   Iskanje vrstice samo poišče in jih NE oštevilči znova (igralec, ki se poišče,
   mora videti svoje mesto). Teče po izbrani lestvici, zato pod seznamom stoji,
   kje so zadetki z drugih lestvic in zakaj koga sploh ni na nobeni. */
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { igralciApi, statistikaApi } from '../api/zahteve'
import type { LestvicaIgralcaDto, Spol } from '../api/tipi'
import { IskalnikZLupo, IskanjeTelefona } from '../komponente/IskanjeSeznama'
import { NapakaPoizvedbe } from '../komponente/NapakaPoizvedbe'
import { useAvtentikacija } from '../avtentikacija/AvtentikacijaKontekst'
import { besedeIskanja, ustrezaBesedam } from '../pomozno/iskanje'
import {
  imeKategorije,
  izNaslova,
  izShrambe,
  KATEGORIJE,
  odprtaLestvica,
  vKategoriji,
  vNaslov,
  vrsticeLestvice,
  vShrambo,
  type IzbranaLestvica,
  type Kategorija,
  type VrsticaLestvice,
} from '../pomozno/lestvica'
import { kratekKlub, sklonIgralcev } from '../pomozno/oblikovanje'
import { useNaslovStrani } from '../pomozno/naslovStrani'
import { useTelefon } from '../pomozno/telefon'

const ISKANJE_PO = 'po imenu ali klubu'

/* Koliko zadetkov z drugih lestvic (in brez lestvice) se izpiše pod seznamom. */
const NAJVEC_DRUGJE = 6

/* Od tod naprej je mesto štirimestno in v ozki stolpec telefona ne gre več. */
const STIRIMESTNA_LESTVICA = 1000

const SPOLA: Spol[] = ['MOSKI', 'ZENSKI']
const OZNAKE_SPOLA: Record<Spol, string> = { MOSKI: 'Moški', ZENSKI: 'Ženske' }

const KLJUC_SHRAMBE = 'turnirko-lestvica'

function shranjenaLestvica(): Partial<IzbranaLestvica> {
  try {
    return izShrambe(localStorage.getItem(KLJUC_SHRAMBE))
  } catch {
    /* Zasebni način brskanja: spomina pač ni. */
    return {}
  }
}

function shraniLestvico(izbira: IzbranaLestvica) {
  try {
    localStorage.setItem(KLJUC_SHRAMBE, vShrambo(izbira))
  } catch {
    /* Brez shrambe se gostu naslednjič odprejo člani - to ni napaka. */
  }
}

/* Brez šumnikov in po besedah, kot vsi iskalniki (pomozno/iskanje): »belavic«
   najde Belavić, »novak ana« Ano Novak. */
function ustrezaIskanju(igralec: LestvicaIgralcaDto, iskanje: string): boolean {
  return ustrezaBesedam(`${igralec.polnoIme} ${igralec.klub ?? ''}`, besedeIskanja(iskanje))
}

export function LestvicaStran() {
  useNaslovStrani('Lestvica igralcev')
  const lestvica = useQuery({ queryKey: ['lestvica'], queryFn: statistikaApi.lestvica })
  const { mojIdIgralec, nalaganje: prijavaSeNalaga } = useAvtentikacija()
  const jeTelefon = useTelefon()
  const [iskanje, nastaviIskanje] = useState('')
  const [parametri, nastaviParametre] = useSearchParams()

  /* Dokler ni znano, ali je gledalec sam na lestvici (nalaga se lestvica ali
     prijava), izbire ni - privzeta bi po nalaganju preskočila na njegovo. */
  const izbira = useMemo<IzbranaLestvica | null>(() => {
    if (!lestvica.data || prijavaSeNalaga) return null
    const jaz = lestvica.data.find((v) => v.idIgralca === mojIdIgralec)
    return odprtaLestvica(izNaslova(parametri), jaz, shranjenaLestvica())
  }, [lestvica.data, prijavaSeNalaga, mojIdIgralec, parametri])

  /* Nova lestvica se pokaže od začetka: kdor s 700. mesta članov izbere U15, bi
     sicer pristal na njenem dnu. Samo ob izbiri - ob vrnitvi s profila drsenje
     vrne brskalnik. Navzdol se ne premakne: kdor je še pri naslovu, tam ostane.
     Odmik pod glavo in trakom nosi scroll-margin v slog.css. */
  const vsebina = useRef<HTMLDivElement>(null)
  const skociNaZacetek = useRef(false)
  useLayoutEffect(() => {
    if (!skociNaZacetek.current) return
    skociNaZacetek.current = false
    const prej = window.scrollY
    vsebina.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
    if (window.scrollY > prej) window.scrollTo({ top: prej, behavior: 'instant' })
  }, [izbira])

  const izberi = (nova: IzbranaLestvica) => {
    skociNaZacetek.current = true
    shraniLestvico(nova)
    nastaviParametre(vNaslov(nova), { replace: true })
  }

  /* Mesta se določijo PRED iskanjem (glej uvod). */
  const vrstice = useMemo(
    () => (izbira ? vrsticeLestvice(lestvica.data ?? [], izbira) : []),
    [lestvica.data, izbira],
  )
  const prikazane = useMemo(
    () => vrstice.filter(({ igralec }) => ustrezaIskanju(igralec, iskanje)),
    [vrstice, iskanje],
  )

  /* Iskanje teče po izbrani lestvici. Igralka na moški, rekreativec med člani
     ali kdo izven izbrane kategorije bi dobil »ni zadetkov« in sklepal, da ga
     ni — zato pod seznamom stoji, na kateri lestvici je, z mestom na njej in
     gumbom, ki jo odpre. */
  const drugje = useMemo(() => {
    const vse = lestvica.data ?? []
    if (besedeIskanja(iskanje).length === 0) return []
    const vIzbrani = new Set(vrstice.map(({ igralec }) => igralec.idIgralca))
    return vse
      .filter((v) => v.spol !== null && !vIzbrani.has(v.idIgralca) && ustrezaIskanju(v, iskanje))
      .slice(0, NAJVEC_DRUGJE)
      .map((igralec) => {
        const kat: Kategorija = igralec.rekreativec ? 'REKREATIVCI' : 'CLANI'
        const mesto =
          vse
            .filter((v) => v.spol === igralec.spol && vKategoriji(v, kat))
            .findIndex((v) => v.idIgralca === igralec.idIgralca) + 1
        return { igralec, spol: igralec.spol as Spol, kategorija: kat, mesto }
      })
  }, [lestvica.data, vrstice, iskanje])

  /* Koga ni na NOBENI lestvici: še nima ratinga ali pa 18 mesecev ni igral.
     Šifrant igralcev (javni zapis) se naloži šele, ko iskanje nikjer nič ne
     najde — sicer ga ta stran ne potrebuje. */
  const nikjer = prikazane.length === 0 && drugje.length === 0 && besedeIskanja(iskanje).length > 0
  const sifrant = useQuery({
    queryKey: ['igralci'],
    queryFn: igralciApi.seznam,
    enabled: nikjer && iskanje.trim().length >= 3,
  })
  const brezLestvice = useMemo(() => {
    if (!nikjer || !sifrant.data) return []
    const besede = besedeIskanja(iskanje)
    const naLestvici = new Set((lestvica.data ?? []).map((v) => v.idIgralca))
    return sifrant.data
      .filter(
        (i) =>
          !naLestvici.has(i.id) &&
          !i.anonimiziran &&
          ustrezaBesedam(`${i.ime} ${i.priimek} ${i.klub?.ime ?? ''}`, besede),
      )
      .slice(0, NAJVEC_DRUGJE)
  }, [nikjer, sifrant.data, iskanje, lestvica.data])

  const sklon = izbira?.spol === 'ZENSKI' ? sklonIgralk : sklonIgralcev
  const stevec = vrstice.length > 0 ? `${vrstice.length} ${sklon(vrstice.length)}` : null

  const izbirnikSpola = (
    <IzbirnikSpola
      spol={izbira?.spol ?? null}
      naIzbiro={(spol) => izbira && izberi({ ...izbira, spol })}
    />
  )
  const trakKategorij = (
    <TrakKategorij
      izbira={izbira}
      telefon={jeTelefon}
      naIzbiro={(kategorija) => izbira && izberi({ ...izbira, kategorija })}
    />
  )

  /* Stanja, ki jih rišemo enako na obeh širinah. */
  const stanje = (
    <>
      <NapakaPoizvedbe poizvedba={lestvica} kaj="lestvice" />
      {(lestvica.isPending || (lestvica.data && !izbira)) && (
        <p className="obvestilo">Nalaganje …</p>
      )}

      {lestvica.data && lestvica.data.length === 0 && (
        <p className="obvestilo">Še ni igralcev.</p>
      )}

      {izbira && lestvica.data && lestvica.data.length > 0 && vrstice.length === 0 && (
        <p className="obvestilo">
          V kategoriji {imeKategorije(izbira.kategorija, izbira.spol)} ni {sklon(0)}.{' '}
          {izbira.kategorija !== 'CLANI' && (
            <button
              type="button"
              className="povezava-gumb"
              onClick={() => izberi({ ...izbira, kategorija: 'CLANI' })}
            >
              Pokaži {izbira.spol === 'ZENSKI' ? 'članice' : 'člane'}
            </button>
          )}
        </p>
      )}
    </>
  )

  const brezZadetkov = vrstice.length > 0 && prikazane.length === 0 && (
    <p className="lestvica__brez-zadetkov">V tej kategoriji ni zadetkov.</p>
  )

  /* Pod seznamom: zadetki iskanja z drugih lestvic (z mestom na njej in
     gumbom, ki jo odpre) in igralci, ki jih ni na nobeni lestvici (z
     razlogom). Isto na obeh širinah. */
  const namigIskanja = (drugje.length > 0 || brezLestvice.length > 0) && (
    <div className="lestvica-namig">
      {drugje.length > 0 && (
        <>
          <h3 className="podnaslov-sekcije">
            {prikazane.length > 0 ? 'Tudi na drugih lestvicah' : 'Najdeno na drugih lestvicah'}
          </h3>
          <ul className="lestvica-namig__seznam">
            {drugje.map(({ igralec, spol: s, kategorija: k, mesto }) => (
              <li key={igralec.idIgralca} className="lestvica-namig__vrstica">
                <span className="lestvica-namig__besedilo">
                  <Link to={`/igralci/${igralec.idIgralca}/profil`} className="lestvica-namig__ime">
                    {igralec.polnoIme}
                  </Link>
                  <span className="lestvica-namig__meta">
                    {OZNAKE_SPOLA[s]} · {imeKategorije(k, s)} · {mesto}.{' '}mesto
                  </span>
                </span>
                <button
                  type="button"
                  className="gumb gumb--majhen"
                  onClick={() => izberi({ spol: s, kategorija: k })}
                >
                  Pokaži lestvico
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {brezLestvice.length > 0 && (
        <>
          <h3 className="podnaslov-sekcije">Ni na lestvici</h3>
          <ul className="lestvica-namig__seznam">
            {brezLestvice.map((i) => (
              <li key={i.id} className="lestvica-namig__vrstica">
                <span className="lestvica-namig__besedilo">
                  <Link to={`/igralci/${i.id}/profil`} className="lestvica-namig__ime">
                    {i.ime} {i.priimek}
                  </Link>
                  <span className="lestvica-namig__razlog">
                    {i.rating === null
                      ? 'Še nima ratinga: nobena odigrana tekma še ni štela vanj.'
                      : 'Z lestvice se umakne, kdor 18 mesecev ne igra. Rating ostane na profilu.'}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <p className="lestvica-namig__vec">
            <Link to="/o-ratingu#k9">Kdo je na lestvici in zakaj →</Link>
          </p>
        </>
      )}
    </div>
  )

  const razlaga = (
    <Link to="/o-ratingu" className="lestvica__razlaga">
      Kako se računa rating in kdo je na lestvici →
    </Link>
  )

  if (jeTelefon) {
    return (
      /* Trak kategorij in seznam sta otroka ISTEGA elementa: lepljiv trak se
         drži le, dokler je na zaslonu njegov neposredni ovoj. */
      <section className="stran-mobi--lestvica">
        <div className="lestvica-glava-mobi">
          <h1 className="naslov-mobi naslov-mobi--seznam">Lestvica</h1>
          <div className="lestvica-glava-mobi__desno">
            {izbirnikSpola}
            <IskanjeTelefona
              iskanje={iskanje}
              naIskanje={nastaviIskanje}
              poCem={ISKANJE_PO}
              oznakaLupe="Išči igralca ali klub"
            />
          </div>
        </div>

        {trakKategorij}

        <div className="lestvica-vsebina-mobi" ref={vsebina}>
          {stevec && (
            <div className="lestvica-vsebina-mobi__glava">
              <span>{stevec}</span>
              <span>rating, 30 dni</span>
            </div>
          )}

          <div className="lestvica-vsebina-mobi__odmik">{stanje}</div>

          {prikazane.length > 0 && (
            <div
              className={
                'lestvica-mobi lestvica-mobi--globalna' +
                (vrstice.length >= STIRIMESTNA_LESTVICA ? ' lestvica-mobi--stirimestna' : '')
              }
            >
              {prikazane.map((vrstica) => (
                <VrsticaLestviceMobi
                  key={vrstica.igralec.idIgralca}
                  vrstica={vrstica}
                  jaz={vrstica.igralec.idIgralca === mojIdIgralec}
                />
              ))}
            </div>
          )}

          <div className="lestvica-vsebina-mobi__odmik">
            {brezZadetkov}
            {namigIskanja}
            {izbira && <p className="lestvica__dno">{razlaga}</p>}
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="stran-lestvica">
      <div className="lestvica-naslovna">
        <h1>Lestvica</h1>
        <IskalnikZLupo
          iskanje={iskanje}
          naIskanje={nastaviIskanje}
          poCem={ISKANJE_PO}
          namestnik="Ime ali klub"
        />
      </div>

      <div className="lestvica-izbira">
        {izbirnikSpola}
        {trakKategorij}
      </div>

      <div className="lestvica-vsebina" ref={vsebina}>
        {stanje}

        {izbira && vrstice.length > 0 && (
          <table className="tabela lestvica--globalna">
            <caption className="samo-za-bralnik">
              Lestvica igralcev po Turnirko ratingu — {OZNAKE_SPOLA[izbira.spol]},{' '}
              {imeKategorije(izbira.kategorija, izbira.spol)}
            </caption>
            {/* Fiksne širine stolpcev: dolgo ime in dolg klub se odrežeta,
                namesto da bi prelomila vrstico ali potisnila številke. */}
            <colgroup>
              <col className="lestvica__stolpec--mesto" />
              <col className="lestvica__stolpec--gibanje" />
              <col />
              <col className="lestvica__stolpec--klub" />
              <col className="lestvica__stolpec--rating" />
              <col className="lestvica__stolpec--delta" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col" className="lestvica__mesto">Mesto</th>
                <th scope="col" className="lestvica__gibanje">Premik</th>
                <th scope="col">Igralec</th>
                <th scope="col">Klub</th>
                <th scope="col" className="lestvica__rating">Rating</th>
                <th scope="col" className="lestvica__delta">30 dni</th>
              </tr>
            </thead>
            <tbody>
              {prikazane.map(({ igralec, mesto, premik }) => {
                const gib = gibanje(premik)
                const delta = spremembaRatinga(igralec.spremembaRatinga)
                return (
                  <tr
                    key={igralec.idIgralca}
                    className={
                      igralec.idIgralca === mojIdIgralec ? 'lestvica__vrstica--jaz' : undefined
                    }
                  >
                    {/* Prva tri mesta so modra - edini poudarek v stolpcu mest. */}
                    <td className={'lestvica__mesto' + (mesto <= 3 ? ' lestvica__mesto--vrh' : '')}>
                      {mesto}
                    </td>
                    {/* Puščica ni edini nosilec pomena: barvo podvoji opis. */}
                    <td className={`lestvica__gibanje lestvica__gibanje--${gib.smer}`}>
                      <span aria-label={gib.opis}>{gib.zapis}</span>
                    </td>
                    <td className="lestvica__igralec">
                      <Link to={`/igralci/${igralec.idIgralca}/profil`} className="lestvica__ime">
                        {igralec.polnoIme}
                      </Link>
                    </td>
                    <td className="lestvica__klub">{igralec.klub ?? '—'}</td>
                    <td className="lestvica__rating">{igralec.rating ?? '—'}</td>
                    <td className={`lestvica__delta lestvica__delta--${delta.smer}`}>
                      {delta.zapis}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}

        {brezZadetkov}
        {namigIskanja}
        {izbira && (
          <p className="lestvica__dno">
            <span>{stevec}</span>
            {razlaga}
          </p>
        )}
      </div>
    </section>
  )
}

/* Spol je pravi <select>: dve možnosti, od katerih je vedno izbrana ena, na
   telefonu pa odpre izbirnik naprave. Dokler izbire ni, je prazen in ne
   »Moški« - napis bi igralki po nalaganju preskočil. */
function IzbirnikSpola({
  spol,
  naIzbiro,
}: {
  spol: Spol | null
  naIzbiro: (spol: Spol) => void
}) {
  return (
    <div className="lestvica-spol">
      <select
        aria-label="Spol"
        value={spol ?? ''}
        disabled={spol === null}
        onChange={(dogodek) => naIzbiro(dogodek.target.value as Spol)}
      >
        {spol === null && <option value="" />}
        {SPOLA.map((s) => (
          <option key={s} value={s}>
            {OZNAKE_SPOLA[s]}
          </option>
        ))}
      </select>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M5 9l7 7 7-7" />
      </svg>
    </div>
  )
}

/* Vedno vseh osem kategorij, tudi praznih: trak, ki se ob zamenjavi spola
   preuredi, bi gledalcu gumb umaknil izpod prsta. */
function TrakKategorij({
  izbira,
  telefon,
  naIzbiro,
}: {
  izbira: IzbranaLestvica | null
  telefon: boolean
  naIzbiro: (kategorija: Kategorija) => void
}) {
  const spol = izbira?.spol ?? 'MOSKI'
  return (
    <div
      role="group"
      aria-label="Kategorija"
      className={'lestvica-trak' + (telefon ? ' lestvica-trak--telefon' : '')}
    >
      {KATEGORIJE.map((k) => {
        const polno = imeKategorije(k, spol)
        const kratko = imeKategorije(k, spol, true)
        return (
          <button
            key={k}
            type="button"
            className="lestvica-trak__gumb"
            aria-pressed={izbira?.kategorija === k}
            aria-label={polno}
            disabled={izbira === null}
            onClick={() => naIzbiro(k)}
          >
            {telefon || polno === kratko ? (
              kratko
            ) : (
              /* Katero ime se vidi, pove širina (slog.css), ne naprava. */
              <>
                <span className="lestvica-trak__dolgo">{polno}</span>
                <span className="lestvica-trak__kratko">{kratko}</span>
              </>
            )}
          </button>
        )
      })}
    </div>
  )
}

/* Vrstica na telefonu. Ime se nikoli ne odreže (raje se prelomi), klub pod njim
   pa; igralec brez kluba ima samo ime. Kadar premika ni, se ne izpiše nič:
   »– +21« se bere kot minus. */
function VrsticaLestviceMobi({ vrstica, jaz }: { vrstica: VrsticaLestvice; jaz: boolean }) {
  const { igralec, mesto, premik } = vrstica
  const gib = gibanje(premik)
  const delta = spremembaRatinga(igralec.spremembaRatinga)
  return (
    <div className={'lestvica-mobi__vrstica' + (jaz ? ' lestvica-mobi__vrstica--jaz' : '')}>
      <span className={'lestvica-mobi__mesto' + (mesto <= 3 ? ' lestvica-mobi__mesto--vrh' : '')}>
        {mesto}
      </span>
      <span className="lestvica-mobi__igralec">
        <Link to={`/igralci/${igralec.idIgralca}/profil`} className="lestvica-mobi__ime">
          {igralec.polnoIme}
        </Link>
        {igralec.klub && <span className="lestvica-mobi__klub">{kratekKlub(igralec.klub)}</span>}
      </span>
      <span className="lestvica-mobi__stevilke">
        <span className="lestvica-mobi__rating">{igralec.rating ?? '—'}</span>
        <span className="lestvica-mobi__sprememba">
          {gib.smer !== 'brez' && (
            <span aria-label={gib.opis} className={`lestvica__gibanje--${gib.smer}`}>
              {gib.zapis}
            </span>
          )}
          {'\u00a0 '}
          <span className={`lestvica__delta--${delta.smer}`}>{delta.zapis}</span>
        </span>
      </span>
    </div>
  )
}

/* Premik mesta proti stanju pred 30 dnevi. Brez podatka in brez premika sta
   isti zapis (nevtralna črtica) — v obeh primerih se ni kaj pokazati. */
function gibanje(premik: number | null): { zapis: string; smer: string; opis: string } {
  if (premik === null) return { zapis: '–', smer: 'brez', opis: 'Ni podatka o premiku' }
  if (premik === 0) return { zapis: '–', smer: 'brez', opis: 'Brez premika' }
  const mest = Math.abs(premik)
  return premik > 0
    ? { zapis: `↑${mest}`, smer: 'gor', opis: `Napredoval za ${mest} ${sklonMest(mest)}` }
    : { zapis: `↓${mest}`, smer: 'dol', opis: `Nazadoval za ${mest} ${sklonMest(mest)}` }
}

/* Razlika ratinga proti stanju pred 30 dnevi. Minus je tipografski (U+2212),
   da je enako širok kot plus in se stolpec poravna. */
function spremembaRatinga(sprememba: number | null): { zapis: string; smer: string } {
  if (sprememba === null) return { zapis: '—', smer: 'brez' }
  if (sprememba === 0) return { zapis: '±0', smer: 'brez' }
  return sprememba > 0
    ? { zapis: `+${sprememba}`, smer: 'gor' }
    : { zapis: `−${Math.abs(sprememba)}`, smer: 'dol' }
}

/* Slovnično pravilna oblika besede "mesto" glede na število. */
function sklonMest(n: number): string {
  const ostanek = n % 100
  if (ostanek === 1) return 'mesto'
  if (ostanek === 2) return 'mesti'
  if (ostanek === 3 || ostanek === 4) return 'mesta'
  return 'mest'
}

/* Ženska lestvica: "400 igralcev" pod naslovom Ženske se bere kot
   napaka v števcu. */
function sklonIgralk(n: number): string {
  const ostanek = n % 100
  if (ostanek === 1) return 'igralka'
  if (ostanek === 2) return 'igralki'
  if (ostanek === 3 || ostanek === 4) return 'igralke'
  return 'igralk'
}
