/* Globalna lestvica igralcev po Turnirko ratingu, z razmerjem
   zmag in porazov prek vseh dogodkov. Vidna vsem (tudi gostom).

   Na telefonu je vrstica DRUGO drevo in ne ožja tabela: sedem stolpcev se je
   pri 390 px ali odrezalo ali prelomilo. Tu je vrstica mreža treh stolpcev -
   mesto, ime z mono vrstico »klub · Z–P · gibanje« in rating kot največja
   številka ob desnem robu. Stolpec »Δ 30 dni« odpade, ker isto pove gibanje.

   Nad seznamom je ena sama vrstica krmil (gumb »Filtriraj« in izbor
   razvrstitve), iskanje pa je na telefonu preklopnik ob naslovu strani. Pasova
   segmentiranih gumbov (spol, tekmovalci/rekreativci) sta odšla v okno z
   merili: nad tabelo sta bila dve vrsti krmil, preden je gledalec prišel do
   prvega imena.

   SPOL NI FILTER, AMPAK IZBIRA LESTVICE: med moškimi in ženskami ni niti ene
   obračunane tekme (0 od 91.741), zato sta skali neprimerljivi in skupno mesto
   ne pomeni ničesar. V oknu je zato izbira natanko ene možnosti (IzbiraEne) —
   odznačiti se je ne da in »Počisti« je ne odnese —, izbrana lestvica pa
   stoji ob naslovu, ker med žetoni filtrov ni. Privzeto se odpre lestvica
   gledalčevega spola, če je gledalec na njej; sicer moška (večja).

   KATEGORIJA JE PRAV TAKO IZBIRA ENE in ne filter z več kljukicami, ker so
   starostne kategorije VGNEZDENE, ne izključujoče: med člani so vsi
   tekmovalci ne glede na starost, med U21 vsi razen članov, med U19 vsi
   razen članov in U21 … Postavka bi imela v skupini več
   vrednosti hkrati, tega pa SkupinaFiltra namenoma ne pozna. Privzeti so
   člani, torej vsi razen rekreativcev. Rekreativci so svoja kategorija ne
   glede na starost in izbrani so SAMO oni — dober rekreativec ne sme med
   mladinci prehiteti nekoliko slabšega igralca, ki hodi na turnirje NTZS.
   Izbrana kategorija stoji ob naslovu, tako kot spol. Filter je klub.

   Iskanje po imenu ni skupina filtra, ampak zoži seznam PRED njim — števci ob
   merilih so tako vedno števci tega, kar gledalec vidi. Iskanje mest NE
   oštevilči znova (igralec, ki se poišče, mora videti svoje mesto) in teče
   samo po izbrani lestvici, zato pod seznamom stoji, kje so zadetki z drugih
   lestvic in zakaj koga sploh ni na nobeni. */
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { igralciApi, statistikaApi } from '../api/zahteve'
import type { LestvicaIgralcaDto, Spol, StarostniPas } from '../api/tipi'
import {
  IzbiraEne,
  KrmilaSeznama,
  useFiltri,
  type Razvrstitev,
  type SkupinaFiltra,
} from '../komponente/Filtri'
import { IskalnikSeznama, IskanjeTelefona } from '../komponente/IskanjeSeznama'
import { NapakaPoizvedbe } from '../komponente/NapakaPoizvedbe'
import { useAvtentikacija } from '../avtentikacija/AvtentikacijaKontekst'
import { besedeIskanja, ustrezaBesedam } from '../pomozno/iskanje'
import { kratekKlub } from '../pomozno/oblikovanje'
import { useNaslovStrani } from '../pomozno/naslovStrani'
import { useTelefon } from '../pomozno/telefon'

/* Vrstica lestvice z mestom. Mesto se pripne PRED filtriranjem — a samo zato,
   ker je vrstni red strežnika (v njem odločajo tudi izenačenja po zmagah in
   abecedi) in ga potrebujeta merilo »Rating« ter izenačenje pri drugih
   merilih. Gledalcu se ne izpiše: prikazani seznam se oštevilči znova (glej
   prikazani). */
