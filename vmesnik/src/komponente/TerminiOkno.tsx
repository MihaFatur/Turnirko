/* Termini kol lige: kdaj se igra katero kolo in katera srečanja so prestavljena.

   Zakaj svoje okno in ne del pravil lige: pravila (format, nizi, točkovanje) se
   po generiranju razporeda zaklenejo, ker bi popravek razveljavil odigrano —
   termin pa se mora dati popraviti tudi sredi sezone. Poleg tega se pravila
   vpišejo ob ustvarjanju lige, ko ekip (in s tem števila kol) še ni; seznam vseh
   kol je mogoč šele tu, po žrebu. Obrazec lige zato nosi le seme (prvo kolo +
   razmik), iz katerega žreb izračuna datume; to okno je ročni popravek.

   EN SEZNAM KOL (prenova 22. 12. 2026, design_handoff_termini_1a). Prej sta bila
   zavihka »Datumi kol« in »Srečanja po kolih«: isti razpored v dveh oblikah, med
   katerima je organizator iskal, kje se kaj ureja. Zdaj je vse pri kolu, na
   katerega se nanaša: »Datum kola« v glavi kola in »Prestavi« ob srečanju, oboje
   v urejevalniku tik pod mestom klika. Povleci in spusti je odpadel zavestno; na
   telefonu ni delal, na namizju pa je zahteval drsenje med vlečenjem.

   KAJ SE KDAJ SHRANI. Potrditev urejevalnika spremeni samo stanje okna; na
   strežnik gre vse naenkrat s »Shrani (n)«. Noga zato ves čas pove, koliko
   sprememb čaka, in jih na klik našteje. Nepotrjen vnos »Shrani« ustavi, ker bi
   se sicer tiho izgubil; zaprtje okna z neshranjenimi spremembami vpraša.

   Pravila terminov in prestavitev so v pomozno/srecanjaPoKolih in terminiVnos,
   domenska pravila pa v docs/pravila/lige.md. */
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'

import { ligeApi } from '../api/zahteve'
import type { DodatnoKoloDto, LigaDto, SrecanjeDto } from '../api/tipi'
import { usePomocNeobvezno } from '../pomoc/PomocKontekst'
import { Namig } from '../pomoc/Namig'
import {
  ekipeVnosov,
  igra,
  jePrestavljeno,
  najdiKolo,
  odigranoKolo,
  uraKroga,
  zacetniOsnutek,
  type OsnutekPrestavitve,
  type StanjeTerminov,
  type VnosSrecanja,
} from '../pomozno/srecanjaPoKolih'
import { sklon } from '../pomozno/oblikovanje'
import { danesLjubljana } from '../pomozno/mojiIgralci'
import { kratkoDatum, neshranjenoTekst, odigranaKolaTekst, srecanjTekst } from '../pomozno/terminiKola'
import {
  dodajKolo,
  naslednjeKolo,
  nastaviTerminKola,
  odstraniKolo,
  pobrisiDatume,
  predlogNovegaKola,
  prestaviSrecanje,
  razveljavi,
  ritemKol,
  sestaviVnos,
  spremembe as spremembeStanja,
  stevilkaNovegaKola,
  ureLige,
  vpisanaUra,
  zacetnoStanje,
  zamakniKola,
} from '../pomozno/terminiVnos'
import { DatumiVsehKol, napovedVseh, type OsnutekVseh } from './DatumiVsehKol'
import { CakajocaSrecanja, KoloTerminov, type OknoVrstic } from './KoloTerminov'
import { ModalnoOkno } from './ModalnoOkno'
import { NapakaPoizvedbe } from './NapakaPoizvedbe'
import { PotrditvenoOkno } from './PotrditvenoOkno'
import { SeznamSprememb } from './SeznamSprememb'
import { SporociloNapake } from './SporociloNapake'
import { UrejevalnikKola, zamikOsnutka, type OsnutekKola } from './UrejevalnikKola'
import { UrejevalnikSrecanja } from './UrejevalnikSrecanja'

