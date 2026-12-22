/* Pripomoček "Ena na ena": medsebojni izid dveh igralcev prek vseh tekmovanj —
   turnirskih tekem in posamičnih tekem ligaških srečanj (dvojice ne štejejo).
   Predaja design_handoff_ena_na_ena (»Vrv«, december 2026).

   Dve obliki istega podatka:
   - stran /dvoboj (`pokaziZgodovino`): imeni, velik izid in navpična vrv z
     vsemi tekmami, pod njo napoved;
   - sklop na domači strani: vodoravna vrv s ploščico izida, brez izbire
     igralcev — do nje in do tekem vodi povezava na stran.

   Barva pomeni IGRALCA (levi modra, desni zelena) in ne zmage ali poraza.
   Viden vsem, tudi gostom. */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { NapakaStreznika } from '../api/odjemalec'
import { igralciApi, profiliApi, statistikaApi } from '../api/zahteve'
import type { DvobojDto, IgralecDto } from '../api/tipi'
import { useAvtentikacija } from '../avtentikacija/AvtentikacijaKontekst'
import { useSlikeIgralcev } from '../pomozno/profilneSlike'
import { useMedij, useTelefon } from '../pomozno/telefon'
import {
  korakVrvi,
  vseTekme,
  zVerjetnostjo,
} from '../pomozno/vrvDvoboja'
import { IzbirnikIgralca } from './IzbirnikIgralca'
import { NapakaPoizvedbe } from './NapakaPoizvedbe'
import { NapovedPara } from './NapovedPara'
import { SlikaIgralca } from './SlikaIgralca'
import { SporociloNapake } from './SporociloNapake'
import { VrvDvoboja, visinaVrvi } from './VrvDvoboja'

/* Od te širine imata besedili ob vrvi prostor na obeh straneh; pod njo velja
   telefonska oblika. Ista prelomna točka je v slog.css (razdelek 11). */
const POIZVEDBA_SIROKO = '(min-width: 1101px)'

/* Koliko tekem si vrv predstavlja, dokler izida ni: brez rezerviranega
   prostora bi gumb pod njo ob prihodu podatkov skočil. */
const TEKEM_MED_NALAGANJEM = 6

interface Lastnosti {
  /* Cela stran dvoboja; brez tega je pripomoček sklop domače strani. */
  pokaziZgodovino?: boolean
}