interface Vrstica {
  igralec: LestvicaIgralcaDto
  mesto: number
}

const ISKANJE_PO = 'po imenu ali klubu'

/* Koliko zadetkov z drugih lestvic (in brez lestvice) se izpiše pod seznamom. */
const NAJVEC_DRUGJE = 6

const OZNAKE_SPOLA: Record<Spol, string> = { MOSKI: 'Moški', ZENSKI: 'Ženske' }

type Kategorija = 'CLANI' | 'U21' | 'U19' | 'U17' | 'U15' | 'U13' | 'U11' | 'REKREATIVCI'

/* Vrstni red v oknu: od najširše (privzete) kategorije navzdol, rekreativci
   na koncu, ker niso starost, ampak svoja lestvica. */
const KATEGORIJE: Kategorija[] = ['CLANI', 'U21', 'U19', 'U17', 'U15', 'U13', 'U11', 'REKREATIVCI']

const OZNAKE_KATEGORIJ: Record<Kategorija, string> = {
  CLANI: 'Člani',
  U21: 'U21',
  U19: 'U19',
  U17: 'U17',
  U15: 'U15',
  U13: 'U13',
  U11: 'U11',
  REKREATIVCI: 'Rekreativci',
}

/* Mladinski pasovi od najmlajšega navzgor: pas zajame vse do svojega mesta. */
const MLADINSKI_PASOVI: StarostniPas[] = ['U11', 'U13', 'U15', 'U17', 'U19', 'U21']

const SKUPINE: SkupinaFiltra<Vrstica>[] = [
  { kljuc: 'klub', oznaka: 'Klub', vrednost: ({ igralec }) => igralec.klub },
]

/* Ali igralec sodi v kategorijo. Starost je starostni pas, ki ga izpelje
   strežnik (isti kot pri prijavah na dogodek) — datuma rojstva vmesnik nima in
   ga tudi ne sme imeti, ker je osebni podatek. Pas je NAJOŽJI, ki mu igralec
   ustreza, zato U19 zajame U11 … U19 (isto kot filter prijav). Med člani so
   vsi tekmovalci, tudi veterani in igralci brez letnice; v mladinsko
   kategorijo pa igralca brez letnice ne uvrstimo, ker ne vemo, da sodi vanjo.
   Rekreativec je samo med rekreativci (glej uvod). */
function vKategoriji(igralec: LestvicaIgralcaDto, kategorija: Kategorija): boolean {
  if (kategorija === 'REKREATIVCI') return igralec.rekreativec
  if (igralec.rekreativec) return false
  if (kategorija === 'CLANI') return true
  const pas = igralec.starostniPas
  if (pas === null) return false
  const mesto = MLADINSKI_PASOVI.indexOf(pas)
  return mesto !== -1 && mesto <= MLADINSKI_PASOVI.indexOf(kategorija)
}

/* Brez šumnikov in po besedah, kot vsi iskalniki (pomozno/iskanje): »belavic«
   najde Belavić, »novak ana« Ano Novak. */
function ustrezaIskanju(igralec: LestvicaIgralcaDto, iskanje: string): boolean {
  return ustrezaBesedam(`${igralec.polnoIme} ${igralec.klub ?? ''}`, besedeIskanja(iskanje))
}

/* Ista presoja kot skupina »klub« v useFiltri - potrebna je zunaj nje, ker
   števci kategorije tečejo pred filtrom (glej moznostiKategorije). */
function ustrezaKlubom(igralec: LestvicaIgralcaDto, klubi: string[] | undefined): boolean {
  return !klubi || klubi.length === 0 || (igralec.klub !== null && klubi.includes(igralec.klub))
}

