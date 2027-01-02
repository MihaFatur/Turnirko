/* Naprava mize (digitalno vodenje, V81; docs/NACRT-DIGITALNO-VODENJE.md): tablica ali
   telefon sodnika ob mizi, brez prijave in brez navigacije aplikacije.

   /n/:koda  organizator pokaže QR s to potjo; naprava kodo zamenja za žeton in odide na
             /naprava (žeton ostane v localStorage naprave)
   /naprava  tekma, ki jo organizator pokliče na to mizo. Vpis nizov teče na zaslonu
             »Listek« (NapravaListek.tsx, predlog 3a, lastnik 8. 12. 2026): papirnati
             sodniški listek, sodnik natipka točke obeh igralcev. Štetje točk (TOCKE)
             do svoje prenove ostane na zaslonih predloga C »Koraki« (29. 11. 2026):
             čez cel zaslon ena stvar, time-out in kartoni v spodnji vrstici.

   Varnost podatkov: vsak dotik se NAJPREJ zapiše v localStorage (pomozno/naprava.ts),
   nato pošlje. Brez povezave tekma teče do konca, izid čaka na napravi in odide, ko je
   povezava nazaj; glava pove, koliko čaka. Žeton nikoli ne gre v naslov.

   Ekipno srečanje (V82): brez postave jo sodnik vpiše z vodjema ekip, nato vodi tekme
   srečanja po vrsti, vsako z istimi koraki kot posamično tekmo; med tekmama je pregled
   srečanja z dobljenimi tekmami in gumbom za naslednjo. Pri srečanju na dveh mizah vsaka
   miza vzame naslednjo prosto tekmo.

   Zaklep tablice (V82, pomozno/zaklepNaprave.ts): Nazaj, poteg navzdol, povečava in dolg
   pritisk ne zapustijo tekme; naprava strežniku pove, kako je odprta in kdaj je sodnik
   šel z zaslona. »Priprava tablice« vodi organizatorja skozi namestitev in pripenjanje.

   Preizkus sojenja (27. 12. 2026, pomozno/preizkusSojenja.ts): izmišljena tekma teče po
   istih korakih kot prava, a mimo tekme.current in mimo strežnika. Naprava med njim naprej
   sprašuje, kaj je na mizi; ko organizator pokliče pravo tekmo, se preizkus zapre sam. */
import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import { NapakaStreznika, opisNapake } from '../api/odjemalec'
import type {
  IgraNapraveDto,
  NapravaStanjeDto,
  PostavaIzbiraDto,
  PostavaVnos,
  PotekDto,
  SrecanjeNapraveDto,
  TekmaNapraveDto,
  ZadnjaTekmaNapraveDto,
} from '../api/tipi'
import { napravaApi } from '../api/zahteve'
import { baterijaNaprave, jeNizka, useBaterija, type Baterija } from '../pomozno/baterijaNaprave'
import { useBudenZaslon } from '../pomozno/budenZaslon'
import { odkleniZvok, piskni, useOddajaPoPremoru, useOstane, useTik } from '../pomozno/casovnikNaprave'
import {
  STRANI,
  cakaOdlocitev,
  dajRdeci,
  dajRumeni,
  dobljeni,
  dodajNiz,
  dodajTocko,
  druga,
  igralecPrisel,
  izberiNadaljevanje,
  javiNiPrisel,
  javljenNiPrisel,
  kartoniSrecanja,
  kljucTekme,
  naslednjaIgra,
  jePoslana,
  kazenOdvzema,
  kazenRdecega,
  kdoServira,
  konecNizaVeljaven,
  mmss,
  novaLokalna,
  nastaviNacin,
  nastaviRumeni,
  nastaviServisNiza,
  odstraniZadnjiNiz,
  odvzemiRdeci,
  odvzemiTocko,
  opisNaprave,
  organizatorPrisel,
  pokliciOrganizatorja,
  pozabiRdeci,
  prekliciOrganizatorja,
  preberiNapravo,
  preberiTekme,
  prenesiKartone,
  prevzemiTekmo,
  priimek,
  rdeci,
  rumeni,
  seVednoNiPrisel,
  servisNiza,
  sklonTock,
  tekmaIgre,
  timeout,
  vUroNaprave,
  vzemiTimeout,
  zacetniNacin,
  zacni,
  zacniOgrevanje,
  zapisiNapravo,
  zapisiRdeci,
  zapisiTekme,
  zapomniNacin,
  zmagovalecTekme,
  type RdeciVNizih,
  type Stran,
  type TekmaNaNapravi,
  type ZapisNaprave,
} from '../pomozno/naprava'
import { useNaslovStrani } from '../pomozno/naslovStrani'
import { usePreizkusSojenja } from '../pomozno/preizkusSojenja'
import { uraIzpis, useZdaj } from '../pomozno/uraNaprave'
import { jeZapisnikNaTablici } from '../pomozno/useZapisnik'
import {
  prikazNaprave,
  sporociOdhod,
  useNamestitev,
  useZaklepNaprave,
  type Prikaz,
} from '../pomozno/zaklepNaprave'
import {
  KartoniIgralca,
  Listek,
  PotrditevIgralcev,
  PrviServis,
  UraOrganizatorja,
  type StanjePovezave,
} from './NapravaListek'
import { PovezavaZaslon, PovezavaZnacka, Ura } from './NapravaPovezava'
import { OkvirNaprave, PovabiloPreizkusa, PreizkusKonec } from './NapravaPreizkus'
import { IZID_MS, IzidSrecanja, ZapisnikNaprave } from './NapravaZapisnik'

/* Naprava sprašuje strežnik na toliko (nova tekma na mizi, premik, preklic). */
const OSVEZEVANJE_MS = 3000

/* Črno sporočilo (karton, zavrnjen vpis) se po toliko zapre samo (lastnik 14. 12. 2026:
   sodnik ga ni smel zapirati z V redu sredi igre). */
const SPOROCILO_MS = 5000

/* ---------- povezava naprave (/n/:koda) ---------- */

/* Koda iz QR je že v okencih in naprava se poveže takoj; če ne gre (koda je potekla ali
   porabljena), sodnik na istem zaslonu vpiše novo. */
export function PoveziNapravoStran() {
  useNaslovStrani('Naprava mize')
  const { koda } = useParams()
  const navigiraj = useNavigate()
  const povezi = useCallback(async (k: string) => {
    const p = await napravaApi.povezi(k, opisNaprave(navigator.userAgent))
    zapisiNapravo({ zeton: p.zeton, miza: p.miza, imeTurnirja: p.imeTurnirja, veljaDo: p.veljaDo })
    navigiraj('/naprava', { replace: true })
  }, [navigiraj])
  return (
    <PovezavaZaslon naslov="Poveži tablico z mizo" podnaslov={NAVODILO_POVEZAVE}
      zacetnaKoda={koda ?? ''} onPovezi={povezi} />
  )
}

const NAVODILO_POVEZAVE = 'Organizator odpre kodo mize: na strani Mize pod Naprave, na ligaškem večeru pod Poveži tablico.'

/* ---------- stran naprave (/naprava) ---------- */

/* Okno čez zaslon štetja točk: meni »Več«, rdeči karton (dodaj ali odvzemi), odvzem
   rumenega. */
type Posebno = null | 'meni' | { rdeci: Stran } | { rumeni: Stran }

/* Tekme, ki jih ta miza sme voditi zdaj: tekma na mizi ali tekme srečanja, ki čakajo in
   jih ne vodi druga miza. */
function dovoljeneTekme(s: NapravaStanjeDto): Map<string, TekmaNapraveDto> {
  const dovoljene = new Map<string, TekmaNapraveDto>()
  if (s.tekma) dovoljene.set(kljucTekme(s.tekma), s.tekma)
  if (s.srecanje) {
    for (const igra of s.srecanje.igre) {
      if (igra.stanje === 'CAKA' && (igra.miza === null || igra.miza === s.miza)) {
        const t = tekmaIgre(s.srecanje, igra)
        dovoljene.set(kljucTekme(t), t)
      }
    }
  }
  return dovoljene
}

/* Ob vsakem odprtju (tudi po ponovnem zagonu tablice sredi tekme) najprej dotik: brskalnik
   šele po dotiku dovoli zvok (pisk ob klicu tekme) in zapise v zgodovini, ki varujejo pred
   tipko Nazaj. Brez dotika je pripeta aplikacija ob prvem Nazaj obvisela na zagonskem
   zaslonu (preizkus na tablici 20. 12. 2026). */
export function NapravaStran() {
  const [zacetek, nastaviZacetek] = useState(true)
  return (
    <>
      <NapravaVsebina />
      {zacetek && (
        <div className="np-plast" style={{ position: 'fixed', zIndex: 50, cursor: 'pointer' }}
          onPointerDown={() => {
            odkleniZvok()
            nastaviZacetek(false)
          }} role="button" aria-label="Tapni za začetek">
          <div className="np-plast__okno" style={{ alignItems: 'center', textAlign: 'center' }}>
            <p className="np-plast__naslov">Tapni za začetek</p>
            <p className="np-plast__besedilo">Dotik vklopi zvok tablice.</p>
          </div>
        </div>
      )}
    </>
  )
}