export function EnaNaEna({ pokaziZgodovino = false }: Lastnosti) {
  const { uporabnik, nalaganje } = useAvtentikacija()
  const mojId = uporabnik?.idIgralec ?? null
  const siroko = useMedij(POIZVEDBA_SIROKO)
  const jeTelefon = useTelefon()

  const igralci = useQuery({ queryKey: ['igralci'], queryFn: igralciApi.seznam })
  /* Lestvico stran ob sebi večinoma že ima (domača stran, stran lestvice),
     zato je to praviloma zadetek v predpomnilniku in ne nov klic. */
  const lestvica = useQuery({
    queryKey: ['lestvica'],
    queryFn: statistikaApi.lestvica,
    enabled: pokaziZgodovino,
  })

  /* Če sta igralca podana v naslovu (klik "Vseh N tekem" z domače strani
     odpre /dvoboj?prvi=1&drugi=5), začni z njima; sicer odloči žreb. */
  const [iskalniParametri, nastaviParametre] = useSearchParams()
  const [prvi, nastaviPrvega] = useState<number | ''>(() =>
    pokaziZgodovino ? steviloIzParametra(iskalniParametri.get('prvi')) : '',
  )
  const [drugi, nastaviDrugega] = useState<number | ''>(() =>
    pokaziZgodovino ? steviloIzParametra(iskalniParametri.get('drugi')) : '',
  )

  /* Naključni par izbere strežnik, ker samo ta ve, kdo je s kom že igral -
     par brez medsebojne tekme pokaže 0 : 0 in o igralcih ne pove ničesar.

     Žreb teče MIMO TanStack Queryja, v navadnem stanju komponente. Poizvedba
     ne pride v poštev - predpomnjena bi ob vsakem kliku vrnila isti par -
     useMutation pa se pri žrebu ob priklopu zlomi: StrictMode učinke podvoji
     (naročnina → odjava → naročnina), ob odjavi se opazovalec odklopi od
     tekoče mutacije in se nazaj NE pripne. Odgovor tako še pride (par se
     zamenja), stanje opazovalca pa za vedno obtiči na "isPending" in gumb
     ostane onemogočen. Zadene prav VRNITEV na domačo stran, kjer je seznam
     igralcev že v predpomnilniku in žreb steče že v prvem učinku. */
  const [zrebTece, nastaviZrebTece] = useState(false)
  const [napakaZreba, nastaviNapakoZreba] = useState<unknown>(null)
  /* Številka zadnjega žreba: odgovor starejšega (počasna mreža, vmesna
     prijava) para ne sme več zamenjati. */
  const zadnjiZreb = useRef(0)
  /* Prijavljeni igralec brez odigrane tekme gleda naključne pare kot gost. */
  const [brezNasprotnikov, nastaviBrezNasprotnikov] = useState(false)

  /* `za` = igralec, ki ostane prvi; brez njega se zamenja cel par. */
  const izzrebaj = useCallback(async (za: number | null, razen: number | null) => {
    const zreb = ++zadnjiZreb.current
    nastaviZrebTece(true)
    nastaviNapakoZreba(null)
    try {
      const par = await (za === null
        ? statistikaApi.nakljucniPar()
        : statistikaApi.nakljucniNasprotnik(za, razen).catch((napaka: unknown) => {
            if (!(napaka instanceof NapakaStreznika) || napaka.stanje !== 404) throw napaka
            if (zreb === zadnjiZreb.current) nastaviBrezNasprotnikov(true)
            return statistikaApi.nakljucniPar()
          }))
      if (zreb !== zadnjiZreb.current) return
      nastaviPrvega(par.prvi)
      nastaviDrugega(par.drugi)
    } catch (napaka) {
      if (zreb === zadnjiZreb.current) nastaviNapakoZreba(napaka)
    } finally {
      if (zreb === zadnjiZreb.current) nastaviZrebTece(false)
    }
  }, [])

  /* Samodejni žreb ob prihodu. Počaka na stanje prijave, sicer bi igralec za
     hip videl tuja igralca. Zastavica pove, za koga je par že izžreban: seznam
     igralcev se lahko osveži, izbira obiskovalca pa se ob tem ne sme povoziti.
     Prijava ali odjava na isti strani izžreba znova, dokler para ni izbral
     obiskovalec sam ali naslov (`izbranPar`). */
  const izbranPar = useRef(prvi !== '' && drugi !== '')
  const izzrebanoZa = useRef<number | null | undefined>(undefined)
  useEffect(() => {
    if (nalaganje || izbranPar.current || izzrebanoZa.current === mojId) return
    if ((igralci.data?.length ?? 0) < 2) return
    izzrebanoZa.current = mojId
    nastaviBrezNasprotnikov(false)
    // naslov z enim samim igralcem (/dvoboj?prvi=5): nasprotnik zanj
    const izNaslova = prvi !== '' && drugi === '' ? prvi : null
    void izzrebaj(izNaslova ?? mojId, null)
  }, [nalaganje, mojId, igralci.data, prvi, drugi, izzrebaj])

  const veljavniPar = prvi !== '' && drugi !== '' && prvi !== drugi

  /* Naslov sledi paru, da ga je mogoče deliti; replace, ker žreb ni korak v
     zgodovini. Na domači strani naslov ni last pripomočka. */
  useEffect(() => {
    if (!pokaziZgodovino || !veljavniPar) return
    if (
      iskalniParametri.get('prvi') === String(prvi)
      && iskalniParametri.get('drugi') === String(drugi)
    ) {
      return
    }
    nastaviParametre({ prvi: String(prvi), drugi: String(drugi) }, { replace: true })
  }, [pokaziZgodovino, veljavniPar, prvi, drugi, iskalniParametri, nastaviParametre])

  const dvoboj = useQuery({
    queryKey: ['dvoboj', prvi, drugi],
    queryFn: () => statistikaApi.dvoboj(Number(prvi), Number(drugi)),
    enabled: veljavniPar,
  })
  const d = veljavniPar ? dvoboj.data : undefined

  /* Profilni sliki (V56): okvir dobita obe strani, kakor hitro ga ima ena -
     sicer bi se imeni zamaknili; brez slike je v njem obris v barvi igralca.
     Kadar slike nima nobeden, okvirjev ni. */
  const slike = useSlikeIgralcev([prvi === '' ? null : prvi, drugi === '' ? null : drugi])
  const zSlikama = slike.size > 0
  const slikaZa = (id: number | '') =>
    zSlikama && (
      <SlikaIgralca zgostitev={slike.get(Number(id)) ?? null} velikost="VELIKA" razred="enanaena__slika" />
    )

  /* Mesto na lestvici SVOJEGA spola, kot na strani Lestvica: skupno mesto
     moških in žensk ne pomeni ničesar. */
  const mesta = useMemo(() => {
    const zemljevid = new Map<number, number>()
    const poSpolu = new Map<string | null, number>()
    for (const v of lestvica.data ?? []) {
      const mesto = (poSpolu.get(v.spol) ?? 0) + 1
      poSpolu.set(v.spol, mesto)
      zemljevid.set(v.idIgralca, mesto)
    }
    return zemljevid
  }, [lestvica.data])

  const premalo = (igralci.data?.length ?? 0) < 2
  // Anonimizirani (GDPR) nimajo profila ne dvoboja: v izbirniku jih ni.
  const seznam = useMemo(() => (igralci.data ?? []).filter((i) => !i.anonimiziran), [igralci.data])
  const igralecPrvi = seznam.find((i) => i.id === prvi)
  const igralecDrugi = seznam.find((i) => i.id === drugi)

  /* Prijavljeni igralec menja samo nasprotnika, gost cel par. */
  const samoNasprotnik = mojId !== null && !brezNasprotnikov
  const gumbZreba = (
    <button
      type="button"
      className="enanaena__gumb enanaena__zreb"
      onClick={() => {
        izbranPar.current = true
        void izzrebaj(
          samoNasprotnik ? (prvi === '' ? mojId : prvi) : null,
          drugi === '' ? null : drugi,
        )
      }}
      disabled={premalo || zrebTece || nalaganje}
    >
      {samoNasprotnik ? 'Drug nasprotnik' : 'Drug par'}
    </button>
  )

  const napake = (
    <>
      <SporociloNapake napaka={igralci.error} />
      {veljavniPar && <SporociloNapake napaka={dvoboj.error} />}
      <SporociloNapake napaka={napakaZreba} />
      {prvi !== '' && prvi === drugi && <p className="napaka">Izberi dva različna igralca.</p>}
      {igralci.data && premalo && (
        <p className="obvestilo">Za primerjavo sta potrebna vsaj dva igralca.</p>
      )}
    </>
  )

  if (!pokaziZgodovino) {
    return (
      <div className="enanaena enanaena--strnjen">
        <div className="naslovna-vrstica enanaena__naslov">
          <h2>Ena na ena</h2>
          <div className="enanaena__naslov-desno">
            {d && d.odigrane > 0 && (
              <Link to={`/dvoboj?prvi=${prvi}&drugi=${drugi}`} className="enanaena__povezava">
                {vseTekme(d.odigrane)}
              </Link>
            )}
            {!jeTelefon && gumbZreba}
          </div>
        </div>
        {napake}
        <div className="enanaena__imeni">
          <div className="enanaena__stran">
            {slikaZa(prvi)}
            <div>
              <ImeIgralca igralec={igralecPrvi} />
            </div>
          </div>
          <div className="enanaena__stran enanaena__stran--desna">
            {slikaZa(drugi)}
            <div>
              <ImeIgralca igralec={igralecDrugi} />
            </div>
          </div>
        </div>
        <VodoravnaVrv dvoboj={d} />
        <p className="enanaena__stanje">{d ? stanjeDvoboja(d, igralecPrvi, igralecDrugi) : '\u00a0'}</p>
        {jeTelefon && gumbZreba}
      </div>
    )
  }

  return (
    <div className="enanaena">
      {napake}

      <div className={'enanaena__glava' + (zSlikama ? ' enanaena__glava--slike' : '')}>
        <StranIgralca
          igralec={igralecPrvi}
          oznaka="Prvi igralec"
          mesto={prvi === '' ? undefined : mesta.get(prvi)}
          slika={slikaZa(prvi)}
          igralci={seznam}
          izkljuci={drugi}
          naSpremembo={(id) => {
            izbranPar.current = true
            zadnjiZreb.current++
            nastaviZrebTece(false)
            nastaviPrvega(id)
          }}
        />
        <StranIgralca
          desna
          igralec={igralecDrugi}
          oznaka="Drugi igralec"
          mesto={drugi === '' ? undefined : mesta.get(drugi)}
          slika={slikaZa(drugi)}
          igralci={seznam}
          izkljuci={prvi}
          naSpremembo={(id) => {
            izbranPar.current = true
            zadnjiZreb.current++
            nastaviZrebTece(false)
            nastaviDrugega(id)
          }}
        />
        <Izid dvoboj={d} />
      </div>

      {d ? (
        d.odigrane > 0 ? (
          // ključ: »Pokaži vse« velja za ta par in ne za naslednjega
          <VrvDvoboja key={`${prvi}-${drugi}`} dvoboj={d} siroko={siroko} />
        ) : (
          <p className="enanaena__nista">{nistaIgrala(igralecPrvi, igralecDrugi)}</p>
        )
      ) : (
        !dvoboj.error && !napakaZreba && !premalo && (
          <div style={{ height: visinaVrvi(TEKEM_MED_NALAGANJEM, siroko) }} />
        )
      )}

      <Noga prvi={igralecPrvi} drugi={igralecDrugi} gumb={gumbZreba} />
    </div>
  )
}