interface Lastnosti {
  liga: LigaDto
  /* Vsa srečanja rednega dela lige, tudi čakajoča — iz njih se prebere, katera
     kola obstajajo, kdaj so in katera srečanja so prestavljena. */
  srecanja: SrecanjeDto[]
  /* Današnji dan (yyyy-mm-dd); poda se samo v testih in na strani posnetkov. */
  danes?: string
  onZapri: () => void
  onShranjeno: () => void
}

const PRIVZET_RAZMIK = 7

export function TerminiOkno({ liga, srecanja, danes = danesLjubljana(), onZapri, onShranjeno }: Lastnosti) {
  /* Dodana kola gredo na strežnik kot celoten seznam, zato urejanja ni, dokler jih
     ne poznamo: shranjevanje brez njih bi jih zbrisalo. Iz predpomnilnika jih ne
     beremo (gcTime 0) in med urejanjem ne osvežujemo, ker je branje izhodišče, s
     katerim se primerjajo spremembe. */
  const dodatna = useQuery({
    queryKey: ['liga-dodatna-kola', liga.id],
    queryFn: () => ligeApi.dodatnaKola(liga.id),
    gcTime: 0,
    staleTime: Infinity,
  })

  /* Kaj pomeni »zapri«, ve urejanje (neshranjene spremembe), okno pa mora biti
     eno: z zamenjavo okna po nalaganju bi se izgubil gumb, na katerega se vrne
     fokus. */
  const zahtevaZaprtje = useRef(onZapri)
  const zapri = useCallback(() => zahtevaZaprtje.current(), [])

  return (
    <ModalnoOkno siroko razred="termini-okno" naslov="Termini kol"
      podnaslov={[liga.ime, liga.sezona].filter(Boolean).join(' · ')} onZapri={zapri}>
      {dodatna.data ? (
        <UrejanjeTerminov liga={liga} srecanja={srecanja} danes={danes} dodatna={dodatna.data}
          zahtevaZaprtje={zahtevaZaprtje} onZapri={onZapri} onShranjeno={onShranjeno} />
      ) : dodatna.error ? (
        <NapakaPoizvedbe poizvedba={dodatna} kaj="terminov" />
      ) : (
        <p className="obvestilo">Nalaganje terminov …</p>
      )}
    </ModalnoOkno>
  )
}

/* Odprt je največ en urejevalnik. `zacetek` je osnutek ob odprtju: po njem se ve,
   ali je v njem kaj, kar bi se ob shranjevanju izgubilo. */
type Urejevalnik =
  | { vrsta: 'srecanje'; id: number; zacetek: OsnutekPrestavitve; osnutek: OsnutekPrestavitve }
  | { vrsta: 'kolo'; kolo: number; zacetek: OsnutekKola; osnutek: OsnutekKola }
  | { vrsta: 'novo'; zacetek: OsnutekKola; osnutek: OsnutekKola }

const enaka = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

interface LastnostiUrejanja extends Lastnosti {
  danes: string
  dodatna: DodatnoKoloDto[]
  zahtevaZaprtje: RefObject<() => void>
}