export function NapravaVsebina() {
  useNaslovStrani('Naprava mize')
  useBudenZaslon(true)

  const [zapis, nastaviZapis] = useState<ZapisNaprave | null>(() => preberiNapravo())
  const [nepovezana, nastaviNepovezana] = useState(false)
  const [stanje, nastaviStanje] = useState<NapravaStanjeDto | null>(null)
  const [povezava, nastaviPovezavo] = useState(true)
  const [prikaz, nastaviPrikaz] = useState<Prikaz>(() => prikazNaprave())
  // bere se ves čas, tudi med tekmo: odstotek gre z vsakim vprašanjem organizatorju
  const baterija = useBaterija()
  /* Ob odprtju strani (tudi po izpadu baterije) je trenutna zadnja nedokončana tekma na
     napravi, dokler strežnik ne pove drugače. */
  const [kljucTrenutne, nastaviKljucTrenutne] = useState<string | null>(() =>
    preberiTekme().filter((t) => t.zavrnjeno === null && !t.konec)
      .sort((a, b) => b.shranjenoOb - a.shranjenoOb).map((t) => kljucTekme(t.tekma))[0] ?? null)
  const zamik = useRef(0)
  const zadnjeSrecanje = useRef<number | null>(null)

  /* Tekme na napravi: ref je vir resnice (sinhrono ob vsakem dotiku), stanje samo
     sproži izris. */
  const tekme = useRef<TekmaNaNapravi[]>(preberiTekme())
  const [, izrisi] = useReducer((x: number) => x + 1, 0)

  const [posebno, nastaviPosebno] = useState<Posebno>(null)
  const [sporocilo, nastaviSporocilo] = useState<string | null>(null)
  const [predaja, nastaviPredajo] = useState<Stran | null>(null)
  const [priprava, nastaviPripravo] = useState(false)
  /* izid ligaškega srečanja, ki so ga na tablici zaprli pred potekom petih minut */
  const [zaprtIzid, nastaviZaprtIzid] = useState<number | null>(null)
  const { preizkus, zacni: zacniPreizkus, zapri: zapriPreizkus, spremeni: spremeniPreizkus, koncaj: koncajPreizkus } =
    usePreizkusSojenja()

  const opozori = useCallback((s: string) => nastaviSporocilo(s), [])
  useZaklepNaprave(opozori)
  useEffect(() => {
    if (!sporocilo) return
    const id = window.setTimeout(() => nastaviSporocilo(null), SPOROCILO_MS)
    return () => window.clearTimeout(id)
  }, [sporocilo])

  const posiljam = useRef(false)
  const ponovitev = useRef<number | null>(null)
  const zamikPonovitve = useRef(2000)
  /* oddani konci: odgovor na vprašanje, poslano pred oddajo, bi končano tekmo vrnil na zaslon */
  const oddanihKoncev = useRef(0)
  /* Ali naprava ve, kaj je na mizi. Po odprtju strani in po izpadu povezave je klic lahko že
     nov: strežnik bi stari potek sprejel kot potek novega klica, zato poteki počakajo na
     stanje. Izid (konec) velja za tekmo in ne čaka. */
  const uskljena = useRef(false)

  const shrani = useCallback((nove: TekmaNaNapravi[]) => {
    tekme.current = nove
    zapisiTekme(nove)
    izrisi()
  }, [])

  const posodobi = useCallback(
    (kljuc: string, f: (t: TekmaNaNapravi) => TekmaNaNapravi) =>
      shrani(tekme.current.map((t) => (kljucTekme(t.tekma) === kljuc ? f(t) : t))),
    [shrani],
  )

  /* Uskladi z odgovorom strežnika: nova tekma ali srečanje na mizi, prevzem stanja
     druge naprave, tekme, ki so mizo zapustile. */
  const uskladi = useCallback(
    (s: NapravaStanjeDto) => {
      uskljena.current = true
      zamik.current = s.casStreznika - Date.now()
      nastaviStanje(s)
      // prava tekma ima prednost: nihče ne sme po pomoti soditi izmišljene namesto nje
      if ((s.tekma || s.srecanje) && zapriPreizkus()) {
        nastaviPredajo(null)
        nastaviPosebno(null)
        nastaviSporocilo('Preizkus je končan: organizator je na to mizo poklical pravo tekmo.')
      }
      const nacin = zacetniNacin(s.porazenecSodi === true)
      const dovoljene = dovoljeneTekme(s)
      // tekme, ki jih miza ne vodi več in nimajo neposlanega (končane na pultu, premaknjene)
      let nove = tekme.current.map((x) =>
        !dovoljene.has(kljucTekme(x.tekma)) && !x.konec && x.zavrnjeno === null && x.poslana >= x.razlicica
          ? { ...x, zavrnjeno: '' }
          : x,
      )
      const t = s.tekma
      if (t) {
        const k = kljucTekme(t)
        const lokalna = nove.find((x) => kljucTekme(x.tekma) === k)
        nove = [...nove.filter((x) => kljucTekme(x.tekma) !== k), prevzemiTekmo(lokalna, t, zamik.current, nacin)]
        // nova na mizi ali poklicana znova: pisk, okna prejšnje se zaprejo
        const novKlic = lokalna?.tekma.poklicanaOb !== t.poklicanaOb
        if (novKlic) piskni(2)
        if (novKlic || lokalna?.zavrnjeno !== null) {
          nastaviPredajo(null)
          nastaviPosebno(null)
        }
        nastaviKljucTrenutne(k)
      } else if (s.srecanje) {
        const sr = s.srecanje
        if (zadnjeSrecanje.current !== sr.idSrecanja) {
          // srečanje je novo na mizi: pisk kot ob novi tekmi
          if (!nove.some((x) => x.zavrnjeno === null && sr.igre.some((i) => i.id === x.tekma.idIgre))) piskni(2)
          zadnjeSrecanje.current = sr.idSrecanja
        }
        // tekme srečanja na napravi: novejše stanje druge naprave iste mize
        for (const [k, td] of dovoljene) {
          const lokalna = nove.find((x) => kljucTekme(x.tekma) === k && x.zavrnjeno === null)
          if (lokalna && td.razlicica > lokalna.razlicica && td.potek) {
            const prevzeta = vUroNaprave(td.potek, zamik.current)
            nove = nove.map((x) => (x === lokalna ? { ...x, tekma: td, potek: prevzeta, razlicica: td.razlicica, poslana: td.razlicica } : x))
          }
        }
        const odprta = nove.find((x) => x.zavrnjeno === null && !x.konec && dovoljene.has(kljucTekme(x.tekma))
          && x.tekma.idIgre != null)
        if (odprta) {
          nastaviKljucTrenutne(kljucTekme(odprta.tekma))
        } else {
          // tekma, ki jo ta miza vodi na strežniku (zamenjana naprava), se nadaljuje sama
          const vodena = sr.igre.find((i) => i.stanje === 'CAKA' && i.miza === s.miza)
          if (vodena) {
            const td = tekmaIgre(sr, vodena)
            nove = [...nove.filter((x) => kljucTekme(x.tekma) !== kljucTekme(td)), novaLokalna(td, zamik.current, nacin)]
            nastaviKljucTrenutne(kljucTekme(td))
          } else {
            nastaviKljucTrenutne(null)
          }
        }
      } else {
        zadnjeSrecanje.current = null
        nastaviKljucTrenutne(null)
      }
      shrani(nove)
    },
    [shrani, zapriPreizkus],
  )

  /* Odgovor na vpis v ligaški zapisnik (V91): prej poslano vprašanje ga ne sme povoziti. */
  const poZapisniku = useCallback((s: NapravaStanjeDto) => {
    oddanihKoncev.current += 1
    nastaviPovezavo(true)
    uskladi(s)
  }, [uskladi])

  /* Pošiljanje: ena zahteva naenkrat; najprej konci, nato poteki. Brez povezave se
     ponavlja s čakanjem do 15 s. */
  const posiljaj = useCallback(async () => {
    if (posiljam.current || !zapis) return
    posiljam.current = true
    try {
      for (;;) {
        const t = tekme.current.find((x) => x.zavrnjeno === null && !jePoslana(x) && (uskljena.current || x.konec))
        if (!t) break
        const k = kljucTekme(t.tekma)
        const idIgre = t.tekma.idIgre ?? null
        const razlicica = t.razlicica
        try {
          if (t.konec && !t.konec.poslan) {
            const odgovor = await napravaApi.konec(zapis.zeton, t.tekma.id, idIgre, razlicica, t.potek, t.konec.vrsta,
              t.konec.predal)
            oddanihKoncev.current += 1
            posodobi(k, (x) => ({ ...x, poslana: razlicica, konec: x.konec && { ...x.konec, poslan: true } }))
            uskladi(odgovor)
          } else {
            const odgovor = await napravaApi.potek(zapis.zeton, t.tekma.id, idIgre, razlicica, t.potek)
            posodobi(k, (x) => ({ ...x, poslana: Math.max(x.poslana, Math.min(odgovor.razlicica, x.razlicica)) }))
          }
          nastaviPovezavo(true)
          zamikPonovitve.current = 2000
        } catch (e) {
          if (e instanceof NapakaStreznika && e.stanje === 404) {
            uskljena.current = false
            nastaviNepovezana(true)
            return
          }
          if (e instanceof NapakaStreznika && (e.stanje === 409 || e.stanje === 400)) {
            // strežnik stanja ne sprejme (tekma ni več na mizi, vodi jo druga miza, izid že
            // vpisan). Brez odigranega niza ni česa izgubiti: samo sporočilo. Sicer podatki
            // ostanejo na napravi za organizatorja.
            const prazna = !t.konec && t.potek.nizi.length === 0
              && !(t.potek.tocke && t.potek.tocke.tocke1 + t.potek.tocke.tocke2 > 0)
            posodobi(k, (x) => ({ ...x, zavrnjeno: prazna ? '' : e.message }))
            if (prazna) nastaviSporocilo(e.message)
            continue
          }
          nastaviPovezavo(false)
          uskljena.current = false
          if (ponovitev.current === null) {
            ponovitev.current = window.setTimeout(() => {
              ponovitev.current = null
              void posiljaj()
            }, zamikPonovitve.current)
            zamikPonovitve.current = Math.min(15000, zamikPonovitve.current * 2)
          }
          return
        }
      }
    } finally {
      posiljam.current = false
    }
  }, [zapis, posodobi, uskladi])

  /* Sprašuje strežnik, kaj je na mizi, in pove, kako je Turnirko odprt. Ko sodnik
     zapusti Turnirko, naprava to sporoči takoj; ob vrnitvi vpraša takoj. */
  useEffect(() => {
    if (!zapis || nepovezana) return
    let ziv = true
    let tece = false
    let casovnik: number | null = null
    const vprasaj = async () => {
      if (tece || !ziv) return
      tece = true
      if (casovnik !== null) {
        window.clearTimeout(casovnik)
        casovnik = null
      }
      try {
        const oddanihPrej = oddanihKoncev.current
        const s = await napravaApi.stanje(zapis.zeton, prikazNaprave(), document.visibilityState === 'visible',
          baterijaNaprave())
        if (!ziv) return
        nastaviPovezavo(true)
        if (oddanihPrej === oddanihKoncev.current) uskladi(s)
        void posiljaj()
      } catch (e) {
        if (!ziv) return
        uskljena.current = false
        if (e instanceof NapakaStreznika && e.stanje === 404) {
          nastaviNepovezana(true)
          return
        }
        nastaviPovezavo(false)
      } finally {
        tece = false
      }
      if (ziv) casovnik = window.setTimeout(vprasaj, OSVEZEVANJE_MS)
    }
    const obVidnosti = () => {
      // stran je lahko dolgo spala: do novega stanja klic na zaslonu ni zanesljiv
      uskljena.current = false
      if (document.visibilityState === 'hidden') {
        sporociOdhod(zapis.zeton)
      } else {
        nastaviPrikaz(prikazNaprave())
        void vprasaj()
      }
    }
    // Wi-Fi je spet tu: vprašaj in pošlji takoj, ne šele po čakanju na ponovitev
    const obPovezavi = () => void vprasaj()
    document.addEventListener('visibilitychange', obVidnosti)
    window.addEventListener('online', obPovezavi)
    void vprasaj()
    return () => {
      ziv = false
      document.removeEventListener('visibilitychange', obVidnosti)
      window.removeEventListener('online', obPovezavi)
      if (casovnik !== null) window.clearTimeout(casovnik)
    }
  }, [zapis, nepovezana, uskladi, posiljaj])

  /* Kar je ostalo neposlano (stran zaprta brez povezave), se pošilja od odprtja naprej. */
  useEffect(() => {
    void posiljaj()
  }, [posiljaj])

  /* Zvok se odklene ob prvem dotiku. */
  useEffect(() => {
    const ob = () => odkleniZvok()
    window.addEventListener('pointerdown', ob)
    return () => window.removeEventListener('pointerdown', ob)
  }, [])

  const zavrnjena = tekme.current.find((t) => t.zavrnjeno)
  const vPreizkusu = preizkus !== null && !zavrnjena
  const trenutna = (vPreizkusu ? preizkus.tekma : undefined)
    ?? tekme.current.find((t) => kljucTekme(t.tekma) === kljucTrenutne && t.zavrnjeno === null)
    /* izid, ki še ni poslan, ostane na zaslonu, dokler ne odide */
    ?? tekme.current.find((t) => t.zavrnjeno === null && t.konec && !t.konec.poslan)
    /* brez povezave ostane na zaslonu zadnja nedokončana tekma */
    ?? (!povezava ? tekme.current.find((t) => t.zavrnjeno === null && !t.konec) : undefined)
  const srecanje = stanje?.srecanje ?? null

  /* Ligaški večer (V91): izid končanega srečanja 5 minut, zapisnik ekip in čakanje. Tekme s
     sodnikom tečejo po istih korakih kot na turnirju. Po ponovnem odprtju brez povezave se
     pokaže zapisnik, ki je na tablici. */
  const liga = stanje?.liga ?? null
  const izidLige = liga?.zadnje && liga.zadnje.idSrecanja !== zaprtIzid
    && (liga.nacin === null || Date.now() + zamik.current - liga.zadnje.koncanoObMs < IZID_MS) ? liga.zadnje : null
  const zaslonLige = !trenutna && !zavrnjena && (liga
    ? liga.nacin !== 'SODNIK' || izidLige !== null || srecanje?.igre.length === 0
    : stanje === null && jeZapisnikNaTablici())

  /* Sprememba poteka trenutne tekme: zapis na napravo, nato pošiljanje. Rdeči karton
     pri štetju točk spremeni še zapis nizov rdečih (samo na napravi). */
  const spremeni = (f: (p: PotekDto) => PotekDto, rdeciVNizih?: (z: RdeciVNizih | undefined) => RdeciVNizih) => {
    if (vPreizkusu) {
      spremeniPreizkus(f, rdeciVNizih)
      return
    }
    if (!trenutna) return
    const potek = f(trenutna.potek)
    if (potek === trenutna.potek) return
    posodobi(kljucTekme(trenutna.tekma), (x) => ({
      ...x,
      potek,
      ...(rdeciVNizih ? { rdeciVNizih: rdeciVNizih(x.rdeciVNizih) } : {}),
      razlicica: x.razlicica + 1,
      shranjenoOb: Date.now(),
    }))
    void posiljaj()
  }

  /* Sodnik izbere način vpisa: tablica si ga zapomni za naslednje tekme, razen ko sodi
     poraženec (tedaj vsaka tekma začne z vpisom niza; lastnik 14. 12. 2026). Izbira v
     preizkusu velja samo zanj. */
  const izberiNacin = (n: PotekDto['nacin']) => {
    spremeni((x) => nastaviNacin(x, n))
    if (stanje?.porazenecSodi !== true && !vPreizkusu) zapomniNacin(n)
  }

  const koncaj = (vrsta: 'IGRANO' | 'PREDAJA', predal: Stran | null) => {
    if (vPreizkusu) {
      koncajPreizkus(vrsta, predal)
      nastaviPredajo(null)
      return
    }
    if (!trenutna) return
    posodobi(kljucTekme(trenutna.tekma), (x) => ({
      ...x,
      potek: { ...x.potek, casovnik: null },
      razlicica: x.razlicica + 1,
      konec: { vrsta, predal, poslan: false },
      shranjenoOb: Date.now(),
    }))
    nastaviPredajo(null)
    void posiljaj()
  }

  /* Sodnik začne naslednjo tekmo srečanja: tekma nastane na napravi, mizi jo dodeli
     prvi poslani potek (ogrevanje ali začetek). Kartoni iz prejšnjih tekem srečanja so
     na listku že označeni (po ITTF veljajo za celo srečanje). */
  const zacniIgro = (igra: IgraNapraveDto) => {
    if (!srecanje) return
    const td = tekmaIgre(srecanje, igra)
    const k = kljucTekme(td)
    if (!tekme.current.some((x) => kljucTekme(x.tekma) === k && x.zavrnjeno === null && !x.konec?.poslan)) {
      const nova = novaLokalna(td, zamik.current, zacetniNacin(stanje?.porazenecSodi === true))
      /* Tekma je takoj zasedena: sodnika obeh miz srečanja začneta hkrati in brez tega bi
         do prvega vpisa oba videla isto tekmo kot naslednjo. */
      if (!td.potek) {
        nova.potek = prenesiKartone(nova.potek, td, kartoniSrecanja(srecanje, lokalniPoteki))
        nova.razlicica += 1
      }
      shrani([...tekme.current.filter((x) => kljucTekme(x.tekma) !== k), nova])
      void posiljaj()
    }
    nastaviPredajo(null)
    nastaviPosebno(null)
    nastaviKljucTrenutne(k)
  }

  /* Dvojni pisk kot ob klicu prave tekme: sodnik ga sliši že v preizkusu. */
  const odpriPreizkus = () => {
    nastaviPredajo(null)
    nastaviPosebno(null)
    nastaviSporocilo(null)
    zacniPreizkus(zacetniNacin(stanje?.porazenecSodi === true))
    piskni(2)
  }

  const zapustiPreizkus = () => {
    zapriPreizkus()
    nastaviPredajo(null)
    nastaviPosebno(null)
    nastaviSporocilo(null)
  }

  const poveziZKodo = async (koda: string) => {
    const p = await napravaApi.povezi(koda, opisNaprave(navigator.userAgent))
    const nov = { zeton: p.zeton, miza: p.miza, imeTurnirja: p.imeTurnirja, veljaDo: p.veljaDo }
    zapisiNapravo(nov)
    zapriPreizkus()
    nastaviNepovezana(false)
    nastaviZapis(nov)
  }

  if (!zapis || nepovezana) {
    return (
      <PovezavaZaslon
        naslov={nepovezana ? `Naprava ni več povezana z mizo${zapis ? ` ${zapis.miza}` : ''}` : 'Poveži tablico z mizo'}
        podnaslov={nepovezana ? `Vpiši novo kodo. ${NAVODILO_POVEZAVE}` : NAVODILO_POVEZAVE}
        neposlani={tekme.current.filter((t) => !jePoslana(t)).map((t) => {
          const d = dobljeni(t.potek.nizi)
          return `${priimek(t.tekma, 1)} – ${priimek(t.tekma, 2)} ${d[1]} : ${d[2]}`
        })}
        onPovezi={poveziZKodo} />
    )
  }

  const neposlanih = tekme.current.filter((t) => !jePoslana(t)).reduce(
    (s, t) => s + Math.max(1, t.razlicica - t.poslana), 0)
  const miza = stanje?.miza ?? zapis.miza
  /* potek tekem srečanja na napravi (kartoni, ki še niso na strežniku) */
  const lokalniPoteki = new Map<number, PotekDto>()
  for (const x of tekme.current) {
    if (x.tekma.idIgre && x.zavrnjeno === null) lokalniPoteki.set(x.tekma.idIgre, x.potek)
  }

  /* V preizkusu povezava nima pomena: nič ne čaka na pošiljanje in organizatorja igra
     tablica, zato zasloni ne smejo pošiljati sodnika ponj. */
  const brezPovezave = !povezava && !vPreizkusu
  const stanjePovezave: StanjePovezave = vPreizkusu
    ? { besedilo: 'Se ne shranjuje', kratko: null, napaka: false }
    : !povezava
    ? { besedilo: neposlanih > 0 ? 'Brez povezave · shranjeno na napravi' : 'Brez povezave', kratko: 'Brez povezave', napaka: true }
    : neposlanih > 0
      ? { besedilo: 'Pošiljam …', kratko: 'Pošiljam …', napaka: false }
      : { besedilo: 'Shranjeno', kratko: null, napaka: false }

  /* Time-out, kartona in Več: pokončno v nogi, ležeče pri štetju točk pod števcem igralca
     (semafor v treh stolpcih, lastnik 13. 12. 2026). Tap na dani rumeni ga odvzame po
     potrditvi (lastnik 14. 12. 2026: karton, dan po pomoti); rdeči ima odvzem v svojem oknu. */
  const dejanja = (s: Stran) => trenutna && (
    <DejanjaIgralca p={trenutna.potek} stran={s}
      onTimeout={() => spremeni((x) => vzemiTimeout(x, s, Date.now()))}
      onRumeni={() => {
        if (rumeni(trenutna.potek, s)) {
          nastaviPosebno({ rumeni: s })
          return
        }
        spremeni((x) => dajRumeni(x, s))
        nastaviSporocilo(`Rumeni karton (opomin): ${priimek(trenutna.tekma, s)}. Naslednji prekršek je rdeči karton.`)
      }}
      onRdeci={() => nastaviPosebno({ rdeci: s })} />
  )
  const vec = (
    <button type="button" className="np-gumb np-c__vec" onClick={() => nastaviPosebno('meni')}>
      Več
    </button>
  )

  if (zaslonLige) {
    return (
      <OkvirNaprave preizkus={false}>
        {liga && izidLige
          ? <IzidSrecanja liga={liga} zadnje={izidLige} zamik={zamik.current} onNaprej={() => nastaviZaprtIzid(izidLige.idSrecanja)} />
          : <ZapisnikNaprave zeton={zapis.zeton} stanje={stanje} povezava={povezava} zamik={zamik.current} onStanje={poZapisniku}
            onPovezava={nastaviPovezavo} opozori={opozori} onPriprava={() => nastaviPripravo(true)} />}
        {sporociloZaslonCakanja(sporocilo, () => nastaviSporocilo(null))}
        {priprava && <PripravaTablice prikaz={prikaz} zapri={() => nastaviPripravo(false)} />}
      </OkvirNaprave>
    )
  }

  let oder: ReactNode
  let listek: ReactNode = null
  let vIgri = false
  // štetje točk teče: izid nizov je ob števcih, trak pod odrom ni potreben
  let stetje = false
  // pred tekmo pri štetju točk je Več desno zgoraj v glavi (kot na Listku), med igro spodaj
  let vecVGlavi = false
  if (zavrnjena) {
    oder = <ZavrnjenoZaslon t={zavrnjena} onZapri={() => posodobi(kljucTekme(zavrnjena.tekma), (x) => ({ ...x, zavrnjeno: '' }))} />
  } else if (vPreizkusu && preizkus.konec) {
    oder = <PreizkusKonec x={preizkus} konec={preizkus.konec} onZnova={odpriPreizkus} onKoncaj={zapustiPreizkus} />
  } else if (!trenutna && srecanje?.postava) {
    oder = (
      <PostavaZaslon s={srecanje} izbira={srecanje.postava} povezava={povezava}
        onPotrdi={async (mesta) => uskladi(await napravaApi.postava(zapis.zeton, srecanje.idTekme!, mesta))} />
    )
  } else if (!trenutna && srecanje) {
    oder = <SrecanjeZaslon s={srecanje} miza={miza} lokalni={lokalniPoteki} onZacni={zacniIgro} />
  } else if (!trenutna) {
    return (
      <OkvirNaprave preizkus={false}>
        <CakaZaslon miza={miza} stanje={stanje} povezava={povezava} neposlanih={neposlanih} prikaz={prikaz}
          baterija={baterija} zamik={zamik.current} onPriprava={() => nastaviPripravo(true)}
          onPreizkus={odpriPreizkus} />
        {sporociloZaslonCakanja(sporocilo, () => nastaviSporocilo(null))}
        {priprava && <PripravaTablice prikaz={prikaz} zapri={() => nastaviPripravo(false)} />}
      </OkvirNaprave>
    )
  } else if (trenutna.konec) {
    oder = <PosiljanjeZaslon t={trenutna} povezava={povezava} />
  } else if (trenutna.nadaljevanje) {
    oder = (
      <NadaljevanjeZaslon t={trenutna.tekma} p={trenutna.potek} onIzbira={(nadaljuj) => {
        posodobi(kljucTekme(trenutna.tekma), (x) =>
          izberiNadaljevanje(x, nadaljuj, zacetniNacin(stanje?.porazenecSodi === true), Date.now()))
        void posiljaj()
      }} />
    )
  } else if (trenutna.potek.nacin === 'NIZ') {
    listek = (
      <Listek key={`${kljucTekme(trenutna.tekma)}|${trenutna.tekma.poklicanaOb}`} miza={miza} t={trenutna.tekma} p={trenutna.potek} srecanje={srecanje}
        povezava={stanjePovezave} spremeni={spremeni} koncaj={koncaj} onNacin={izberiNacin} />
    )
  } else {
    /* štetje točk (predlog C, pokončno prenovljeno 13. 12. 2026): pred tekmo, ura, žreb
       servisa PO ogrevanju (pri štetju je serviser potreben), števca, konec. Predaja ima
       prednost pred zaslonom pred tekmo: Več je tam že pred začetkom. */
    const t = trenutna.tekma
    const p = trenutna.potek
    vIgri = true
    if (p.niPrisel) {
      oder = (
        <NiPriselZaslon t={t} p={p} stran={p.niPrisel} brezPovezave={brezPovezave} onPrisel={() => spremeni(igralecPrisel)}
          onSeVedno={() => spremeni((x) => seVednoNiPrisel(x, Date.now()))} />
      )
      vIgri = false
    } else if (p.organizatorOb != null) {
      oder = (
        <OrganizatorZaslon ob={p.organizatorOb} brezPovezave={brezPovezave}
          onPrisel={() => spremeni(organizatorPrisel)} onPreklici={() => spremeni(prekliciOrganizatorja)} />
      )
      vIgri = false
    } else if (!predaja && p.zacetekOb === null && p.nizi.length === 0) {
      const opomini = srecanje && t.idIgre
        ? kartoniSrecanja(srecanje, lokalniPoteki).filter((k) =>
          k.igra !== srecanje.igre.find((i) => i.id === t.idIgre)?.oznaka
          && [t.igralec1.priimek, t.igralec2.priimek].some((pr) => pr.split(' / ').includes(k.priimek)))
        : []
      oder = <PredTekmo t={t} spremeni={spremeni} opomini={opomini} />
      vIgri = false
      vecVGlavi = true
    } else if (predaja || zmagovalecTekme(p.nizi, t.nizovZaZmago)) {
      oder = (
        <PotrditevKonca t={t} p={p} predal={predaja}
          onPotrdi={() => koncaj(predaja ? 'PREDAJA' : 'IGRANO', predaja)}
          onPopravi={() => {
            if (predaja) {
              nastaviPredajo(null)
              return
            }
            const { potek } = odstraniZadnjiNiz(p)
            spremeni(() => potek)
          }} />
      )
      // konec ima svojo tabelo nizov, kartoni in time-outi niso več potrebni
      vIgri = false
    } else if (p.casovnik) {
      oder = <KorakCasovnik t={t} p={p} onZapri={() => spremeni((x) => ({ ...x, casovnik: null }))} />
    } else if (!servisNiza(p, p.nizi.length)) {
      oder = <ServisZaslon key={p.nizi.length} t={t} p={p} spremeni={spremeni} />
    } else {
      stetje = true
      oder = (
        <KorakTock t={t} p={p} onNiz={(niz) => spremeni((x) => dodajNiz(x, niz, t.nizovZaZmago, Date.now()))}
          spremeni={spremeni} dejanja={dejanja} vec={vec} />
      )
    }
  }

  const sporociloZaslon = sporociloZaslonCakanja(sporocilo, () => nastaviSporocilo(null))

  if (listek) {
    return (
      <OkvirNaprave preizkus={vPreizkusu} onKoncaj={zapustiPreizkus}>
        {listek}
        {sporociloZaslon}
      </OkvirNaprave>
    )
  }

  const tr = trenutna
  return (
    <OkvirNaprave preizkus={vPreizkusu} onKoncaj={preizkus?.konec ? null : zapustiPreizkus}>
      <Glava miza={miza} tekma={tr?.tekma ?? null} srecanje={srecanje} povezava={povezava} neposlanih={neposlanih}
        preizkus={vPreizkusu} vec={vecVGlavi ? () => nastaviPosebno('meni') : null} />
      <div className="np-c__oder">{oder}</div>
      {vIgri && tr && (
        <>
          {/* izid nizov pod odrom, ko ni ob števcih; pred prvim nizom ga ni */}
          {!stetje && tr.potek.nizi.length > 0 && (
            <div className="np-c__trak">
              <span className="np-c__trak-ime">{priimek(tr.tekma, 1)}<KartoniIgralca p={tr.potek} s={1} /></span>
              <span className="np-c__trak-izid">
                <span className="np-oznaka">Nizi</span>
                <strong>{dobljeni(tr.potek.nizi)[1]} : {dobljeni(tr.potek.nizi)[2]}</strong>
              </span>
              <span className="np-c__trak-ime np-c__trak-ime--2">
                <KartoniIgralca p={tr.potek} s={2} />{priimek(tr.tekma, 2)}
              </span>
              <span className="np-c__trak-nizi">
                {tr.potek.nizi.map((n) => `${n.tocke1} : ${n.tocke2}`).join('   ·   ')}
              </span>
            </div>
          )}
          {/* ležeče je med štetjem noga skrita (gumbi so pod števcema) */}
          <footer className={`np-c__noga${stetje ? ' np-c__noga--stetje' : ''}`}>
            {STRANI.map((s) => (
              <div key={s} className="np-c__igralec">
                <span className="np-c__igralec-ime">
                  <ImeIgralca t={tr.tekma} stran={s} velikost="malo" />
                  <KartoniIgralca p={tr.potek} s={s} />
                </span>
                {dejanja(s)}
              </div>
            ))}
            {vec}
          </footer>
        </>
      )}
      {sporociloZaslon}
      {posebno && tr && (
        <Plast t={tr.tekma} p={tr.potek} posebno={posebno} zapri={() => nastaviPosebno(null)}
          spremeni={spremeni}
          onNacin={(n) => {
            izberiNacin(n)
            nastaviPosebno(null)
          }}
          kazenOdvzema={(s) => kazenOdvzema(tr.potek, s, tr.rdeciVNizih)}
          onRdeci={(s) => {
            const n = rdeci(tr.potek, s) + 1
            const kazen = kazenRdecega(n)
            spremeni((x) => dajRdeci(x, s), (z) => zapisiRdeci(z, tr.potek, s))
            const nasprotnik = priimek(tr.tekma, druga(s))
            nastaviSporocilo(kazen === 0
              ? `${n}. rdeči karton: ${priimek(tr.tekma, s)}. Pokliči organizatorja (vrhovnega sodnika).`
              : tr.potek.nacin === 'TOCKE'
                ? `Rdeči karton: ${priimek(tr.tekma, s)}. ${nasprotnik} dobi ${kazen} ${sklonTock(kazen)} (prišteto).`
                : `Rdeči karton: ${priimek(tr.tekma, s)}. ${nasprotnik} dobi ${kazen} ${sklonTock(kazen)}. Upoštevaj ${kazen === 1 ? 'jo' : 'ju'} v izidu niza.`)
            nastaviPosebno(null)
          }}
          onOdvzemiRdeci={(s) => {
            const odstej = kazenOdvzema(tr.potek, s, tr.rdeciVNizih)
            spremeni((x) => odvzemiRdeci(x, s, odstej), (z) => pozabiRdeci(z, tr.potek, s))
            nastaviSporocilo(`Rdeči karton odvzet: ${priimek(tr.tekma, s)}.${odstej > 0
              ? ` ${priimek(tr.tekma, druga(s))} ima ${odstej} ${sklonTock(odstej)} manj.` : ''}`)
            nastaviPosebno(null)
          }}
          onOdvzemiRumeni={(s) => {
            spremeni((x) => nastaviRumeni(x, s, false))
            nastaviSporocilo(`Rumeni karton odvzet: ${priimek(tr.tekma, s)}.`)
            nastaviPosebno(null)
          }}
          onPredaja={(s) => {
            nastaviPredajo(s)
            nastaviPosebno(null)
          }}
          onNiPrisel={(s) => {
            spremeni((x) => javiNiPrisel(x, s, Date.now()))
            nastaviPosebno(null)
          }}
          onOrganizator={() => {
            spremeni((x) => pokliciOrganizatorja(x, Date.now()))
            nastaviPosebno(null)
          }}
          onPopravi={() => {
            const { potek } = odstraniZadnjiNiz(tr.potek)
            spremeni(() => potek)
            nastaviPosebno(null)
          }} />
      )}
      {priprava && <PripravaTablice prikaz={prikaz} zapri={() => nastaviPripravo(false)} />}
    </OkvirNaprave>
  )
}