/* Ime v dveh vrstah: tanko ime, krepak priimek. Beseda, ki je širša od
   stolpca, pisavo zmanjša (slog.css: --znakov), ne prelomi se sredi. */
function ImeIgralca({ igralec }: { igralec: IgralecDto | undefined }) {
  if (!igralec) {
    return (
      <>
        <span className="enanaena__osebno">–</span>
        <br />
        {'\u00a0'}
      </>
    )
  }
  return (
    <Link
      to={`/igralci/${igralec.id}/profil`}
      className="enanaena__ime"
      style={{ '--znakov': najdaljsaBeseda(igralec) } as CSSProperties}
    >
      <span className="enanaena__osebno">{igralec.ime}</span>
      <br />
      {igralec.priimek}
    </Link>
  )
}

function najdaljsaBeseda(igralec: IgralecDto): number {
  return Math.max(...`${igralec.ime} ${igralec.priimek}`.split(/\s|(?<=-)/).map((b) => b.length))
}

function StranIgralca({
  igralec,
  oznaka,
  desna = false,
  mesto,
  slika,
  igralci,
  izkljuci,
  naSpremembo,
}: {
  igralec: IgralecDto | undefined
  oznaka: string
  desna?: boolean
  mesto: number | undefined
  slika: ReactNode
  igralci: IgralecDto[]
  izkljuci: number | ''
  naSpremembo: (id: number) => void
}) {
  /* Brez ratinga ali mesta manjkajoči del odpade; na telefonu odpade beseda
     »rating«, ker za celo vrstico v pol zaslona ni prostora (slog.css). */
  const rating = igralec?.rating ?? null
  return (
    <div className={'enanaena__stran' + (desna ? ' enanaena__stran--desna' : '')}>
      {slika}
      <h2>
        <ImeIgralca igralec={igralec} />
      </h2>
      <div className="enanaena__meta">
        {mesto !== undefined && `${mesto}. mesto`}
        {mesto !== undefined && rating !== null && ', '}
        {rating !== null && (
          <>
            <span className={mesto !== undefined ? 'enanaena__beseda-rating' : undefined}>rating </span>
            {rating}
          </>
        )}
        {mesto === undefined && rating === null && '\u00a0'}
      </div>
      <Zamenjava igralec={igralec} oznaka={oznaka} igralci={igralci} izkljuci={izkljuci} naSpremembo={naSpremembo} />
    </div>
  )
}