function UrejanjeTerminov({
  liga, srecanja, danes, dodatna, zahtevaZaprtje, onZapri, onShranjeno,
}: LastnostiUrejanja) {
  const pomoc = usePomocNeobvezno()
  const ure = useMemo(() => ureLige(liga.ureSrecanj), [liga.ureSrecanj])
  /* Stanje ob odprtju je zamrznjeno: osvežitev srečanj v ozadju ne sme spremeniti
     tega, s čimer se vnos primerja. */
  const [zacetno] = useState(() => zacetnoStanje(srecanja, dodatna, ure))
  const [stanje, nastaviStanje] = useState(zacetno)
  const [urejevalnik, nastaviUrejevalnik] = useState<Urejevalnik | null>(null)
  /* Pogled »Datumi vseh kol«; null = razpored. */
  const [vsa, nastaviVsa] = useState<{ zacetek: OsnutekVseh; osnutek: OsnutekVseh } | null>(null)
  const [ekipa, nastaviEkipo] = useState('')
  const [samoPrestavljena, nastaviSamoPrestavljena] = useState(false)
  /* Odigrana kola so privzeto zložena: sredi sezone jih je večina že za nami. */
  const [pokaziOdigrana, nastaviPokaziOdigrana] = useState(false)
  const [pregledOdprt, nastaviPregledOdprt] = useState(false)
  const [vprasanjeOdprto, nastaviVprasanjeOdprto] = useState(false)
  /* Nazadnje prestavljeno ali poiskano srečanje: poudarjeno in vidno mimo filtra. */
  const [zadnje, nastaviZadnje] = useState<number | null>(null)
  const [zadnjeKolo, nastaviZadnjeKolo] = useState<number | null>(null)
  /* Kam gre fokus po naslednjem izrisu; `drsi` tja tudi pripelje. */
  const [cilj, nastaviCilj] = useState<{ izbira: string; drsi: boolean } | null>(null)
  const koren = useRef<HTMLDivElement>(null)

  const spremembe = useMemo(() => spremembeStanja(stanje, zacetno, ure), [stanje, zacetno, ure])
  const n = spremembe.length
  const ritem = useMemo(() => ritemKol(stanje.kola), [stanje.kola])
  const naslednje = naslednjeKolo(stanje, danes)

  /* Novo kolo je nepotrjen vnos že s predlaganim datumom: kdor ga vidi izpolnjenega,
     pričakuje, da bo shranjeno. */
  const osnutekSpremenjen = urejevalnik !== null && !enaka(urejevalnik.osnutek, urejevalnik.zacetek)
  const nepotrjeno = vsa !== null
    ? napovedVseh(stanje, vsa.osnutek, ure).spremenjena.length > 0
    : osnutekSpremenjen || urejevalnik?.vrsta === 'novo'
  const biSeIzgubilo = n > 0 || osnutekSpremenjen || (vsa !== null && !enaka(vsa.osnutek, vsa.zacetek))

  const shranjevanje = useMutation({
    mutationFn: () => ligeApi.termini(liga.id, sestaviVnos(stanje, zacetno, ure)),
    onSuccess: () => {
      onShranjeno()
      onZapri()
    },
  })

  useEffect(() => {
    if (!cilj) return
    const element = koren.current?.querySelector<HTMLElement>(cilj.izbira)
    if (!element) return
    element.focus({ preventScroll: true })
    const miruje = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    element.scrollIntoView({ block: cilj.drsi ? 'center' : 'nearest', behavior: miruje ? 'auto' : 'smooth' })
  }, [cilj])

  /* ---------- zapiranje ---------- */

  function poskusiZapreti() {
    if (biSeIzgubilo) nastaviVprasanjeOdprto(true)
    else onZapri()
  }

  function zapriUrejevalnik() {
    if (!urejevalnik) return
    nastaviUrejevalnik(null)
    nastaviCilj({ izbira: gumbUrejevalnika(urejevalnik), drsi: false })
  }

  function zapriVsa() {
    nastaviVsa(null)
    nastaviCilj({ izbira: '[data-gumb="vsa"]', drsi: false })
  }

  /* Escape gre po plasteh: urejevalnik, vprašanje, okno. Lovimo ga v fazi zajema,
     ker ModalnoOkno posluša na `window` in bi ga ob odprtem vprašanju dobili obe
     okni. Odprta pomoč ima svoj lovilec in je nad vsem tem. */
  const obEscape = useRef<() => boolean>(() => false)
  useEffect(() => {
    zahtevaZaprtje.current = poskusiZapreti
    obEscape.current = () => {
      if (pomoc && (pomoc.odprtNamig !== null || pomoc.predal.length > 0)) return false
      if (vprasanjeOdprto) nastaviVprasanjeOdprto(false)
      else if (urejevalnik) zapriUrejevalnik()
      else if (vsa) zapriVsa()
      else poskusiZapreti()
      return true
    }
  })
  useEffect(() => {
    function obTipki(dogodek: KeyboardEvent) {
      if (dogodek.key === 'Escape' && obEscape.current()) dogodek.stopImmediatePropagation()
    }
    window.addEventListener('keydown', obTipki, true)
    return () => window.removeEventListener('keydown', obTipki, true)
  }, [])

  /* ---------- urejevalniki ---------- */

  function odpri(nov: Urejevalnik) {
    nastaviUrejevalnik(nov)
    nastaviCilj({ izbira: '[data-urejevalnik]', drsi: false })
  }

  function odpriSrecanje(s: VnosSrecanja) {
    if (urejevalnik?.vrsta === 'srecanje' && urejevalnik.id === s.id) return zapriUrejevalnik()
    const zacetek = zacetniOsnutek(s, stanje)
    odpri({ vrsta: 'srecanje', id: s.id, zacetek, osnutek: zacetek })
  }

  function odpriKolo(kolo: number) {
    if (urejevalnik?.vrsta === 'kolo' && urejevalnik.kolo === kolo) return zapriUrejevalnik()
    const zacetek = osnutekKola(stanje, kolo, ure)
    odpri({ vrsta: 'kolo', kolo, zacetek, osnutek: zacetek })
  }

  function odpriNovo() {
    const zacetek = { ...predlogNovegaKola(stanje, liga.razmikDni ?? PRIVZET_RAZMIK), ureKrogov: [], zamakni: false }
    odpri({ vrsta: 'novo', zacetek, osnutek: zacetek })
  }

  function odpriVsa() {
    /* Začetek je prvo kolo, ki ga je še smiselno premikati; ko je odigrano vse,
       zadnje. Dodana kola polnila ne poznajo. */
    const izZreba = stanje.kola.filter((k) => !k.dodano)
    const od = izZreba.find((k) => k.kolo === naslednje)
      ?? izZreba.find((k) => !odigranoKolo(stanje.srecanja, k.kolo)) ?? izZreba[izZreba.length - 1]
    const seme = liga.zacetekPrvegaKola
    const razmik = String(liga.razmikDni ?? PRIVZET_RAZMIK)
    const krogi = osnutekKola(stanje, od.kolo, ure).ureKrogov
    const zacetek: OsnutekVseh = {
      od: od.kolo,
      /* Liga brez datumov: predlog je seme iz pravil, če začnemo pri prvem kolu. */
      datum: od.datum || (od === izZreba[0] ? (seme?.slice(0, 10) ?? '') : ''),
      ura: od.ura || (od.datum ? '' : vpisanaUra(seme)),
      ureKrogov: (ure ?? []).map((u, i) => krogi[i] ?? u),
      razmik,
      poMeri: razmik !== '7' && razmik !== '14',
    }
    nastaviUrejevalnik(null)
    nastaviPregledOdprt(false)
    nastaviVsa({ zacetek, osnutek: zacetek })
    nastaviCilj({ izbira: '[data-urejevalnik]', drsi: false })
  }

  /* Srečanje pokaže tudi, če je njegovo kolo zloženo ali ga skriva filter. */
  function pokazi(novo: StanjeTerminov, id: number) {
    const kolo = novo.srecanja.find((s) => s.id === id)?.kolo ?? null
    if (kolo !== null && odigranoKolo(novo.srecanja, kolo)) nastaviPokaziOdigrana(true)
    nastaviZadnje(id)
    nastaviCilj({ izbira: `[data-gumb="srecanje-${id}"]`, drsi: true })
  }

  function potrdiSrecanje(id: number, osnutek: OsnutekPrestavitve) {
    const novo = prestaviSrecanje(stanje, id, osnutek, ure)
    nastaviStanje(novo)
    nastaviUrejevalnik(null)
    pokazi(novo, id)
  }

  function potrdiKolo(kolo: number, osnutek: OsnutekKola) {
    const zamik = zamikOsnutka(stanje, kolo, osnutek)
    const novo = nastaviTerminKola(stanje, kolo, osnutek)
    nastaviStanje(osnutek.zamakni ? zamakniKola(novo, zamik.kola, zamik.dni) : novo)
    zapriUrejevalnik()
  }

  function potrdiNovo(osnutek: OsnutekKola) {
    const kolo = stevilkaNovegaKola(stanje)
    nastaviStanje(dodajKolo(stanje, osnutek.datum, osnutek.ura))
    nastaviUrejevalnik(null)
    nastaviZadnjeKolo(kolo)
    nastaviCilj({ izbira: `[data-gumb="kolo-${kolo}"]`, drsi: true })
  }

  function odstrani(kolo: number) {
    nastaviStanje(odstraniKolo(stanje, kolo))
    nastaviUrejevalnik(null)
    nastaviCilj({ izbira: '[data-gumb="novo"]', drsi: false })
  }

  /* Razveljavljena vrstica izgine z gumbom vred, zato gre fokus na nogo. */
  function razveljaviSpremembo(sprememba: (typeof spremembe)[number]) {
    nastaviStanje(razveljavi(stanje, zacetno, sprememba, ure))
    nastaviUrejevalnik(null)
    /* Prazen seznam se zapre, da se ob naslednji spremembi ne odpre sam. */
    if (n === 1) nastaviPregledOdprt(false)
    nastaviCilj({ izbira: n > 1 ? '[data-gumb="pregled"]' : '[data-gumb="preklici"]', drsi: false })
  }

  function uporabiVsa(novo: StanjeTerminov) {
    nastaviStanje(novo)
    zapriVsa()
  }

  function preklopiOdigrana() {
    /* Zloženo kolo bi odprt urejevalnik skrilo, »Shrani« pa bi čakal nanj. */
    if (pokaziOdigrana && urejevalnik && urejevalnik.vrsta !== 'novo') {
      const kolo = urejevalnik.vrsta === 'kolo'
        ? urejevalnik.kolo
        : stanje.srecanja.find((s) => s.id === urejevalnik.id)?.kolo ?? null
      if (kolo !== null && odigranoKolo(stanje.srecanja, kolo)) nastaviUrejevalnik(null)
    }
    nastaviPokaziOdigrana(!pokaziOdigrana)
  }

  /* ---------- pogled ---------- */

  const urejanoSrecanje = urejevalnik?.vrsta === 'srecanje'
    ? stanje.srecanja.find((s) => s.id === urejevalnik.id) : undefined
  const vidno = (s: VnosSrecanja) =>
    s.id === urejanoSrecanje?.id || s.id === zadnje
    || ((ekipa === '' || igra(s, ekipa)) && (!samoPrestavljena || jePrestavljeno(s)))
  const odigrana = stanje.kola.filter((k) => odigranoKolo(stanje.srecanja, k.kolo))
  const ekipinih = ekipa === '' ? [] : stanje.srecanja.filter((s) => igra(s, ekipa))
  const spremenjenaKola = new Set(spremembe.flatMap((s) => (s.vrsta === 'srecanje' ? [] : [s.kolo])))
  const cakajoca = stanje.srecanja.filter((s) => s.kolo === null && vidno(s))

  const okno: OknoVrstic = {
    stanje,
    ure,
    spremenjena: new Set(spremembe.flatMap((s) => (s.vrsta === 'srecanje' ? [s.id] : []))),
    urejano: urejanoSrecanje?.id ?? null,
    zadnje,
    urejevalnik: urejevalnik?.vrsta === 'srecanje' && urejanoSrecanje && (
      <UrejevalnikSrecanja srecanje={urejanoSrecanje} stanje={stanje} ure={ure} osnutek={urejevalnik.osnutek}
        naSpremembo={(osnutek) => nastaviUrejevalnik({ ...urejevalnik, osnutek })}
        naPotrdi={() => potrdiSrecanje(urejevalnik.id, urejevalnik.osnutek)} naPreklici={zapriUrejevalnik} />
    ),
    naPrestavi: odpriSrecanje,
    naPokazi: (s) => pokazi(stanje, s.id),
  }

  const razpored = (
    <>
      <div className="termini__uvod-vrsta">
        <p className="termini__uvod">
          Ob srečanju klikni <b>Prestavi</b>, če se ne bo igralo na dan svojega kola.
          <span className="termini__samo-namizje">
            {' '}Datum celega kola spremeniš z <b>Datum kola</b>. Nič ni shranjeno, dokler ne klikneš <b>Shrani</b>.
          </span>
        </p>
        <Namig clanek="termini-kol" />
      </div>

      <div className="termini__orodja">
        <label className="termini__polje termini__filter">
          <span className="oznaka-polja">Pokaži ekipo</span>
          <select value={ekipa} onChange={(d) => nastaviEkipo(d.target.value)}>
            <option value="">Vse ekipe</option>
            {ekipeVnosov(stanje.srecanja).map((e) => <option key={e} value={e}>{e}</option>)}
          </select>
        </label>
        <button type="button" aria-pressed={samoPrestavljena}
          className={'izbirnik__gumb izbirnik__gumb--polje' + (samoPrestavljena ? ' izbirnik__gumb--aktiven' : '')}
          onClick={() => nastaviSamoPrestavljena(!samoPrestavljena)}>
          <span className="termini__samo-namizje">Samo </span>
          prestavljena ({stanje.srecanja.filter(jePrestavljeno).length})
        </button>
        <button type="button" className="gumb termini__vsa-gumb" data-gumb="vsa" onClick={odpriVsa}>
          Datumi vseh kol …
        </button>
      </div>
      {ekipa !== '' && (
        <p className="termini__mono termini__povzetek">
          {ekipa} · {ekipinih.length} {srecanjTekst(ekipinih.length)} · prestavljenih{' '}
          {ekipinih.filter(jePrestavljeno).length}
        </p>
      )}

      <div className="termini__seznam">
        {odigrana.length > 0 && (
          <div className="termini__odigrana">
            <span>
              <span className="termini__odigrana-naslov">{odigranaKolaTekst(odigrana.map((k) => k.kolo))}</span>
              <span className="termini__odigrana-pod">{povzetekOdigranih(stanje, odigrana.map((k) => k.kolo))}</span>
            </span>
            <button type="button" className="gumb gumb--majhen" aria-expanded={pokaziOdigrana}
              aria-label={`${pokaziOdigrana ? 'Skrij' : 'Pokaži'} odigrana kola`} onClick={preklopiOdigrana}>
              {pokaziOdigrana ? 'Skrij' : 'Pokaži'}
            </button>
          </div>
        )}
        {stanje.kola.map((k) => {
          const odigrano = odigrana.includes(k)
          if (odigrano && !pokaziOdigrana) return null
          const vKolu = stanje.srecanja.filter((s) => s.kolo === k.kolo && vidno(s))
          const odsla = stanje.srecanja.filter((s) => s.izvirnoKolo === k.kolo && s.kolo !== k.kolo && vidno(s))
          const urejano = urejevalnik?.vrsta === 'kolo' && urejevalnik.kolo === k.kolo
          if (samoPrestavljena && !urejano && zadnjeKolo !== k.kolo && vKolu.length + odsla.length === 0) return null
          return (
            <KoloTerminov key={k.kolo} kolo={k} prej={najdiKolo(zacetno, k.kolo)}
              spremenjeno={spremenjenaKola.has(k.kolo)} odigrano={odigrano} naslednje={k.kolo === naslednje}
              ritem={ritem} srecanja={vKolu} odsla={odsla} okno={okno}
              praznoBesedilo={ekipa && stanje.srecanja.some((s) => s.kolo === k.kolo)
                ? `${ekipa} v tem kolu ne igra.` : 'V tem kolu ni srečanj.'}
              naDatum={() => odpriKolo(k.kolo)}
              urejevalnikKola={urejano && (
                <UrejevalnikKola kolo={k.kolo} stanje={stanje} ure={ure} ritem={ritem} osnutek={urejevalnik.osnutek}
                  naSpremembo={(osnutek) => nastaviUrejevalnik({ ...urejevalnik, osnutek })}
                  naPotrdi={() => potrdiKolo(k.kolo, urejevalnik.osnutek)} naPreklici={zapriUrejevalnik}
                  naOdstrani={() => odstrani(k.kolo)} />
              )} />
          )
        })}
        {cakajoca.length > 0 && <CakajocaSrecanja srecanja={cakajoca} okno={okno} />}
      </div>

      {urejevalnik?.vrsta === 'novo' ? (
        <UrejevalnikKola novo kolo={stevilkaNovegaKola(stanje)} stanje={stanje} ure={ure} ritem={ritem}
          osnutek={urejevalnik.osnutek}
          naSpremembo={(osnutek) => nastaviUrejevalnik({ ...urejevalnik, osnutek })}
          naPotrdi={() => potrdiNovo(urejevalnik.osnutek)} naPreklici={zapriUrejevalnik} />
      ) : (
        <button type="button" className="gumb termini__dodaj" data-gumb="novo" onClick={odpriNovo}>
          + Dodaj kolo
        </button>
      )}
    </>
  )

  return (
    <>
      <div ref={koren} className="termini" inert={shranjevanje.isPending}>
        {vsa ? (
          <DatumiVsehKol stanje={stanje} ure={ure} naslednje={naslednje} osnutek={vsa.osnutek}
            naSpremembo={(osnutek) => nastaviVsa({ ...vsa, osnutek })} naUporabi={uporabiVsa}
            naZbrisi={() => uporabiVsa(pobrisiDatume(stanje))} naNazaj={zapriVsa} />
        ) : razpored}

        <div className="termini__noga">
          {pregledOdprt && n > 0 && (
            <SeznamSprememb spremembe={spremembe} onemogoceno={nepotrjeno} naRazveljavi={razveljaviSpremembo} />
          )}
          <SporociloNapake napaka={shranjevanje.error} />
          <div className="termini__noga-vrsta">
            <span className="termini__noga-stanje" role="status">
              {nepotrjeno ? (
                <span className="termini__noga-opozorilo">Najprej potrdi ali prekliči odprti vnos</span>
              ) : n > 0 ? (
                <button type="button" className="termini__pregled-gumb" data-gumb="pregled"
                  aria-expanded={pregledOdprt} onClick={() => nastaviPregledOdprt(!pregledOdprt)}>
                  {neshranjenoTekst(n)} · {pregledOdprt ? 'skrij' : 'preglej'}
                </button>
              ) : 'Ni neshranjenih sprememb'}
            </span>
            <div className="termini__noga-gumbi">
              <button type="button" className="gumb" data-gumb="preklici" onClick={poskusiZapreti}>Prekliči</button>
              <button type="button" className="gumb gumb--glavni"
                disabled={n === 0 || nepotrjeno || shranjevanje.isPending} onClick={() => shranjevanje.mutate()}>
                {shranjevanje.isPending ? 'Shranjujem …' : n > 0 ? `Shrani (${n})` : 'Shrani'}
              </button>
            </div>
          </div>
        </div>
      </div>
      {vprasanjeOdprto && (
        <PotrditvenoOkno naslov="Zavrzi spremembe?"
          sporocilo={n > 0
            ? `${neshranjenoTekst(n)}. Če okno zapreš, se ${sklon(n, 'izgubi', 'izgubita', 'izgubijo', 'izgubi')}.`
            : 'Odprti vnos ni potrjen. Če okno zapreš, se izgubi.'}
          besedaPotrditve="Zavrzi in zapri" onPotrdi={onZapri} onZapri={() => nastaviVprasanjeOdprto(false)} />
      )}
    </>
  )
}