/* ---------- deli ---------- */

function ImeIgralca({ t, stran, velikost = 'srednje' }: { t: TekmaNapraveDto; stran: Stran; velikost?: 'malo' | 'srednje' | 'veliko' }) {
  const i = stran === 1 ? t.igralec1 : t.igralec2
  return (
    <span className={`np-ime np-ime--${velikost}`}>
      {i.ime && <span className="np-ime__ime">{i.ime} </span>}
      <span className="np-ime__priimek">{i.priimek}</span>
    </span>
  )
}

/* Sporočilo čez zaslon (karton, zavrnjen vpis) z gumbom V redu. */
function sporociloZaslonCakanja(sporocilo: string | null, zapri: () => void) {
  return sporocilo && (
    <div className="np-sporocilo" role="status">
      <span>{sporocilo}</span>
      <button type="button" className="np-gumb np-gumb--na-crni" onClick={zapri}>
        V redu
      </button>
    </div>
  )
}

/* vec = gumb Več desno zgoraj (štetje točk pred tekmo, kot na Listku; lastnik 14. 12. 2026) */
function Glava({ miza, tekma, srecanje, povezava, neposlanih, preizkus = false, vec = null }: {
  miza: number; tekma: TekmaNapraveDto | null; srecanje: SrecanjeNapraveDto | null; povezava: boolean
  neposlanih: number; preizkus?: boolean; vec?: (() => void) | null
}) {
  return (
    <header className={`np-glava${vec ? ' np-glava--vec' : ''}`}>
      <div className="np-glava__miza">
        <span className="np-oznaka">Miza</span>
        <span className="np-glava__stevilka">{miza}</span>
      </div>
      <div className="np-glava__tekma">
        {srecanje && (
          <span className="np-glava__srecanje">
            {srecanje.ekipa1} <strong>{srecanje.dobljene1} : {srecanje.dobljene2}</strong> {srecanje.ekipa2}
          </span>
        )}
        {tekma ? (
          <>
            {!srecanje && <span className="np-glava__kategorija">{tekma.kategorija}</span>}
            <span className="np-oznaka">
              {tekma.del} · na {tekma.nizovZaZmago} dobljene nize
              {tekma.sodnik && <span className="np-glava__sodnik"> · sodi {tekma.sodnik}</span>}
            </span>
          </>
        ) : srecanje ? (
          <span className="np-oznaka">
            {srecanje.kategorija} · {srecanje.del}{srecanje.prag ? ` · do ${srecanje.prag} zmag` : ''}
          </span>
        ) : (
          <span className="np-glava__kategorija">Turnirko</span>
        )}
      </div>
      <PovezavaZnacka povezava={povezava} neposlanih={neposlanih} preizkus={preizkus} />
      {vec && <button type="button" className="np-l__vec np-glava__vec" onClick={vec}>Več</button>}
    </header>
  )
}