/* »Zamenjaj« na svojem mestu odpre iskalno polje. Zapre ga izbira, Escape ali
   odhod iz polja; po prvih dveh se fokus vrne na gumb. */
function Zamenjava({
  igralec,
  oznaka,
  igralci,
  izkljuci,
  naSpremembo,
}: {
  igralec: IgralecDto | undefined
  oznaka: string
  igralci: IgralecDto[]
  izkljuci: number | ''
  naSpremembo: (id: number) => void
}) {
  const [odprto, nastaviOdprto] = useState(false)
  const ovoj = useRef<HTMLDivElement>(null)
  const gumb = useRef<HTMLButtonElement>(null)
  const vrniFokus = useRef(false)

  useEffect(() => {
    if (odprto) ovoj.current?.querySelector('input')?.focus()
    else if (vrniFokus.current) gumb.current?.focus()
    vrniFokus.current = false
  }, [odprto])

  if (!odprto) {
    return (
      <button
        type="button"
        ref={gumb}
        className="enanaena__zamenjaj"
        aria-label={igralec ? `Zamenjaj igralca ${igralec.ime} ${igralec.priimek}` : `${oznaka}: izberi`}
        onClick={() => nastaviOdprto(true)}
      >
        Zamenjaj
      </button>
    )
  }

  function zapri() {
    vrniFokus.current = true
    nastaviOdprto(false)
  }

  return (
    <div
      className="enanaena__izbira"
      ref={ovoj}
      /* Zajem: iskalno polje bi prvi Escape porabilo samo zase (zapre predloge),
         tu pa en Escape zapre celo izbiro. */
      onKeyDownCapture={(dogodek) => {
        if (dogodek.key !== 'Escape') return
        dogodek.stopPropagation()
        zapri()
      }}
      onBlur={(dogodek) => {
        if (!dogodek.currentTarget.contains(dogodek.relatedTarget)) nastaviOdprto(false)
      }}
    >
      <IzbirnikIgralca
        oznaka={oznaka}
        igralci={igralci}
        izkljuci={izkljuci}
        naSpremembo={(id) => {
          naSpremembo(id)
          zapri()
        }}
      />
    </div>
  )
}