const RAZVRSTITVE: Razvrstitev<Vrstica>[] = [
  /* Rating je vrstni red strežnika (mesto), ne ponovljena primerjava: tam
     odloča tudi izenačenje po zmagah in abecedi. */
  { kljuc: 'rating', oznaka: 'Rating', primerjaj: (a, b) => a.mesto - b.mesto },
  {
    kljuc: 'uspesnost',
    oznaka: 'Uspešnost',
    primerjaj: (a, b) => uspesnost(b.igralec) - uspesnost(a.igralec) || a.mesto - b.mesto,
  },
  {
    kljuc: 'odigrane',
    oznaka: 'Odigrane',
    primerjaj: (a, b) => b.igralec.odigrane - a.igralec.odigrane || a.mesto - b.mesto,
  },
]

export function LestvicaStran() {
  useNaslovStrani('Lestvica igralcev')
  const lestvica = useQuery({ queryKey: ['lestvica'], queryFn: statistikaApi.lestvica })
  const { mojIdIgralec } = useAvtentikacija()
  const jeTelefon = useTelefon()
  const [iskanje, nastaviIskanje] = useState('')
  const [spol, nastaviSpol] = useState<Spol | null>(null)
  const [kategorija, nastaviKategorijo] = useState<Kategorija>('CLANI')

  /* Koliko igralcev je na kateri lestvici - za privzetek in za to, ali je
     izbira spola sploh smiselna. Igralec brez spola (v bazi je obvezen, a tip
     dopušča null) ne pripada nobeni od obeh lestvic in se ne šteje nikjer. */
  const steviloNaLestvici = useMemo(() => {
    const stevci: Record<Spol, number> = { MOSKI: 0, ZENSKI: 0 }
    for (const v of lestvica.data ?? []) {
      if (v.spol !== null) stevci[v.spol]++
    }
    return stevci
  }, [lestvica.data])

  /* Privzeti spol: gledalčev, če je na lestvici; sicer moška (večja), razen
     kadar moških na lestvici ni. Izbira ene od dveh lestvic kot "prve" je
     neizogibna, zato naj bo gledalčeva. */
  const izbraniSpol: Spol = spol
    ?? (lestvica.data ?? []).find((v) => v.idIgralca === mojIdIgralec)?.spol
    ?? (steviloNaLestvici.MOSKI > 0 || steviloNaLestvici.ZENSKI === 0 ? 'MOSKI' : 'ZENSKI')

  /* Igralci ene lestvice. Mesto se pripne TU, ker je mesto na svoji lestvici
     in ne v skupnem seznamu obeh spolov. */
  const izbranaLestvica = useMemo(
    () =>
      (lestvica.data ?? [])
        .filter((v) => v.spol === izbraniSpol)
        .map((igralec, indeks) => ({ igralec, mesto: indeks + 1 })),
    [lestvica.data, izbraniSpol],
  )

  /* Izbrana kategorija. Mesto ostane mesto na lestvici spola - po njem teče
     samo razvrščanje, izpiše se oštevilčenje prikazanega (glej prikazani). */
  const lestvicaKategorije = useMemo(
    () => izbranaLestvica.filter(({ igralec }) => vKategoriji(igralec, kategorija)),
    [izbranaLestvica, kategorija],
  )

  const najdeni = useMemo(
    () => lestvicaKategorije.filter(({ igralec }) => ustrezaIskanju(igralec, iskanje)),
    [lestvicaKategorije, iskanje],
  )

  const filtri = useFiltri(najdeni, SKUPINE, RAZVRSTITVE)

  /* Števci v oknu so navzkrižni kot pri skupinah filtra: kategorija šteje ob
     izbranem spolu, iskanju in klubih, spol pa ob izbrani kategoriji. Brez
     tega bi okno ob »Člani 1180« pod spolom kazalo »Moški 1250« (z
     rekreativci) in številki bi si nasprotovali. Kategorija brez zadetkov
     odpade, razen izbrane - ta mora ostati vidna, da se jo da zamenjati. */
  const izbraniKlubi = filtri.izbor.klub
  const moznostiKategorije = useMemo(() => {
    const vSeznamu = izbranaLestvica.filter(
      ({ igralec }) => ustrezaIskanju(igralec, iskanje) && ustrezaKlubom(igralec, izbraniKlubi),
    )
    return KATEGORIJE.map((k) => ({
      vrednost: k,
      napis: OZNAKE_KATEGORIJ[k],
      stevec: vSeznamu.filter(({ igralec }) => vKategoriji(igralec, k)).length,
    })).filter((m) => m.stevec > 0 || m.vrednost === kategorija)
  }, [izbranaLestvica, iskanje, izbraniKlubi, kategorija])

  /* Izbira kategorije je smiselna, kadar lestvica spola pozna kaj drugega kot
     člane - merilo je cela lestvica, ne zožena (isto kot pri skupinah). */
  const imaKategorije = useMemo(
    () =>
      KATEGORIJE.some(
        (k) => k !== 'CLANI' && izbranaLestvica.some(({ igralec }) => vKategoriji(igralec, k)),
      ),
    [izbranaLestvica],
  )

  const steviloVKategoriji = useMemo(() => {
    const stevci: Record<Spol, number> = { MOSKI: 0, ZENSKI: 0 }
    for (const v of lestvica.data ?? []) {
      if (v.spol !== null && vKategoriji(v, kategorija)) stevci[v.spol]++
    }
    return stevci
  }, [lestvica.data, kategorija])

  /* Številka je mesto v tem, kar gledalec gleda: na izbrani lestvici (spol in
     kategorija), ob izbranem filtru (klub) in po izbrani razvrstitvi. Filter
     »U19«, ki se je začel pri 35., je bral kot izsek sredine lestvice — koliko
     mladincev je pred tem igralcem, je bilo treba šteti na roke; »4. po
     uspešnosti« pa ni »4. po ratingu«.

     ISKANJE pa ne oštevilči znova: vrstico le poišče. Prej je bil vsak najdeni
     igralec »1.« in svojega mesta ni izvedel, čeprav je prav po to prišel.
     Zato se mesta štejejo na seznamu brez iskanja. Globalno mesto ostane v
     vrstici (Vrstica), ker po njem teče razvrščanje. */
  const ustrezaFiltrom = filtri.ustreza
  const mestaBrezIskanja = useMemo(() => {
    const merilo = RAZVRSTITVE.find((r) => r.kljuc === filtri.razvrstitev)
    const vrsta = lestvicaKategorije.filter((v) => ustrezaFiltrom(v))
    if (merilo) vrsta.sort(merilo.primerjaj)
    return new Map(vrsta.map(({ igralec }, indeks) => [igralec.idIgralca, indeks + 1]))
  }, [lestvicaKategorije, ustrezaFiltrom, filtri.razvrstitev])
  const prikazani = useMemo(
    () =>
      filtri.prikazani.map(({ igralec }) => ({
        igralec,
        mesto: mestaBrezIskanja.get(igralec.idIgralca) ?? 0,
      })),
    [filtri.prikazani, mestaBrezIskanja],
  )

  /* Iskanje teče po izbrani lestvici. Igralka na moški, rekreativec med člani
     ali kdo izven izbrane kategorije bi dobil »ni zadetkov« in sklepal, da ga
     ni — zato pod seznamom stoji, na kateri lestvici je, z mestom na njej in
     gumbom, ki jo odpre. Mesto je po ratingu (vrstni red strežnika). */
  const drugje = useMemo(() => {
    const vse = lestvica.data ?? []
    if (besedeIskanja(iskanje).length === 0) return []
    const vIzbrani = new Set(lestvicaKategorije.map(({ igralec }) => igralec.idIgralca))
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
  }, [lestvica.data, lestvicaKategorije, iskanje])

  /* Koga ni na NOBENI lestvici: še nima ratinga ali pa 18 mesecev ni igral.
     Šifrant igralcev (javni zapis) se naloži šele, ko iskanje nikjer nič ne
     najde — sicer ga ta stran ne potrebuje. */
  const nikjer = najdeni.length === 0 && drugje.length === 0 && besedeIskanja(iskanje).length > 0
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

  /* Obseg izbrane lestvice: spol IN kategorija. Kategorija je izbira kot
     spol (glej uvod), zato "vseh" ni cela lestvica spola - ob U19 bi se
     "prikazanih 230 od 1180" bralo kot filter, ki ga med žetoni ni. */
  const naLestviciSpola = izbranaLestvica.length
  const vseh = lestvicaKategorije.length
  const klubov = useMemo(
    () =>
      new Set(lestvicaKategorije.map(({ igralec }) => igralec.klub).filter((v) => v !== null))
        .size,
    [lestvicaKategorije],
  )

  /* Ali gledalec gleda izsek ali celo lestvico. Od tega je odvisen števec ob
     naslovu: dokler ni zoženo, je "Prikazanih 1703 od 1703" prazna poved in
     namesto nje pove obseg lestvice (igralci, klubi). Merilo je isto na obeh
     širinah. Spol in kategorija se ne štejeta: sta izbira lestvice in ne izsek
     iz nje. */
  const zozeno = filtri.steviloIzbranih > 0 || iskanje.trim() !== ''

  const sklon = izbraniSpol === 'ZENSKI' ? sklonIgralk : sklonIgralcev

  /* Izbrana lestvica stoji ob naslovu in ne med žetoni: žeton se da
     odstraniti, lestvica pa je vedno natanko ena. Kategorija se izpiše tudi,
     kadar je privzeta - »Člani« pove, da rekreativcev v seznamu ni.
     Na telefonu število klubov odpade — ob spolu se je števec pri 375 px
     odrezal sredi besede. Iz istega razloga tam kategorija ni v števcu, ampak
     je naslov seznama (glej izris za telefon), izsek pa je »110 od 121« brez
     »prikazanih« (kot na seznamih turnirjev in lig): »Moški · Rekreativci ·
     prikazanih 110 od 121« je 320 px, ob naslovu pa jih je 230. */
  const stevecLestvice = jeTelefon
    ? `${OZNAKE_SPOLA[izbraniSpol]} · ` +
      (zozeno ? `${prikazani.length} od ${vseh}` : `${vseh} ${sklon(vseh)}`)
    : `${OZNAKE_SPOLA[izbraniSpol]} · ${OZNAKE_KATEGORIJ[kategorija]} · ` +
      (zozeno
        ? `prikazanih ${prikazani.length} od ${vseh}`
        : `${vseh} ${sklon(vseh)} · ${klubov} ${sklonKlubov(klubov)}`)

  /* Obe lestvici morata obstajati, sicer ni česa izbirati (isto pravilo kot
     skupina filtra z eno samo vrednostjo). */
  const izbiraSpola =
    steviloNaLestvici.MOSKI > 0 && steviloNaLestvici.ZENSKI > 0 ? (
      <IzbiraEne
        oznaka="Spol"
        moznosti={(['MOSKI', 'ZENSKI'] as Spol[]).map((v) => ({
          vrednost: v,
          napis: OZNAKE_SPOLA[v],
          stevec: steviloVKategoriji[v],
        }))}
        izbrana={izbraniSpol}
        naIzbiro={(v) => nastaviSpol(v as Spol)}
      />
    ) : null

  /* Izbrana kategorija, ki ni privzeta, ohrani izbiro vidno tudi takrat, ko
     je lestvica drugega spola nima - sicer se iz prazne kategorije ne bi dalo
     vrniti. */
  const izbiraKategorije =
    imaKategorije || kategorija !== 'CLANI' ? (
      <IzbiraEne
        oznaka="Kategorija"
        moznosti={moznostiKategorije}
        izbrana={kategorija}
        naIzbiro={(v) => nastaviKategorijo(v as Kategorija)}
      />
    ) : null

  const krmila = (
    <KrmilaSeznama
      stanje={filtri}
      razvrstitve={RAZVRSTITVE}
      naslovOkna="Lestvica"
      imeZadetkov={sklon}
      vOknu={
        izbiraSpola || izbiraKategorije ? (
          <>
            {izbiraSpola}
            {izbiraKategorije}
          </>
        ) : undefined
      }
    />
  )

  const opisTabele =
    `Lestvica igralcev po Turnirko ratingu — ${OZNAKE_SPOLA[izbraniSpol]}, ` +
    OZNAKE_KATEGORIJ[kategorija] +
    (filtri.zetoni.length > 0
      ? `; izbrano: ${filtri.zetoni.map((z) => `${z.oznaka} ${z.napis}`).join(', ')}`
      : '')

  /* Stanja, ki jih rišemo enako na obeh širinah. */
  const stanje = (
    <>
      <NapakaPoizvedbe poizvedba={lestvica} kaj="lestvice" />
      {lestvica.isPending && <p className="obvestilo">Nalaganje …</p>}

      {lestvica.data && lestvica.data.length === 0 && (
        <p className="obvestilo">Še ni igralcev.</p>
      )}

      {naLestviciSpola > 0 && prikazani.length === 0 && (
        <p className="obvestilo">
          {vseh === 0 ? (
            <>
              V kategoriji {OZNAKE_KATEGORIJ[kategorija]} ni {sklon(0)}.{' '}
              {kategorija !== 'CLANI' && (
                <button
                  type="button"
                  className="povezava-gumb"
                  onClick={() => nastaviKategorijo('CLANI')}
                >
                  Pokaži člane
                </button>
              )}
            </>
          ) : najdeni.length === 0 ? (
            drugje.length > 0 ? (
              'Na tej lestvici ni zadetkov.'
            ) : brezLestvice.length > 0 ? (
              'Na lestvici ni zadetkov.'
            ) : sifrant.isFetching ? (
              'Iščem …'
            ) : (
              'Iskanju ne ustreza noben igralec.'
            )
          ) : (
            <>
              Izbranim merilom ne ustreza noben igralec.{' '}
              <button type="button" className="povezava-gumb" onClick={filtri.pocisti}>
                Počisti filtre
              </button>
            </>
          )}
        </p>
      )}
    </>
  )

  /* Pod seznamom: zadetki iskanja z drugih lestvic (z mestom na njej in
     gumbom, ki jo odpre) in igralci, ki jih ni na nobeni lestvici (z
     razlogom). Isto na obeh širinah. */
  const namigIskanja = (drugje.length > 0 || brezLestvice.length > 0) && (
    <div className="lestvica-namig">
      {drugje.length > 0 && (
        <>
          <h3 className="podnaslov-sekcije">
            {prikazani.length > 0 ? 'Tudi na drugih lestvicah' : 'Najdeno na drugih lestvicah'}
          </h3>
          <ul className="lestvica-namig__seznam">
            {drugje.map(({ igralec, spol: s, kategorija: k, mesto }) => (
              <li key={igralec.idIgralca} className="lestvica-namig__vrstica">
                <span className="lestvica-namig__besedilo">
                  <Link to={`/igralci/${igralec.idIgralca}/profil`} className="lestvica-namig__ime">
                    {igralec.polnoIme}
                  </Link>
                  <span className="lestvica-namig__meta">
                    {OZNAKE_SPOLA[s]} · {OZNAKE_KATEGORIJ[k]} · {mesto}.{' '}mesto
                  </span>
                </span>
                <button
                  type="button"
                  className="gumb gumb--majhen"
                  onClick={() => {
                    nastaviSpol(s)
                    nastaviKategorijo(k)
                  }}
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

  if (jeTelefon) {
    return (
      <section className="stran-mobi--lestvica">
        <div>
          <div className="naslov-mobi__vrsta naslov-mobi__vrsta--iskanje">
            <h1 className="naslov-mobi naslov-mobi--seznam">Lestvica</h1>
            <IskanjeTelefona iskanje={iskanje} naIskanje={nastaviIskanje} poCem={ISKANJE_PO} />
          </div>

          {naLestviciSpola > 0 && krmila}
        </div>

        <div>
          {/* Brez črte: krmila tik nad naslovom sodijo k istemu seznamu.
              Naslov je izbrana kategorija: »Lestvica« stoji že v h1 tik nad
              njim, kategorija pa v števcu ob spolu ni imela prostora. */}
          <div className="naslovna-mobi naslovna-mobi--brez-crte">
            <h2>{OZNAKE_KATEGORIJ[kategorija]}</h2>
            {lestvica.data && (
              <span className="naslovna-mobi__stevec naslovna-mobi__stevec--drobno">
                {stevecLestvice}
              </span>
            )}
          </div>

          {stanje}

          {prikazani.length > 0 && (
            <div className="lestvica-mobi lestvica-mobi--globalna">
              {prikazani.map(({ igralec, mesto }) => (
                <VrsticaLestviceMobi
                  key={igralec.idIgralca}
                  igralec={igralec}
                  mesto={mesto}
                  jaz={igralec.idIgralca === mojIdIgralec}
                />
              ))}
            </div>
          )}

          {namigIskanja}
        {prikazani.length > 0 && (
          <p className="lestvica__razlaga">
            <Link to="/o-ratingu">Kako se računa rating in kdo je na lestvici →</Link>
          </p>
        )}
        </div>
      </section>
    )
  }

  return (
    <section>
      {/* Glave strani (nadnaslov, naslov, uvod) ni: kje smo, pove navigacija.
          Iskanje in števci tudi ne stojijo več v svojem pasu nad seznamom:
          zavzeli so 380 px stolpca in prvo vrstico razvrstitve potisnili
          nizko, čeprav sta oba krmilo TE tabele. Zdaj sta v njeni naslovni
          vrstici — iskalnik skrajno desno in pod njim števec, isti par kot v
          seznamu prijav (DogodekStran). */}
      <div>
        <div className="naslovna-vrstica naslovna-vrstica--brez-crte">
          <h2>Lestvica</h2>
          <div className="naslovna-vrstica__desno naslovna-vrstica__desno--iskanje">
            <IskalnikSeznama
              iskanje={iskanje}
              naIskanje={nastaviIskanje}
              poCem={ISKANJE_PO}
              stevec={lestvica.data ? stevecLestvice : null}
            />
          </div>
        </div>

        {naLestviciSpola > 0 && krmila}

        {stanje}

        {prikazani.length > 0 && (
          <div className="tabela-ovoj lestvica-ovoj">
            <table className="tabela lestvica--globalna">
              <caption className="samo-za-bralnik">{opisTabele}</caption>
              {/* Fiksne širine stolpcev: dolgo ime in dolg klub se odrežeta,
                  namesto da bi prelomila vrstico ali potisnila številke. */}
              <colgroup>
                <col className="lestvica__stolpec--mesto" />
                <col className="lestvica__stolpec--gibanje" />
                <col className="lestvica__stolpec--igralec" />
                <col className="lestvica__stolpec--klub" />
                <col className="lestvica__stolpec--izid" />
                <col className="lestvica__stolpec--rating" />
                <col className="lestvica__stolpec--delta" />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col" className="lestvica__mesto">#</th>
                  <th scope="col" className="lestvica__gibanje">Gib.</th>
                  <th scope="col">Igralec</th>
                  <th scope="col">Klub</th>
                  <th scope="col" className="lestvica__stevilka lestvica__izid-glava">
                    Z – P
                  </th>
                  <th scope="col" className="lestvica__rating">Rating</th>
                  <th scope="col" className="lestvica__delta">Δ 30 dni</th>
                </tr>
              </thead>
              <tbody>
                {prikazani.map(({ igralec, mesto }) => {
                  const gib = gibanje(igralec.premik)
                  const delta = spremembaRatinga(igralec.spremembaRatinga)
                  return (
                    <tr
                      key={igralec.idIgralca}
                      className={
                        igralec.idIgralca === mojIdIgralec ? 'lestvica__vrstica--jaz' : undefined
                      }
                    >
                      {/* Prva tri mesta so modra - edini poudarek v stolpcu mest. */}
                      <td
                        className={
                          'lestvica__mesto' + (mesto <= 3 ? ' lestvica__mesto--vrh' : '')
                        }
                      >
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
                      {/* Zmage in porazi nista dve številki eno za drugo,
                          ampak stolpca ob ločilu: pomišljaj stoji na isti
                          navpičnici v vseh vrsticah, sicer se "12 – 3" in
                          "9 – 11" zamakneta in stolpca ni več mogoče brati
                          navzdol. */}
                      <td className="lestvica__stevilka">
                        <span className="lestvica__izid">
                          <span className="lestvica__zmage">{igralec.zmage}</span>
                          <span className="lestvica__locilo">–</span>
                          <span className="lestvica__porazi">{igralec.porazi}</span>
                        </span>
                      </td>
                      <td className="lestvica__rating">{igralec.rating ?? '—'}</td>
                      <td className={`lestvica__delta lestvica__delta--${delta.smer}`}>
                        {delta.zapis}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {namigIskanja}
        {prikazani.length > 0 && (
          <p className="lestvica__razlaga">
            <Link to="/o-ratingu">Kako se računa rating in kdo je na lestvici →</Link>
          </p>
        )}
      </div>
    </section>
  )
}

/* Vrstica lestvice na telefonu: mesto, ime s klubom v isti vrsti in rating
   kot največja številka ob desnem robu. Izkupička in premika ni (odločitev
   lastnika, okt 2026): druga mono vrstica je vsako vrstico podvojila po
   višini, gledalec pa na lestvici išče ime in rating — oboje je na namizju
   in v profilu. */
function VrsticaLestviceMobi({
  igralec,
  mesto,
  jaz,
}: {
  igralec: LestvicaIgralcaDto
  mesto: number
  jaz: boolean
}) {
  return (
    <div
      className={
        'lestvica-mobi__vrstica' + (jaz ? ' lestvica-mobi__vrstica--jaz' : '')
      }
    >
      <span
        className={
          'lestvica-mobi__mesto' + (mesto <= 3 ? ' lestvica-mobi__mesto--vrh' : '')
        }
      >
        {mesto}
      </span>
      {/* Ime se nikoli ne odreže, klub pa: kadar ne gre ves, ga odreže
          tropičje, kadar imenu ostane premalo prostora, gre pod ime (pravilo
          je v slog.css). Igralec brez kluba ima samo ime - samotna »—« ob
          imenu bi se brala kot del imena. */}
      <span className="lestvica-mobi__igralec">
        <Link to={`/igralci/${igralec.idIgralca}/profil`} className="lestvica-mobi__ime">
          {igralec.polnoIme}
        </Link>
        {igralec.klub && (
          <span className="lestvica-mobi__klub">{kratekKlub(igralec.klub)}</span>
        )}
      </span>
      <span className="lestvica-mobi__rating">{igralec.rating ?? '—'}</span>
    </div>
  )
}

/* Delež zmag; kdor še ni igral, gre na konec seznama in ne na vrh. */
function uspesnost(igralec: LestvicaIgralcaDto): number {
  return igralec.odigrane > 0 ? igralec.zmage / igralec.odigrane : -1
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

/* Slovnično pravilna oblika besede "igralec" glede na število. */
function sklonIgralcev(n: number): string {
  const ostanek = n % 100
  if (ostanek === 1) return 'igralec'
  if (ostanek === 2) return 'igralca'
  if (ostanek === 3 || ostanek === 4) return 'igralci'
  return 'igralcev'
}

/* Slovnično pravilna oblika besede "klub" glede na število. */
function sklonKlubov(n: number): string {
  const ostanek = n % 100
  if (ostanek === 1) return 'klub'
  if (ostanek === 2) return 'kluba'
  if (ostanek === 3 || ostanek === 4) return 'klubi'
  return 'klubov'
}

/* Isto za žensko lestvico: "400 igralcev" pod naslovom Ženske se bere kot
   napaka v števcu. */
function sklonIgralk(n: number): string {
  const ostanek = n % 100
  if (ostanek === 1) return 'igralka'
  if (ostanek === 2) return 'igralki'
  if (ostanek === 3 || ostanek === 4) return 'igralke'
  return 'igralk'
}