function DejanjaIgralca({ p, stran, onTimeout, onRumeni, onRdeci }: {
  p: PotekDto; stran: Stran; onTimeout: () => void; onRumeni: () => void; onRdeci: () => void
}) {
  const r = rdeci(p, stran)
  return (
    <div className="np-dejanja">
      <button type="button" className="np-gumb np-gumb--dejanje" disabled={timeout(p, stran)} onClick={onTimeout}>
        {timeout(p, stran) ? 'Time-out porabljen' : 'Time-out'}
      </button>
      <button type="button" className={`np-gumb np-gumb--dejanje np-karton np-karton--rumen${rumeni(p, stran) ? ' np-karton--dan' : ''}`}
        aria-pressed={rumeni(p, stran)} onClick={onRumeni}>
        <span className="np-karton__barva" aria-hidden="true" />
        {rumeni(p, stran) ? 'Rumeni dan' : 'Rumeni'}
      </button>
      <button type="button" className={`np-gumb np-gumb--dejanje np-karton np-karton--rdec${r ? ' np-karton--dan' : ''}`}
        onClick={onRdeci}>
        <span className="np-karton__barva" aria-hidden="true" />
        {r ? `Rdeči · ${r}` : 'Rdeči'}
      </button>
    </div>
  )
}

function IzbirnikNacina({ p, izberi }: { p: PotekDto; izberi: (n: PotekDto['nacin']) => void }) {
  return (
    <div className="np-izbirnik" role="group" aria-label="Način vpisa">
      {(['NIZ', 'TOCKE'] as const).map((n) => (
        <button key={n} type="button"
          className={`np-izbirnik__gumb${p.nacin === n ? ' np-izbirnik__gumb--aktiven' : ''}`}
          aria-pressed={p.nacin === n} onClick={() => izberi(n)}>
          {n === 'NIZ' ? 'Vpis niza' : 'Štetje točk'}
        </button>
      ))}
    </div>
  )
}