/* Veliki številki; dvopičje stoji točno na osi strani (enaka stolpca ob njem),
   tudi kadar ima ena številka števko več. */
function Izid({ dvoboj: d }: { dvoboj: DvobojDto | undefined }) {
  const dvomesten = d !== undefined && Math.max(d.zmagePrvega, d.zmageDrugega) > 9
  return (
    <div
      className={
        'enanaena__izid'
        + (dvomesten ? ' enanaena__izid--dvomesten' : '')
        + (d && d.odigrane === 0 ? ' enanaena__izid--prazen' : '')
      }
    >
      <p className="samo-za-bralnik">
        {d
          ? `${d.prvi.polnoIme} ${d.zmagePrvega}, ${d.drugi.polnoIme} ${d.zmageDrugega}`
          : 'Izid se nalaga.'}
      </p>
      <span className="enanaena__stevilka enanaena__stevilka--prvi" aria-hidden="true">
        {d ? d.zmagePrvega : '–'}
      </span>
      <span className="enanaena__dvopicje" aria-hidden="true">
        :
      </span>
      <span className="enanaena__stevilka enanaena__stevilka--drugi" aria-hidden="true">
        {d ? d.zmageDrugega : '–'}
      </span>
    </div>
  )
}

/* Vrstica pod vrvjo: kratka napoved in gumb za naslednji par. */
function Noga({
  prvi,
  drugi,
  gumb,
}: {
  prvi: IgralecDto | undefined
  drugi: IgralecDto | undefined
  gumb: ReactNode
}) {
  const { uporabnik, imaSirokoSpremljanje } = useAvtentikacija()
  const [odprte, nastaviOdprte] = useState(false)
  const par = prvi && drugi && prvi.id !== drugi.id ? { prvi, drugi } : null

  const napoved = useQuery({
    queryKey: ['napoved-para', prvi?.id, drugi?.id],
    queryFn: () => profiliApi.napoved(prvi!.id, drugi!.id),
    enabled: imaSirokoSpremljanje && par !== null,
  })

  let vrstica: ReactNode = null
  if (imaSirokoSpremljanje) {
    if (par && napoved.data) {
      vrstica = (
        <>
          {napovedVPovedi(par.prvi, par.drugi, napoved.data.pricakovanOdstotek)}{' '}
          <button
            type="button"
            className="enanaena__povezava"
            aria-expanded={odprte}
            onClick={() => nastaviOdprte(!odprte)}
          >
            Podrobnosti
          </button>
        </>
      )
    }
  } else if (uporabnik && uporabnik.vloga !== 'ADMIN') {
    /* Gostu vrstice ne kažemo (nič se mu ne zaklene, česar je imel);
       prijavljen račun brez paketa vidi, kje se napoved odpre. */
    vrstica = (
      <>
        Kdo bi bil favorit danes? Del paketa{' '}
        {uporabnik.vloga === 'NAVIJAC' ? 'Navijač' : 'Navijač in Igralec Premium'}.{' '}
        <Link to="/narocnina" className="enanaena__povezava">
          Naročnina
        </Link>
      </>
    )
  }

  return (
    <>
      <div className="enanaena__noga">
        {vrstica && <p className="enanaena__napoved">{vrstica}</p>}
        {gumb}
      </div>
      {imaSirokoSpremljanje && par && napoved.error && (
        <NapakaPoizvedbe poizvedba={napoved} kaj="napovedi" />
      )}
      {odprte && par && napoved.data && <NapovedPara prvi={par.prvi.id} drugi={par.drugi.id} />}
    </>
  )
}