/* Gumb, s katerim je bil urejevalnik odprt; nanj se ob zaprtju vrne fokus. */
function gumbUrejevalnika(u: Urejevalnik): string {
  if (u.vrsta === 'novo') return '[data-gumb="novo"]'
  return `[data-gumb="${u.vrsta === 'kolo' ? `kolo-${u.kolo}` : `srecanje-${u.id}`}"]`
}

function osnutekKola(stanje: StanjeTerminov, kolo: number, ure: string[] | null): OsnutekKola {
  const k = najdiKolo(stanje, kolo)
  return {
    datum: k?.datum ?? '',
    ura: k?.ura ?? '',
    /* Krog brez srečanj polja nima. Kolo brez datuma ure izgubi, zato mu ob novem
       datumu ponudimo ure iz pravil lige. */
    ureKrogov: (ure ?? []).map((u, krog) => {
      const ura = uraKroga(stanje, kolo, krog)
      return ura === null ? null : ura || (k?.datum ? '' : u)
    }),
    zamakni: false,
  }
}

/* »3. 10. – 17. 10. · 9 srečanj« pod naslovom zloženih kol. */
function povzetekOdigranih(stanje: StanjeTerminov, kola: number[]): string {
  const datumi = kola.map((k) => najdiKolo(stanje, k)?.datum ?? '').filter(Boolean).sort()
  const srecanj = stanje.srecanja.filter((s) => s.kolo !== null && kola.includes(s.kolo)).length
  const obdobje = datumi.length === 0 ? ''
    : datumi.length === 1 ? kratkoDatum(datumi[0])
      : `${kratkoDatum(datumi[0])} – ${kratkoDatum(datumi[datumi.length - 1])}`
  return [obdobje, `${srecanj} ${srecanjTekst(srecanj)}`].filter(Boolean).join(' · ')
}