type Opomin = ReturnType<typeof kartoniSrecanja>[number]

/* Pred tekmo pri štetju točk. Način vpisa je v meniju Več desno zgoraj (lastnik 14. 12.
   2026), tam sta tudi predaja in »igralec ni prišel«, ko sodnik čaka igralca. */
function PredTekmo({ t, spremeni, opomini = [] }: {
  t: TekmaNapraveDto; spremeni: (f: (p: PotekDto) => PotekDto) => void; opomini?: Opomin[]
}) {
  return (
    <div className="np-pred">
      {opomini.length > 0 && (
        <p className="np-pred__opomini">
          Kartoni v srečanju (veljajo naprej): {opomini.map((k) => `${k.priimek} ${k.barva === 'rumen' ? 'rumeni' : `rdeči${k.stevilo > 1 ? ` ×${k.stevilo}` : ''}`} (${k.igra})`).join(', ')}.
        </p>
      )}
      <div className="np-pred__igralca">
        {STRANI.map((s) => {
          const i = s === 1 ? t.igralec1 : t.igralec2
          return (
            <div key={s} className="np-pred__igralec">
              <ImeIgralca t={t} stran={s} velikost="veliko" />
              {i.klub && <span className="np-oznaka">{i.klub}</span>}
            </div>
          )
        })}
      </div>
      <div className="np-pred__nastavitve">
        <span className="np-drobno">Najprej ogrevanje, nato žreb za prvi servis.</span>
      </div>
      <div className="np-pred__gumbi">
        <button type="button" className="np-gumb np-gumb--glavni np-gumb--velik"
          onClick={() => spremeni((x) => zacniOgrevanje(x, Date.now()))}>
          Ogrevanje · 2 min
        </button>
        <button type="button" className="np-gumb np-gumb--velik" onClick={() => spremeni((x) => zacni(x, Date.now()))}>
          Začni brez ogrevanja
        </button>
      </div>
    </div>
  )
}

/* Velika ura na sredini (ogrevanje, time-out, odmor med nizoma; lastnik 13. 12. 2026).
   Po ogrevanju pride žreb za servis, zato gumb ogrevanja ne začne niza, če serviser še ni
   izbran. Med odmorom je pod uro izid pravkar končanega niza. */
function KorakCasovnik({ t, p, onZapri }: { t: TekmaNapraveDto; p: PotekDto; onZapri: () => void }) {
  const c = p.casovnik
  const ostane = useOstane(c)
  const potekel = c !== null && ostane <= 0
  const piskal = useRef<number | null>(null)
  useEffect(() => {
    if (potekel && c && piskal.current !== c.zacetekOb) {
      piskal.current = c.zacetekOb
      piskni()
    }
  }, [potekel, c])
  if (!c) return null
  const st = p.nizi.length + 1
  const zadnji = p.nizi[p.nizi.length - 1]
  const oznaka = c.vrsta === 'OGREVANJE' ? 'Ogrevanje'
    : c.vrsta === 'ODMOR' ? `Odmor pred ${st}. nizom`
    : `Time-out · ${priimek(t, c.vrsta === 'TIMEOUT_1' ? 1 : 2)}`
  const gumb = c.vrsta === 'ODMOR' ? `Začni ${st}. niz`
    : c.vrsta === 'OGREVANJE' ? (p.servisPrvi ? `Začni ${st}. niz` : 'Konec ogrevanja')
    : 'Nadaljuj igro'
  const razred = potekel ? ' np-l__potekel' : ''
  return (
    <div className="np-c__casovnik" role="timer">
      <div className="np-l__velika-ura np-c__ura">
        <span className="np-l__oder-oz">{oznaka}</span>
        <span className={`np-l__velika-ura-cas${razred}`}>{mmss(ostane)}</span>
        <div className="np-l__trak np-l__trak--velik">
          <div className={`np-l__trak-polnilo${razred}`} style={{ width: `${((100 * ostane) / c.trajanje).toFixed(1)}%` }} />
        </div>
        <span className="np-l__pripis">{potekel ? 'Čas je potekel' : ''}</span>
        {c.vrsta === 'ODMOR' && zadnji && (
          <span className="np-c__ura-pod">{st - 1}. niz {zadnji.tocke1} : {zadnji.tocke2}</span>
        )}
      </div>
      <button type="button" className="np-gumb np-gumb--glavni np-gumb--velik np-c__spodaj" onClick={onZapri}>
        {gumb}
      </button>
    </div>
  )
}

/* Po ogrevanju (ali brez njega): kdo servira prvi, z digitalnim žrebom. Pri štetju točk je
   serviser potreben (naprava ga kaže in menja), zato je to svoj korak; izbira se zapiše
   šele z gumbom, da napačen dotik ne začne niza. */
function ServisZaslon({ t, p, spremeni }: {
  t: TekmaNapraveDto; p: PotekDto; spremeni: (f: (p: PotekDto) => PotekDto) => void
}) {
  const niz = p.nizi.length
  const [izbran, nastaviIzbran] = useState<Stran | null>(null)
  return (
    <div className="np-c__servis">
      <div className="np-c__servis-sredina">
        <PrviServis t={t} izbran={izbran} izberi={nastaviIzbran} />
      </div>
      <button type="button" className="np-gumb np-gumb--glavni np-gumb--velik np-c__spodaj" disabled={!izbran}
        onClick={() => izbran && spremeni((x) => nastaviServisNiza(x, niz, izbran))}>
        {izbran ? `Začni ${niz + 1}. niz` : 'Izberi, kdo servira prvi'}
      </button>
    </div>
  )
}

/* Štetje točk v živo (nacin TOCKE): nad vsakim števcem ime s kartoni, servis in veliko
   število dobljenih nizov (kot semafor; lastnik 13. 12. 2026), pod števcema odigrani nizi.
   Ob 0 : 0 se serviser niza lahko zamenja (napačen žreb ali vnos).
   Ležeče (lastnik 13. 12. 2026) je semafor v treh stolpcih: vsak igralec ima svoj stolpec
   s time-outom in kartoni pod števcem, na sredini so niz, odigrani nizi, Konec niza in Več.
   Ti gumbi so v DOM-u vedno, pokončno jih skrije CSS (tam so v nogi). */
function KorakTock({ t, p, onNiz, spremeni, dejanja, vec }: {
  t: TekmaNapraveDto; p: PotekDto
  onNiz: (n: { tocke1: number; tocke2: number }) => void; spremeni: (f: (p: PotekDto) => PotekDto) => void
  dejanja: (s: Stran) => ReactNode; vec: ReactNode
}) {
  const st = p.nizi.length + 1
  const servira = kdoServira(p)
  const tocke = p.tocke ?? { tocke1: 0, tocke2: 0 }
  const veljaven = konecNizaVeljaven(tocke)
  const d = dobljeni(p.nizi)
  const zacetnik = servisNiza(p, p.nizi.length)
  const zacetekNiza = tocke.tocke1 + tocke.tocke2 === 0
  return (
    <div className="np-c__tocke">
      <div className="np-c__tocke-vrh">
        <span className="np-l__oder-oz">{st}. niz</span>
        {zacetekNiza && zacetnik && (
          <button type="button" className="np-l__mali-gumb"
            onClick={() => spremeni((x) => nastaviServisNiza(x, x.nizi.length, druga(zacetnik)))}>
            Zamenjaj servis
          </button>
        )}
      </div>
      <div className="np-c__stevca">
        {STRANI.map((s) => (
          <div key={s} className={`np-c__stevec np-c__stevec--${s}${servira === s ? ' np-c__stevec--servis' : ''}`}>
            <div className="np-c__kdo">
              <span className="np-c__kdo-ime">
                <ImeIgralca t={t} stran={s} velikost="malo" />
                <KartoniIgralca p={p} s={s} />
              </span>
              <span className="np-c__servis-oznaka">
                {servira === s && <><span className="np-l__servis-gumb-znak" />Servis</>}
              </span>
            </div>
            <div className={`np-c__nizi-igralca${d[s] > d[druga(s)] ? ' np-c__nizi-igralca--vodi' : ''}`}>
              <span className="np-c__nizi-oz">Nizi</span>
              <span className="np-c__nizi-st">{d[s]}</span>
            </div>
            <button type="button" className="np-c__plus" aria-label={`Točka: ${priimek(t, s)}`}
              onClick={() => spremeni((x) => dodajTocko(x, s, Date.now()))}>
              {s === 1 ? tocke.tocke1 : tocke.tocke2}
            </button>
            <button type="button" className="np-gumb np-gumb--dejanje" onClick={() => spremeni((x) => odvzemiTocko(x, s))}>
              −1 točka
            </button>
            <div className="np-c__stevec-dejanja">{dejanja(s)}</div>
          </div>
        ))}
      </div>
      {p.nizi.length > 0 && (
        <div className="np-c__odigrani">
          {p.nizi.map((n, i) => (
            <span key={i}><span className="np-c__odigrani-st">{i + 1}.</span> {n.tocke1} : {n.tocke2}</span>
          ))}
        </div>
      )}
      <button type="button" className="np-gumb np-gumb--glavni np-gumb--velik" disabled={!veljaven}
        onClick={() => onNiz(tocke)}>
        {veljaven ? `Konec ${st}. niza · ${tocke.tocke1} : ${tocke.tocke2}` : `Konec ${st}. niza`}
      </button>
      <div className="np-c__tocke-vec">{vec}</div>
    </div>
  )
}

/* Konec tekme pred oddajo (lastnik 13. 12. 2026): vse na sredini, izid z besedo (predaja
   ni tiho končana tekma), nizi v stolpcu kot na listku (vsak niz vrstica, dobljen krepko),
   skupaj nizi, neobvezna potrditev obeh igralcev. */
function PotrditevKonca({ t, p, predal, onPotrdi, onPopravi }: {
  t: TekmaNapraveDto; p: PotekDto; predal: Stran | null; onPotrdi: () => void; onPopravi: () => void
}) {
  const zm = predal ? druga(predal) : zmagovalecTekme(p.nizi, t.nizovZaZmago)
  const d = dobljeni(p.nizi)
  const lahkoOdda = useOddajaPoPremoru(zm !== null)
  if (!zm) return null
  const z = zm === 1 ? t.igralec1 : t.igralec2
  const izid = `${zm}/${predal ?? 0}/${p.nizi.map((n) => `${n.tocke1}:${n.tocke2}`).join(',')}`
  const skupaj = (s: Stran) => (
    <span className={zm === s ? 'np-konec__zmaga' : 'np-konec__poraz'}>
      {d[s]}
      {predal === s && <span className="np-l__predal">Predaja</span>}
    </span>
  )
  const zmagovalec = `${z.ime ? `${z.ime} ` : ''}${z.priimek.toUpperCase()}`
  return (
    <div className="np-konec">
      {/* levo izid, desno potrditev in oddaja: deli so pokončno »display: contents«, ležeče
          (lastnik 13. 12. 2026) dva stolpca */}
      <div className="np-konec__vsebina">
        <div className="np-konec__levo">
          <span className={`np-l__oder-oz${predal ? ' np-l__oder-oz--predaja' : ''}`}>
            {predal ? 'Predaja' : 'Konec tekme'}
          </span>
          <p className="np-konec__naslov">
            {predal ? `${priimek(t, predal)} preda tekmo` : <>Zmaga <span className="np-konec__ime">{zmagovalec}</span></>}
          </p>
          {predal && <p className="np-konec__pod">Zmaga {zmagovalec}</p>}
          <div className="np-konec__tabela">
            <div className="np-konec__vrstica np-konec__vrstica--glava">
              <span>{priimek(t, 1)}<KartoniIgralca p={p} s={1} /></span>
              <span />
              <span>{priimek(t, 2)}<KartoniIgralca p={p} s={2} /></span>
            </div>
            {p.nizi.map((n, i) => (
              <div key={i} className="np-konec__vrstica">
                <span className={n.tocke1 > n.tocke2 ? 'np-konec__dobljen' : 'np-konec__izgubljen'}>{n.tocke1}</span>
                <span className="np-konec__niz">{i + 1}. niz</span>
                <span className={n.tocke2 > n.tocke1 ? 'np-konec__dobljen' : 'np-konec__izgubljen'}>{n.tocke2}</span>
              </div>
            ))}
            {p.nizi.length === 0 && <span className="np-konec__prazno">brez odigranih nizov</span>}
            <div className="np-konec__vrstica np-konec__vrstica--skupaj">
              {skupaj(1)}
              <span className="np-konec__niz">Nizi</span>
              {skupaj(2)}
            </div>
          </div>
        </div>
        <div className="np-konec__desno">
          <PotrditevIgralcev t={t} izid={izid} />
          <p className="np-drobno">Izid bo takoj vpisan. Pozneje ga lahko popravi samo organizator.</p>
        </div>
      </div>
      <div className="np-konec__gumbi">
        <button type="button" className="np-gumb" onClick={onPopravi}>
          {predal ? 'Ni predaje' : 'Popravi zadnji niz'}
        </button>
        <button type="button" className="np-gumb np-gumb--glavni" disabled={!lahkoOdda} onClick={onPotrdi}>
          Podpiši in oddaj
        </button>
      </div>
    </div>
  )
}