/* »Če bi igrala danes, je Rok favorit z 58 %.« Pri enakem imenu obeh se izpiše
   polno ime; igralka je favoritka in dve igralki sta igrali. */
function napovedVPovedi(prvi: IgralecDto, drugi: IgralecDto, odstotek: number): string {
  const uvod = `Če bi ${steIgrali(prvi, drugi)} danes,`
  if (odstotek === 50) return `${uvod} je izid odprt.`
  const favorit = odstotek > 50 ? prvi : drugi
  const ime = prvi.ime === drugi.ime ? `${favorit.ime} ${favorit.priimek}` : favorit.ime
  const beseda = favorit.spol === 'ZENSKI' ? 'favoritka' : 'favorit'
  return `${uvod} je ${ime} ${beseda} ${zVerjetnostjo(Math.max(odstotek, 100 - odstotek))}.`
}

function steIgrali(prvi: IgralecDto | undefined, drugi: IgralecDto | undefined): string {
  return prvi?.spol === 'ZENSKI' && drugi?.spol === 'ZENSKI' ? 'igrali' : 'igrala'
}

function nistaIgrala(prvi: IgralecDto | undefined, drugi: IgralecDto | undefined): string {
  return `Še nista ${steIgrali(prvi, drugi)}.`
}

function stanjeDvoboja(
  d: DvobojDto,
  prvi: IgralecDto | undefined,
  drugi: IgralecDto | undefined,
): string {
  if (d.odigrane === 0) return nistaIgrala(prvi, drugi)
  const razlika = d.zmagePrvega - d.zmageDrugega
  if (razlika === 0) return 'Izenačeno.'
  return `Vodi ${(razlika > 0 ? d.prvi : d.drugi).polnoIme}, razlika ${Math.abs(razlika)}.`
}

/* Vodoravna vrv domače strani v odstotkih širine: os je na sredini, ploščica
   izida za korak na zmago bliže vodilnemu. */
const MERE_VODORAVNO = { najvecjiKorak: 10, doseg: 40 }

function VodoravnaVrv({ dvoboj: d }: { dvoboj: DvobojDto | undefined }) {
  const razlika = d ? d.zmagePrvega - d.zmageDrugega : 0
  const korak = korakVrvi(razlika, MERE_VODORAVNO)
  const lega = 50 - korak * razlika
  const vodi = razlika > 0 ? ' enanaena__vodi--prvi' : razlika < 0 ? ' enanaena__vodi--drugi' : ''

  return (
    <div className={'enanaena__vrv' + vodi}>
      {/* Črtice so celi koraki; pri razliki nad 4 je korak ožji in jih ni. */}
      {Math.abs(razlika) <= 4
        && [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => (
          <span
            key={k}
            className={'enanaena__crtica' + (k === 0 ? ' enanaena__crtica--os' : '')}
            style={{ left: `${50 + k * korak}%` }}
          />
        ))}
      <span className="enanaena__vrv-crta" />
      {razlika !== 0 && (
        <span
          className="enanaena__vrv-odsek"
          style={{ left: `${Math.min(lega, 50)}%`, width: `${Math.abs(50 - lega)}%` }}
        />
      )}
      <span className="enanaena__vrv-izid" style={{ '--lega': `${lega}%` } as CSSProperties}>
        {d ? `${d.zmagePrvega}:${d.zmageDrugega}` : '–:–'}
      </span>
    </div>
  )
}

/* Pretvori naslovni parameter (npr. ?prvi=5) v veljaven id igralca ali v prazno. */
function steviloIzParametra(v: string | null): number | '' {
  if (v === null) return ''
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : ''
}