/* Čakanje na naslednjo tekmo (prenova 14. 12. 2026, odločitve lastnika). Zaslon je za
   sodnika, ki ostane pri mizi: miza je velika (ležeče stolpec levo, pokončno pas na vrhu),
   ob njej listek zadnje tekme kot sodniški listek (vrstica na igralca, stolpec na niz,
   zadnji stolpec nizi) s kategorijo, klubi, kartoni, uro vpisa in trajanjem; po ekipnem
   srečanju samo izid ekip. Spodaj pas za poraženca, ki po pravilu »poraženec sodi« sodi
   naslednjo tekmo (sicer pasu ni). V glavi ura po uri strežnika in ob njej baterija tablice
   (lastnik 23. 12. 2026; brez podatka brskalnika je ni), pri mizi koliko je prosta.
   Predvidene naslednje tekme ni: tablica pokaže tekmo šele, ko jo organizator pokliče.
   Pike za »Čakam na naslednjo tekmo« se prižigajo in ugašajo (lastnik 14. 12. 2026: zaslon
   je živ, ni zamrznjen). Priprava tablice je na zaslonu samo pred prvo tekmo na mizi
   (lastnik 14. 12. 2026: po tekmi je sodnika vabila h klikanju); pozneje jo organizator
   odpre z dolgim pritiskom na številko mize. Tudi »Preizkusi sojenje« je samo pred prvo
   tekmo (lastnik 27. 12. 2026). */
function CakaZaslon({ miza, stanje, povezava, neposlanih, prikaz, baterija, zamik, onPriprava, onPreizkus }: {
  miza: number; stanje: NapravaStanjeDto | null; povezava: boolean; neposlanih: number; prikaz: Prikaz
  baterija: Baterija | null; zamik: number; onPriprava: () => void; onPreizkus: () => void
}) {
  const zdaj = useZdaj(zamik)
  // vsako sekundo ena pika več, nato vse ugasnejo; brez animacije CSS (glej slog.css)
  const pik = Math.floor(zdaj / 1000) % 4
  const z = stanje?.zadnja ?? null
  const prostaOd = stanje?.prostaOdMs ?? null
  const sodnik = stanje?.sodnikNaslednje ?? null
  const predPrvo = stanje !== null && z === null
  const dolgPritisk = useDolgPritisk(PRIPRAVA_PRITISK_MS, onPriprava)
  return (
    <div className="np-cz">
      <header className="np-cz__glava">
        <div className="np-cz__turnir">
          <span className="np-oznaka">Naprava mize</span>
          <span className="np-cz__ime-turnirja">{stanje?.imeTurnirja ?? 'Turnirko'}</span>
        </div>
        <div className="np-cz__ura-in-baterija">
          <Ura zamik={zamik} razred="np-cz__ura" />
          {baterija && (
            <p className={'np-cz__baterija' + (jeNizka(baterija) ? ' np-cz__baterija--nizka' : '')}>
              <span className="np-oznaka">{baterija.polniSe ? 'Se polni' : 'Baterija'}</span>
              <span className="np-cz__baterija-odstotek">{baterija.odstotek} %</span>
            </p>
          )}
        </div>
        <PovezavaZnacka povezava={povezava} neposlanih={neposlanih} />
      </header>

      <div className="np-cz__telo">
        <section className="np-cz__miza" aria-label={`Miza ${miza}`} {...dolgPritisk}>
          <span className="np-oznaka np-cz__miza-oz">Miza</span>
          <span className="np-cz__stevilka">{miza}</span>
          <div className="np-cz__stanje">
            <p className="np-cz__caka">
              Čakam na naslednjo tekmo
              <span className="np-cz__pike" aria-hidden="true">
                {[1, 2, 3].map((i) => (
                  <span key={i} className={i <= pik ? 'np-cz__pika--prizgana' : undefined}>.</span>
                ))}
              </span>
            </p>
            {prostaOd !== null && zdaj >= prostaOd && (
              <p className="np-cz__prosta">Prosta {trajanjeBesedilo(zdaj - prostaOd)}</p>
            )}
          </div>
        </section>

        <section className="np-cz__desno">
          {stanje?.opomba && <p className="np-caka__opozorilo">{stanje.opomba}</p>}
          {!povezava && (
            <p className="np-caka__opozorilo">Ni povezave s strežnikom. Preveri Wi-Fi ali mobilne podatke.</p>
          )}
          {z ? <ListekZadnje z={z} /> : (
            <div className="np-cz__prazno">
              <span className="np-oznaka">Zadnja tekma</span>
              <p>Ta tablica danes še ni vodila tekme.</p>
            </div>
          )}
          {predPrvo && <PovabiloPreizkusa onZacni={onPreizkus} />}
          <p className="np-drobno">Ko organizator pokliče tekmo na to mizo, se pokaže tukaj in tablica zapiska.</p>
          {predPrvo && (prikaz === 'BRSKALNIK' ? (
            <div className="np-caka__priprava">
              <span>Turnirko je odprt v brskalniku: sodnik ga lahko po pomoti zapre.</span>
              <button type="button" className="np-gumb" onClick={onPriprava}>Priprava tablice</button>
            </div>
          ) : (
            <button type="button" className="np-gumb np-gumb--tiho np-cz__priprava" onClick={onPriprava}>
              Priprava tablice
            </button>
          ))}
        </section>
      </div>

      {sodnik && (
        <footer className="np-cz__sodnik" role="status">
          <p><strong>{sodnik}</strong>, ostani pri mizi: sodiš naslednjo tekmo.</p>
        </footer>
      )}
    </div>
  )
}

/* Dolg pritisk na številko mize odpre Pripravo tablice tudi po prvi tekmi: organizator jo
   najde, sodnik pa se je po pomoti ne dotakne (kratek dotik ne naredi nič). */
const PRIPRAVA_PRITISK_MS = 2000

function useDolgPritisk(ms: number, ob: () => void) {
  const casovnik = useRef<number | null>(null)
  const ustavi = useCallback(() => {
    if (casovnik.current !== null) window.clearTimeout(casovnik.current)
    casovnik.current = null
  }, [])
  useEffect(() => ustavi, [ustavi])
  return {
    onPointerDown: () => {
      ustavi()
      casovnik.current = window.setTimeout(() => {
        casovnik.current = null
        ob()
      }, ms)
    },
    onPointerUp: ustavi,
    onPointerLeave: ustavi,
    onPointerCancel: ustavi,
  }
}

/* »manj kot minuto«, »3 min«, »1 h 5 min« */
function trajanjeBesedilo(ms: number): string {
  const min = Math.floor(ms / 60_000)
  if (min < 1) return 'manj kot minuto'
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`
}

/* Listek zadnje tekme. Dobljen niz je pri igralcu krepak, izgubljen bled; zmagovalec ima
   zeleno črto ob imenu (zelena = uspeh) in krepko število nizov. */
function ListekZadnje({ z }: { z: ZadnjaTekmaNapraveDto }) {
  const nizi = z.ekipno ? [] : z.tocke
  const ime = (s: Stran) => (s === 1 ? z.prvi : z.drugi)
  const skupaj = (s: Stran) => (s === 1 ? z.nizi1 : z.nizi2)
  const porazenec: Stran | null = z.zmagovalec === 1 ? 2 : z.zmagovalec === 2 ? 1 : null
  const pod = [
    z.brezBoja && porazenec && `Brez boja: ${ime(porazenec).priimek} ni prišel.`,
    z.predaja && porazenec && `${ime(porazenec).priimek} je predal tekmo.`,
    z.trajanjeMs !== null && z.trajanjeMs > 0 && `Tekma je trajala ${Math.max(1, Math.round(z.trajanjeMs / 60_000))} min.`,
    'Izid lahko popravi samo organizator.',
  ].filter(Boolean).join(' ')
  return (
    <div className="np-cz__listek">
      <div className="np-cz__listek-vrh">
        <div className="np-cz__opis">
          <span className="np-oznaka">{z.ekipno ? 'Zadnje srečanje' : 'Zadnja tekma'}</span>
          <span className="np-cz__del">{[z.kategorija, z.del].filter(Boolean).join(' · ')}</span>
        </div>
        <span className="np-cz__vpisano">
          Vpisano{z.koncanaObMs !== null && <> ob <span className="np-cz__vpisano-ura">{uraIzpis(z.koncanaObMs)}</span></>}
        </span>
      </div>
      <table className="np-cz__tabela">
        <thead>
          <tr>
            <th scope="col" className="np-cz__tabela-ime">{z.ekipno ? 'Ekipa' : 'Igralec'}</th>
            {nizi.map((_, i) => <th key={i} scope="col">{i + 1}.</th>)}
            <th scope="col" className="np-cz__tabela-skupaj">{z.ekipno ? 'Tekme' : 'Nizi'}</th>
          </tr>
        </thead>
        <tbody>
          {STRANI.map((s) => {
            const i = ime(s)
            return (
              <tr key={s} className={z.zmagovalec === s ? 'np-cz__vrstica np-cz__vrstica--zmaga' : 'np-cz__vrstica'}>
                <th scope="row" className="np-cz__igralec">
                  <span className="np-cz__ime">
                    <span className="np-ime">
                      {i.ime && <span className="np-ime__ime">{i.ime} </span>}
                      <span className="np-ime__priimek">{i.priimek}</span>
                    </span>
                    {!z.ekipno && <KartoniIgralca p={z} s={s} />}
                  </span>
                  {i.klub && <span className="np-cz__klub">{i.klub}</span>}
                </th>
                {nizi.map((n, k) => {
                  const moje = s === 1 ? n.tocke1 : n.tocke2
                  const tuje = s === 1 ? n.tocke2 : n.tocke1
                  return <td key={k} className={moje > tuje ? 'np-cz__dobljen' : 'np-cz__izgubljen'}>{moje}</td>
                })}
                <td className="np-cz__skupaj">
                  {skupaj(s)}
                  {z.predaja && porazenec === s && <span className="np-cz__predaja">predaja</span>}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="np-cz__pod">{pod}</p>
    </div>
  )
}

function PosiljanjeZaslon({ t, povezava }: { t: TekmaNaNapravi; povezava: boolean }) {
  const d = dobljeni(t.potek.nizi)
  return (
    <div className="np-caka">
      <p className="np-oznaka">Konec tekme</p>
      <p className="np-caka__besedilo">{povezava ? 'Pošiljam izid …' : 'Izid je shranjen na napravi.'}</p>
      <p className="np-caka__zadnja">
        {priimek(t.tekma, 1)} – {priimek(t.tekma, 2)} {d[1]} : {d[2]}
        {t.konec?.vrsta === 'PREDAJA' && ' (predaja)'}
      </p>
      {!povezava && (
        <p className="np-caka__opozorilo">
          Ni povezave s strežnikom. Izid se pošlje sam, ko bo povezava, tudi če stran vmes zapreš in jo znova
          odpreš. Ne briši podatkov brskalnika.
        </p>
      )}
    </div>
  )
}

/* Organizator je klic preklical in tekmo poklical znova: kar je bilo že odigrano, sodnik
   nadaljuje ali začne na novo. Do izbire pult in gledalci starih nizov ne vidijo. */
function NadaljevanjeZaslon({ t, p, onIzbira }: {
  t: TekmaNapraveDto; p: PotekDto; onIzbira: (nadaljuj: boolean) => void
}) {
  const d = dobljeni(p.nizi)
  const tocke = p.tocke && p.tocke.tocke1 + p.tocke.tocke2 > 0 ? ` (${p.tocke.tocke1} : ${p.tocke.tocke2})` : ''
  return (
    <div className="np-caka">
      <p className="np-oznaka">Tekma je poklicana znova</p>
      <p className="np-caka__besedilo">{priimek(t, 1)} – {priimek(t, 2)}</p>
      <p className="np-caka__zadnja">
        Od prej je zapisano: nizi {d[1]} : {d[2]}
        {p.nizi.length > 0 && ` (${p.nizi.map((n) => `${n.tocke1}:${n.tocke2}`).join(', ')})`}
        {tocke && `, v nizu ${p.tocke!.tocke1} : ${p.tocke!.tocke2}`}.
      </p>
      <button type="button" className="np-gumb np-gumb--glavni np-gumb--velik" onClick={() => onIzbira(true)}>
        Nadaljuj od {d[1]} : {d[2]}{tocke}
      </button>
      <button type="button" className="np-gumb np-gumb--velik" onClick={() => onIzbira(false)}>
        Začni znova
      </button>
    </div>
  )
}

/* Igralec ni prišel (V84): sodnik čaka na igralca, ki ga organizator kliče znova, ali na
   odločitev organizatorja (klic še enkrat ali brez boja). Tekma srečanja ostane pri enem
   javljanju: organizator jo uredi v zapisniku srečanja. */
function NiPriselZaslon({ t, p, stran, brezPovezave, onPrisel, onSeVedno }: {
  t: TekmaNapraveDto; p: PotekDto; stran: Stran; brezPovezave: boolean; onPrisel: () => void; onSeVedno: () => void
}) {
  useTik(p.niPriselOb != null, p.niPriselOb ?? 0)
  const koraki = !t.idIgre
  const odlocitev = koraki && cakaOdlocitev(p, t.ponovniKlici ?? 0)
  const caka = p.niPriselOb != null ? mmss(Math.max(0, Math.floor((Date.now() - p.niPriselOb) / 1000))) : null
  const ime = priimek(t, stran)
  return (
    <div className="np-caka">
      <p className="np-oznaka">{odlocitev ? 'Organizator odloča' : `Ni prišel · ${ime}`}{caka && ` · čakaš ${caka}`}</p>
      <p className="np-caka__besedilo">
        {brezPovezave ? 'Ni povezave: organizator tega še ne vidi. Pojdi ponj.'
          : !koraki ? 'Organizator je obveščen.'
          : odlocitev ? `${ime} ni prišel niti po klicu.`
          : javljenNiPrisel(p) > 1 ? 'Organizator ga je poklical še enkrat.'
          : 'Organizator ga pokliče še enkrat.'}
      </p>
      <p className="np-drobno">
        {!koraki ? `${ime} ni prišel k mizi. Organizator odloči, ali je tekma brez boja; do takrat počakaj.`
          : odlocitev ? 'Organizator ga bo poklical še enkrat ali vpisal tekmo brez boja. Do takrat počakaj.'
          : 'Ko pride, tapni spodaj in tekma se začne. Če ga tudi zdaj ni, javi to organizatorju s spodnjim gumbom.'}
      </p>
      <button type="button" className="np-gumb np-gumb--glavni np-gumb--velik" onClick={onPrisel}>
        {koraki ? `${ime} je ${odlocitev ? 'vendarle ' : ''}prišel` : 'Igralec je prišel, nadaljuj'}
      </button>
      {koraki && !odlocitev && (
        <button type="button" className="np-gumb np-gumb--velik" onClick={onSeVedno}>
          Še vedno ni prišel
        </button>
      )}
    </div>
  )
}

/* Sodnik je v meniju Več poklical organizatorja (lastnik 22. 12. 2026) in čaka nanj. */
function OrganizatorZaslon({ ob, brezPovezave, onPrisel, onPreklici }: {
  ob: number; brezPovezave: boolean; onPrisel: () => void; onPreklici: () => void
}) {
  return (
    <div className="np-c__casovnik">
      <div className="np-c__ura">
        <UraOrganizatorja ob={ob} brezPovezave={brezPovezave} />
      </div>
      <div className="np-c__klic-gumba">
        <button type="button" className="np-gumb np-gumb--velik np-c__spodaj" onClick={onPreklici}>
          Prekliči klic
        </button>
        <button type="button" className="np-gumb np-gumb--glavni np-gumb--velik np-c__spodaj" onClick={onPrisel}>
          Organizator je prišel
        </button>
      </div>
    </div>
  )
}

function ZavrnjenoZaslon({ t, onZapri }: { t: TekmaNaNapravi; onZapri: () => void }) {
  const d = dobljeni(t.potek.nizi)
  return (
    <div className="np-caka">
      <p className="np-oznaka">Pokliči organizatorja</p>
      <p className="np-caka__besedilo">Strežnik vpisa ni sprejel.</p>
      <p className="np-caka__opozorilo">{t.zavrnjeno}</p>
      <p className="np-caka__zadnja">
        Na napravi je ostalo: {priimek(t.tekma, 1)} – {priimek(t.tekma, 2)} {d[1]} : {d[2]}
        {t.potek.nizi.length > 0 && ` (${t.potek.nizi.map((n) => `${n.tocke1}:${n.tocke2}`).join(', ')})`}.
        Povej organizatorju, da izid vpiše na pultu.
      </p>
      <button type="button" className="np-gumb np-gumb--velik" onClick={onZapri}>
        Organizator ve, zapri
      </button>
    </div>
  )
}

function Plast({ t, p, posebno, zapri, spremeni, onNacin, kazenOdvzema, onRdeci, onOdvzemiRdeci, onOdvzemiRumeni,
  onPredaja, onNiPrisel, onOrganizator, onPopravi }: {
  t: TekmaNapraveDto; p: PotekDto; posebno: Exclude<Posebno, null>; zapri: () => void
  spremeni: (f: (p: PotekDto) => PotekDto) => void
  onNacin: (n: PotekDto['nacin']) => void
  /* koliko točk odvzem zadnjega rdečega strani odšteje nasprotniku */
  kazenOdvzema: (s: Stran) => number
  onRdeci: (s: Stran) => void; onOdvzemiRdeci: (s: Stran) => void; onOdvzemiRumeni: (s: Stran) => void
  onPredaja: (s: Stran) => void; onNiPrisel: (s: Stran) => void; onOrganizator: () => void; onPopravi: () => void
}) {
  let vsebina: ReactNode
  if (posebno === 'meni') {
    const zadnji = p.nizi[p.nizi.length - 1]
    vsebina = (
      <>
        <p className="np-plast__naslov">Več</p>
        <div className="np-plast__sklop">
          <span className="np-oznaka">Način vpisa</span>
          <IzbirnikNacina p={p} izberi={onNacin} />
        </div>
        {/* pred tekmo je ogrevanje na zaslonu; tu je za tekmo, začeto brez njega */}
        {p.zacetekOb !== null && p.nizi.length === 0 && !(p.tocke && p.tocke.tocke1 + p.tocke.tocke2 > 0) && (
          <button type="button" className="np-gumb np-gumb--siroko" onClick={() => { spremeni((x) => zacniOgrevanje(x, Date.now())); zapri() }}>
            Ogrevanje · 2 min
          </button>
        )}
        <PlastIzbira naslov="Predaja – kdo odstopi?" t={t} onIzberi={onPredaja} />
        <PlastIzbira naslov="Igralec ni prišel – kdo?" t={t} onIzberi={onNiPrisel} />
        <div className="np-plast__dejanja">
          <button type="button" className="np-gumb np-gumb--siroko" onClick={onOrganizator}>
            Pokliči organizatorja
          </button>
          {zadnji && (
            <button type="button" className="np-gumb np-gumb--siroko" onClick={onPopravi}>
              Popravi zadnji niz ({zadnji.tocke1} : {zadnji.tocke2})
            </button>
          )}
        </div>
      </>
    )
  } else if ('rumeni' in posebno) {
    /* rumeni, dan po pomoti (lastnik 14. 12. 2026) */
    const s = posebno.rumeni
    vsebina = (
      <>
        <p className="np-plast__naslov">Odvzemi rumeni karton: {priimek(t, s)}?</p>
        <p className="np-plast__besedilo">Za karton, dan po pomoti. Opomin se izbriše.</p>
        <button type="button" className="np-gumb np-gumb--siroko" onClick={() => onOdvzemiRumeni(s)}>
          Da, odvzemi rumeni karton
        </button>
      </>
    )
  } else {
    const s = posebno.rdeci
    const r = rdeci(p, s)
    const kazen = kazenRdecega(r + 1)
    const odstej = r > 0 ? kazenOdvzema(s) : 0
    vsebina = (
      <>
        <p className="np-plast__naslov">Rdeči karton: {priimek(t, s)}?</p>
        <p className="np-plast__besedilo">
          {kazen > 0
            ? `${priimek(t, druga(s))} dobi ${kazen} ${kazen === 1 ? 'kazensko' : 'kazenski'} ${sklonTock(kazen)}.`
            : 'Tretji rdeči karton: pokliči organizatorja (vrhovnega sodnika).'}
        </p>
        <button type="button" className="np-gumb np-gumb--nevaren np-gumb--siroko" onClick={() => onRdeci(s)}>
          Da, rdeči karton
        </button>
        {/* rdeči, dan po pomoti (lastnik 14. 12. 2026): odvzem zadnjega s kaznijo vred,
            dokler niz teče */}
        {r > 0 && (
          <div className="np-plast__sklop np-plast__odvzem">
            <span className="np-oznaka">Dan po pomoti?</span>
            <button type="button" className="np-gumb np-gumb--siroko" onClick={() => onOdvzemiRdeci(s)}>
              Odvzemi {r > 1 ? `${r}. ` : ''}rdeči karton
            </button>
            <span className="np-drobno">
              {odstej > 0
                ? `${priimek(t, druga(s))} ima nato ${odstej} ${sklonTock(odstej)} manj.`
                : kazenRdecega(r) > 0 && p.nacin === 'TOCKE'
                  ? 'Kazenske točke, ki jih je karton prinesel, ostanejo v izidu.'
                  : 'Kazenskih točk ta odvzem ne spremeni.'}
            </span>
          </div>
        )}
      </>
    )
  }
  return (
    <div className="np-plast" onClick={zapri}>
      <div className="np-plast__okno" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        {vsebina}
        <button type="button" className="np-gumb np-gumb--tiho" onClick={zapri}>Prekliči</button>
      </div>
    </div>
  )
}

/* Izbira strani v meniju (predaja, ni prišel): dva gumba z imenoma. */
function PlastIzbira({ naslov, t, onIzberi }: { naslov: string; t: TekmaNapraveDto; onIzberi: (s: Stran) => void }) {
  return (
    <div className="np-plast__sklop">
      <span className="np-oznaka">{naslov}</span>
      <div className="np-plast__strani">
        {STRANI.map((s) => (
          <button key={s} type="button" className="np-gumb" onClick={() => onIzberi(s)}>
            {priimek(t, s)}
          </button>
        ))}
      </div>
    </div>
  )
}

/* ---------- ekipno srečanje (V82) ---------- */

/* Pregled srečanja med tekmama: dobljene tekme, tekme po vrsti z izidi in gumb za
   naslednjo tekmo, ki jo ta miza sme voditi (pri dveh mizah prvo prosto). */
function SrecanjeZaslon({ s, miza, lokalni, onZacni }: {
  s: SrecanjeNapraveDto; miza: number; lokalni: Map<number, PotekDto>; onZacni: (igra: IgraNapraveDto) => void
}) {
  const naslednja = naslednjaIgra(s, miza)
  const kartoni = kartoniSrecanja(s, lokalni)
  return (
    <div className="np-srecanje">
      <div className="np-srecanje__izid">
        <span className="np-srecanje__ekipa">{s.ekipa1}</span>
        <strong className="np-srecanje__stevec">{s.dobljene1} : {s.dobljene2}</strong>
        <span className="np-srecanje__ekipa np-srecanje__ekipa--desno">{s.ekipa2}</span>
      </div>
      <ol className="np-srecanje__tekme">
        {s.igre.map((i) => {
          const p = lokalni.get(i.id) ?? i.potek
          const d = p ? dobljeni(p.nizi) : null
          const opis = i.stanje === 'KONCANA' ? `${i.nizi1} : ${i.nizi2}`
            : i.stanje === 'NEODIGRANA' ? 'se ne igra'
            : i.miza !== null && i.miza !== miza ? `miza ${i.miza}${d ? ` · ${d[1]} : ${d[2]}` : ''}`
            : i.id === naslednja?.id ? 'na vrsti' : ''
          const razred = i.id === naslednja?.id ? ' np-srecanje__tekma--naslednja'
            : i.stanje !== 'CAKA' ? ' np-srecanje__tekma--odigrana' : ''
          return (
            <li key={i.id} className={`np-srecanje__tekma${razred}`}>
              <span className="np-oznaka">{i.zaporedje}. {i.oznaka}</span>
              <span className="np-srecanje__igralca">{i.igralec1.priimek} – {i.igralec2.priimek}</span>
              <span className="np-srecanje__opis">{opis}</span>
            </li>
          )
        })}
      </ol>
      {kartoni.length > 0 && (
        <p className="np-drobno">
          Kartoni v srečanju (veljajo do konca srečanja): {kartoni.map((k) =>
            `${k.priimek} ${k.barva === 'rumen' ? 'rumeni' : `rdeči${k.stevilo > 1 ? ` ×${k.stevilo}` : ''}`} (${k.igra})`).join(', ')}.
        </p>
      )}
      {naslednja ? (
        <button type="button" className="np-gumb np-gumb--glavni np-gumb--velik" onClick={() => onZacni(naslednja)}>
          {naslednja.miza === miza ? 'Nadaljuj' : 'Začni'} {naslednja.zaporedje}. tekmo · {naslednja.igralec1.priimek} – {naslednja.igralec2.priimek}
        </button>
      ) : (
        <p className="np-caka__besedilo">
          {s.igre.some((i) => i.stanje === 'CAKA' && i.miza === null) ? 'Počakaj: igralci naslednje tekme še igrajo na drugi mizi.'
            : s.igre.some((i) => i.stanje === 'CAKA') ? 'Preostale tekme se igrajo na drugi mizi.' : 'Čakam na izid srečanja.'}
        </p>
      )}
    </div>
  )
}

/* Postava srečanja: sodnik jo vpiše z vodjema ekip (mesta po formatu, igralci iz kadra,
   par za dvojice, kjer ga je treba izbrati). Potrebuje povezavo: postava ustvari tekme
   srečanja na strežniku. */
function PostavaZaslon({ s, izbira, povezava, onPotrdi }: {
  s: SrecanjeNapraveDto; izbira: PostavaIzbiraDto; povezava: boolean
  onPotrdi: (mesta: PostavaVnos['mesta']) => Promise<void>
}) {
  const [mesta, nastaviMesta] = useState<Record<string, number | null>>({})
  const [dvojice, nastaviDvojice] = useState<Record<Stran, number[]>>({ 1: [], 2: [] })
  const [napaka, nastaviNapako] = useState<string | null>(null)
  const [posiljam, nastaviPosiljam] = useState(false)
  const strani = [
    { st: 1 as Stran, ekipa: s.ekipa1, pozicije: izbira.mesta1, kader: izbira.kader1 },
    { st: 2 as Stran, ekipa: s.ekipa2, pozicije: izbira.mesta2, kader: izbira.kader2 },
  ]
  const izbrani = (st: Stran, pozicije: string[]) =>
    pozicije.map((poz) => mesta[`${st}-${poz}`]).filter((id): id is number => id != null)
  const par = (st: Stran, pozicije: string[]) => dvojice[st].filter((id) => izbrani(st, pozicije).includes(id))
  const izbiraPara = izbira.imaDvojice && izbira.izbiraDvojice
  const popolna = strani.every((x) => x.pozicije.every((poz) => mesta[`${x.st}-${poz}`] != null))
    && (!izbiraPara || strani.every((x) => par(x.st, x.pozicije).length === 2))

  const potrdi = async () => {
    const vnos: PostavaVnos['mesta'] = strani.flatMap((x) => x.pozicije.map((poz) => {
      const id = mesta[`${x.st}-${poz}`] as number
      return {
        stran: x.st === 1 ? 'DOMACI' as const : 'GOST' as const,
        pozicija: poz,
        idIgralec: id,
        vDvojici: izbira.imaDvojice && (!izbira.izbiraDvojice || par(x.st, x.pozicije).includes(id)),
      }
    }))
    nastaviPosiljam(true)
    nastaviNapako(null)
    try {
      await onPotrdi(vnos)
    } catch (e) {
      nastaviNapako(opisNapake(e))
    } finally {
      nastaviPosiljam(false)
    }
  }

  return (
    <div className="np-postava">
      <p className="np-postava__naslov">Postava srečanja</p>
      <p className="np-drobno">
        Vpiši jo z vodjema ekip. Ko jo potrdiš, se srečanje začne; pozneje jo lahko spremeni samo organizator.
      </p>
      <div className="np-postava__strani">
        {strani.map((x) => (
          <div key={x.st} className="np-postava__stran">
            <p className="np-postava__ekipa">{x.ekipa}</p>
            {x.pozicije.map((poz) => (
              <div key={poz} className="np-postava__mesto">
                <span className="np-postava__crka">{poz}</span>
                <div className="np-postava__igralci">
                  {x.kader.map((c) => {
                    const izbran = mesta[`${x.st}-${poz}`] === c.id
                    const drugje = !izbran && x.pozicije.some((q) => q !== poz && mesta[`${x.st}-${q}`] === c.id)
                    return (
                      <button key={c.id} type="button" disabled={drugje} aria-pressed={izbran}
                        className={`np-izbira${izbran ? ' np-izbira--izbrana' : ''}`}
                        onClick={() => nastaviMesta((m) => ({ ...m, [`${x.st}-${poz}`]: izbran ? null : c.id }))}>
                        {c.priimek} {c.ime.charAt(0)}.
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
            {izbiraPara && (
              <div className="np-postava__mesto">
                <span className="np-postava__crka np-postava__crka--dvojice">Dvojice</span>
                <div className="np-postava__igralci">
                  {x.pozicije.filter((poz) => mesta[`${x.st}-${poz}`] != null).map((poz) => {
                    const id = mesta[`${x.st}-${poz}`] as number
                    const c = x.kader.find((k) => k.id === id)
                    const v = par(x.st, x.pozicije).includes(id)
                    return (
                      <button key={poz} type="button" aria-pressed={v}
                        className={`np-izbira${v ? ' np-izbira--izbrana' : ''}`}
                        onClick={() => nastaviDvojice((d) => ({
                          ...d,
                          [x.st]: v ? d[x.st].filter((y) => y !== id) : [...par(x.st, x.pozicije), id].slice(-2),
                        }))}>
                        {poz} · {c?.priimek}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
      {!povezava && <p className="np-caka__opozorilo">Za postavo je potrebna povezava s strežnikom.</p>}
      {napaka && <p className="np-caka__opozorilo">{napaka}</p>}
      <button type="button" className="np-gumb np-gumb--glavni np-gumb--velik" disabled={!popolna || posiljam || !povezava}
        onClick={() => void potrdi()}>
        Potrdi postavo
      </button>
    </div>
  )
}

/* ---------- priprava tablice (zaklep, V82) ---------- */

/* Vodnik za organizatorja: namestitev aplikacije sodnika in pripenjanje zaslona na
   Androidu (sodnik brez PIN-a ne more iz Turnirka). */
function PripravaTablice({ prikaz, zapri }: { prikaz: Prikaz; zapri: () => void }) {
  const namestitev = useNamestitev()
  const namescena = prikaz !== 'BRSKALNIK'
  return (
    <div className="np-plast" onClick={zapri}>
      <div className="np-plast__okno np-priprava" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <p className="np-plast__naslov">Priprava tablice</p>
        <p className="np-drobno">
          Enkrat pred turnirjem. Ko je Turnirko pripet, sodnik ne more ven: Domov, Nazaj, nedavne aplikacije in
          obvestila ne delujejo, dokler organizator ne vpiše PIN-a.
        </p>
        <ol className="np-priprava__koraki">
          <li className={namescena ? 'np-priprava__korak--narejeno' : undefined}>
            <strong>Namesti aplikacijo »Turnirko sodnik«.</strong>{' '}
            {namescena ? 'Narejeno: Turnirko teče kot aplikacija.'
              : namestitev.namescena ? 'Nameščena. Zapri Chrome in jo odpri z ikono »Sodnik« na začetnem zaslonu; miza ostane povezana.'
              : namestitev.lahko ? (
                <button type="button" className="np-gumb np-gumb--glavni" onClick={() => void namestitev.namesti()}>
                  Namesti
                </button>
              ) : 'V Chromu odpri meni (tri pike zgoraj desno) in izberi »Namesti aplikacijo« ali »Dodaj na začetni zaslon«. Nato jo odpri z ikono »Sodnik«; miza ostane povezana.'}
          </li>
          <li>
            <strong>Vklopi pripenjanje aplikacij</strong> (enkrat na tablici). V Nastavitvah v iskalnik vpiši
            »pripni« (Samsung: Varnost in zasebnost → Več varnostnih nastavitev → Pripni aplikacije). Vklopi tudi
            »Pred odpenjanjem zahtevaj PIN«; tablica mora imeti PIN za zaklep zaslona.
          </li>
          <li>
            <strong>Pripni Turnirko.</strong> V odprtem Turnirku odpri nedavne aplikacije (gumb Nedavne ali poteg od
            spodaj navzgor in zadrži), tapni ikono Turnirka nad oknom in izberi »Pripni«.
          </li>
          <li>
            <strong>Ob koncu turnirja odpni.</strong> Pri gumbih zadrži Nazaj in Nedavne hkrati, pri potezah povleci od
            spodaj navzgor in zadrži; nato vpiši PIN.
          </li>
        </ol>
        <p className="np-drobno">Še: vklopi »Ne moti«, da obvestila ne prekinjajo sodnika, in imej polnilec pri mizi.</p>
        {!namescena && document.fullscreenEnabled && (
          <button type="button" className="np-gumb np-gumb--siroko" onClick={() => {
            void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => undefined)
            zapri()
          }}>
            Telefon sodnika: samo čez cel zaslon
          </button>
        )}
        <button type="button" className="np-gumb np-gumb--tiho" onClick={zapri}>Zapri</button>
      </div>
    </div>
  )
}
