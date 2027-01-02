/* Podroben pogled lige, smer »Zapisnik«: dokument od zgoraj navzdol.

   Glava strani nosi stanje lige (značka, naslednje kolo, napredek) in dejanji;
   pravila so se z nje umaknila v modalno okno, ker so referenca in ne to, kar
   gledalec ob prihodu išče. Sledijo piramida sezone (kam liga vodi in od kod
   nanjo napredujejo), lestvica s formo (klik na ekipo odpre okno z njenim
   kadrom in srečanji) ter razpored, po katerem se lista po kolih namesto
   izpisa vseh kol naenkrat.

   Postavitev mora zdržati lige različnih velikosti (4 do 16+ ekip), povezane in
   samostojne lige ter ligo v pripravi (takrat lestvice in razporeda še ni in se
   sekciji ne izrišeta prazni). */
import { Fragment, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { igralciApi, klubiApi, ligeApi } from '../api/zahteve'
import type { EkipaDto, LestvicaEkipeDto, LigaDto, SrecanjeDto } from '../api/tipi'
import { OZNAKE_FORMAT, OZNAKE_RAVEN, igralcevFormata, nizovZaZmago } from '../api/tipi'
import { VodenjeSTablicamiOkno } from '../komponente/VecerOkna'
import { useBranjeZapisnikovNaVoljo } from '../pomozno/useBranjeZapisnikov'
import { useAvtentikacija, type TekmovanjeDostopa } from '../avtentikacija/AvtentikacijaKontekst'
import {
  GlavaDejanja,
  GlavaNaslov,
  GlavaZavihki,
  useNazaj,
} from '../komponente/GlavaTelefona'
import { EkipaLigeOkno, izidZaEkipo, type IzidEkipe } from '../komponente/EkipaLigeOkno'
import { GumbSpremljanja } from '../komponente/GumbSpremljanja'
import { usePremiumOglas } from '../komponente/PremiumOglasKontekst'
import { IzbirnikIgralca } from '../komponente/IzbirnikIgralca'
import { IzbirnikKluba } from '../komponente/IzbirnikKluba'
import { KoncnicaLige } from '../komponente/KoncnicaLige'
import { KvalifikacijeOkno } from '../komponente/KvalifikacijeOkno'
import { LestviceLige } from '../komponente/LestviceLige'
import { LigaObrazecOkno } from '../komponente/LigaObrazecOkno'
import { LogotipOkno } from '../komponente/LogotipOkno'
import { LogotipTekmovanja } from '../komponente/LogotipTekmovanja'
import { OrganizatorjiOkno } from '../komponente/OrganizatorjiOkno'
import { PokroviteljiOkno } from '../komponente/PokroviteljiOkno'
import { PokroviteljiTrak } from '../komponente/PokroviteljiTrak'
import { MeniDejanj } from '../komponente/MeniDejanj'
import { ModalnoOkno } from '../komponente/ModalnoOkno'
import { PotrditvenoOkno } from '../komponente/PotrditvenoOkno'
import { PreimenovanjeEkipe, PreimenujEkipoOkno } from '../komponente/PreimenovanjeEkipe'
import { PrehodiOkno } from '../komponente/PrehodiOkno'
import { NapakaPoizvedbe } from '../komponente/NapakaPoizvedbe'
import { OpozoriloOsvezitve } from '../komponente/OpozoriloOsvezitve'
import { RocniZrebOkno } from '../komponente/RocniZrebOkno'
import { POJASNILO_ROCNEGA_ZREBA, ZrebOblacek } from '../komponente/ZrebOblacek'
import { NastavitveZanimivosti } from '../komponente/NastavitveZanimivosti'
import { ZanimivostiTekmovanja } from '../komponente/ZanimivostiTekmovanja'
import { SporociloNapake } from '../komponente/SporociloNapake'
import { SrecanjaVZivo } from '../komponente/SrecanjaVZivo'
import { TerminiOkno } from '../komponente/TerminiOkno'
import { Namig } from '../pomoc/Namig'
import { ZnackaStatusa, ZnackaVNaslovu } from '../komponente/Znacka'
import {
  danesIso,
  ligaVMestniku,
  ligaVTozilniku,
  oblikujDanMesec,
  oblikujTermin,
  oblikujUro,
  potekKol,
} from '../pomozno/oblikovanje'
import { imeLigeSSezono, useNaslovStrani } from '../pomozno/naslovStrani'
import { zabeleziOgledLige } from '../pomozno/ogledaneLige'
import { useSpremljanjeLig } from '../pomozno/spremljaneLige'
import { KOLO_BREZ_TERMINA, opisPrestavitve, terminKola, vKolih } from '../pomozno/prestavitve'
import { odigranihTekemLige, PRAG_ZANIMIVOSTI } from '../pomozno/zanimivosti'
import { intervalOsvezevanja, jeVZivo, prikazStrani } from '../pomozno/osvezevanje'
import { useLigaVZivo } from '../pomozno/srecanjeVZivo'
import { useTelefon } from '../pomozno/telefon'

/* Faza tekmovanja v ligi: redni del (lestvica) ali končnica (serije) - izbira
   se ponudi samo ligi, ki ima končnico po pravilih (V28). */
type Faza = 'REDNI' | 'KONCNICA'

/* Na telefonu tri sekcije ne gredo eno pod drugo brez neskončnega drsenja, zato
   se lestvica in razpored menjata z zavihki. Preklop je CSS (v širokem pogledu
   sta obe sekciji vidni), stanje pa vseeno živi tu, ker si ga zavihka delita.
   »Zanimivosti« so izjema: tudi v širokem pogledu so svoj pogled in ne tretji
   stolpec — zgodbe o sezoni se ne berejo ob lestvici, ampak namesto nje. */
type MobilniPogled = 'LESTVICA' | 'RAZPORED' | 'KONCNICA' | 'PIRAMIDA' | 'ZANIMIVOSTI'

export function LigaStran() {
  const { id } = useParams()
  const idLiga = Number(id)
  const { smemUrejati, jeAdmin } = useAvtentikacija()
  const zapisnikiNaVoljo = useBranjeZapisnikovNaVoljo()
  const jeTelefon = useTelefon()
  /* Na telefonu glava strani ni nosila konteksta (samo logotip), ker stran
     kavlja ni klicala - gledalec ni imel poti nazaj na seznam lig. Kontekst
     uporabnika ob puščici ostane: liga glavnega dejanja v glavi nima. */
  useNazaj('/lige', 'Lige', true)

  const liga = useQuery({ queryKey: ['liga', idLiga], queryFn: () => ligeApi.najdi(idLiga) })
  /* Dokler liga teče, se razpored osvežuje sam - rezultati srečanj prihajajo
     med večerom. Zaključena liga se ne spreminja. */
  const srecanja = useQuery({
    queryKey: ['srecanja', idLiga],
    queryFn: () => ligeApi.srecanja(idLiga),
    refetchInterval: intervalOsvezevanja(liga.data?.status),
  })
  /* Srečanja na tablicah (V91); blok se pokaže, samo kadar se kaj igra. */
  const vZivo = useLigaVZivo(idLiga, jeVZivo(liga.data?.status))
  /* Piramido sestavimo iz povezav "višja liga" v seznamu lig; seznam je isti kot
     na strani /lige, zato je pogosto že v predpomnilniku. */
  const lige = useQuery({ queryKey: ['lige'], queryFn: ligeApi.seznam })

  const [faza, nastaviFazo] = useState<Faza>('REDNI')
  /* null = kola še ni izbral človek; takrat velja privzetek (prvo neodigrano). */
  const [rocnoKolo, nastaviKolo] = useState<number | null>(null)
  const [pravilaOdprta, nastaviPravilaOdprta] = useState(false)
  const [ekipeOdprte, nastaviEkipeOdprte] = useState(false)
  const [obrazecOdprt, nastaviObrazecOdprt] = useState(false)
  const [prehodiOdprti, nastaviPrehodiOdprte] = useState(false)
  const [terminiOdprti, nastaviTerminiOdprte] = useState(false)
  const [razveljavitevOdprta, nastaviRazveljavitev] = useState(false)
  const [mobilniPogled, nastaviMobilniPogled] = useState<MobilniPogled>('LESTVICA')
  /* Meja, za katero je odprto okno »Ustvari kvalifikacije«. */
  const [kvalifikacijeZa, nastaviKvalifikacijeZa] = useState<MejaKvalifikacij | null>(null)
  const [razveljavitevKvalOdprta, nastaviRazveljavitevKval] = useState(false)
  const [logotipOdprt, nastaviLogotipOdprt] = useState(false)
  const [tabliceOdprte, nastaviTabliceOdprte] = useState(false)
  const [pokroviteljiOdprti, nastaviPokrovitelje] = useState(false)
  const [organizatorjiOdprti, nastaviOrganizatorje] = useState(false)

  /* Zanimivosti se naložijo šele, ko gledalec odpre zavihek — poizvedba je
     nekaj skupinskih seštevkov čez vse tekme lige in strani z lestvico ne sme
     obremeniti. Kavelj mora stati NAD zgodnjimi return-i (pravila kavljev);
     ali je zavihek sploh ponujen, odloči šele imaZanimivosti spodaj. */
  const zanimivosti = useQuery({
    queryKey: ['liga', idLiga, 'statistika'],
    queryFn: () => ligeApi.statistika(idLiga),
    enabled: mobilniPogled === 'ZANIMIVOSTI',
    refetchInterval: intervalOsvezevanja(liga.data?.status),
  })

  /* Ligo se spremlja tam, kjer se jo najde — sicer bi moral gledalec izbor
     sestavljati po spominu v oknu na domači strani. Gost izbora nima: isti
     gumb mu odpre kratko registracijo, po kateri račun to ligo spremlja in po
     vsakem kolu dobi izide po e-pošti (to je razlog za račun). */
  const { jePrijavljen, spremljam, preklopi } = useSpremljanjeLig()
  const { odpriRegistracijo } = usePremiumOglas()
  const spremljajAliRacun = (ime: string) => {
    if (jePrijavljen) preklopi(idLiga)
    else odpriRegistracijo({ izvor: 'spremljanje', liga: { id: idLiga, ime } })
  }

  const odjemalec = useQueryClient()

  /* Okno ekipe živi v naslovu (?ekipa=12): igralec si povezavo do srečanj
     svoje ekipe deli v skupini ekipe, gumb nazaj (na telefonu kretnja) pa
     okno zapre in ne odpelje s strani. Zato odprtje doda zapis v zgodovino,
     zaprtje pa se vrne nanj - razen kadar je gledalec prišel naravnost po
     povezavi z ?ekipa=; tam bi korak nazaj zapustil stran, zato se parameter
     samo pobriše. */
  const [naslov, nastaviNaslov] = useSearchParams()
  const lokacija = useLocation()
  const navigiraj = useNavigate()
  const ekipaIzNaslova = Number(naslov.get('ekipa'))
  const odprtaEkipa =
    Number.isInteger(ekipaIzNaslova) && ekipaIzNaslova > 0 ? ekipaIzNaslova : null
  /* Escape in klik na zastor lahko prideta dvakrat, preden zgodovina dohiti
     prvi korak nazaj - drugi bi odpeljal s strani. */
  const zaprtZapis = useRef<string | null>(null)

  const odpriEkipo = (idEkipa: number) => {
    const nov = new URLSearchParams(naslov)
    nov.set('ekipa', String(idEkipa))
    nastaviNaslov(nov, { state: { ekipaSStrani: true } })
  }
  const zapriEkipo = () => {
    if (zaprtZapis.current === lokacija.key) return
    zaprtZapis.current = lokacija.key
    if ((lokacija.state as { ekipaSStrani?: boolean } | null)?.ekipaSStrani) {
      navigiraj(-1)
      return
    }
    const nov = new URLSearchParams(naslov)
    nov.delete('ekipa')
    nastaviNaslov(nov, { replace: true })
  }

  /* Razveljavitev razporeda vrne ligo v pripravo — ekipe in kader ostanejo,
     srečanja (in z njimi termini kol) pa gredo. Kavelj mora stati nad zgodnjimi
     return-i; ali je dejanje sploh ponujeno, odloči nobenoOdigrano spodaj. */
  const razveljavi = useMutation({
    mutationFn: () => ligeApi.razveljaviRazpored(idLiga),
    onSuccess: () => {
      odjemalec.invalidateQueries({ queryKey: ['srecanja', idLiga] })
      odjemalec.invalidateQueries({ queryKey: ['liga', idLiga] })
      odjemalec.invalidateQueries({ queryKey: ['lestvica', idLiga] })
      odjemalec.invalidateQueries({ queryKey: ['lige'] })
      odjemalec.invalidateQueries({ queryKey: ['domov-lige'] })
    },
  })

  /* Kvalifikacije se razveljavijo v celoti (liga z ekipami gre), zato stran
     po njej odpelje na višjo ligo, iz katere so nastale. */
  const razveljaviKval = useMutation({
    mutationFn: () => ligeApi.razveljaviKvalifikacije(idLiga),
    onSuccess: () => {
      odjemalec.invalidateQueries({ queryKey: ['lige'] })
      odjemalec.removeQueries({ queryKey: ['liga', idLiga] })
      const visja = liga.data?.idKvalifikacijeVisja
      navigiraj(visja != null ? `/lige/${visja}` : '/lige', { replace: true })
    },
  })

  /* Naslov zavihka: ime lige s sezono, z odprtim oknom ekipe pa ekipa - tako
     kot predogled povezave, ki ga za isti naslov sestavi strežnik. */
  const imeOdprteEkipe =
    odprtaEkipa == null
      ? null
      : (srecanja.data ?? []).find((s) => s.idEkipaDomaci === odprtaEkipa)?.domaci
        ?? (srecanja.data ?? []).find((s) => s.idEkipaGost === odprtaEkipa)?.gost
        ?? null
  useNaslovStrani(
    liga.data
      ? imeOdprteEkipe
        ? `${imeOdprteEkipe} · ${liga.data.ime}`
        : imeLigeSSezono(liga.data.ime, liga.data.sezona)
      : null,
  )

  /* Gost izbora spremljanih lig nima (ta je last računa), zato mu sklop "Moje
     lige" na domači strani pokaže lige, ki si jih je nazadnje ogledal. */
  useEffect(() => {
    if (Number.isInteger(idLiga) && idLiga > 0) zabeleziOgledLige(idLiga)
  }, [idLiga])

  /* Neuspela OSVEŽITEV ne zamenja strani: podatki, ki so že na zaslonu,
     ostanejo, napako pove OpozoriloOsvezitve (pravilo: prikazStrani). */
  const prikaz = prikazStrani(liga)
  if (prikaz === 'nalaganje') return <p className="obvestilo">Nalaganje …</p>
  if (prikaz === 'brez-povezave') return <p className="obvestilo">Ni povezave — počakaj na signal.</p>
  if (prikaz === 'napaka') return <NapakaPoizvedbe poizvedba={liga} kaj="lige" />
  if (!liga.data) return <p className="obvestilo">Te lige ni (več).</p>

  const l = liga.data
  /* Organizator sme urejati svojo (ali klubsko) ligo, admin vse - razen
     uvožene: vir resnice je zveza (strežnik mutacijo zavrne). Opis lige v
     piramidi (prehodi) vir ne pozna, zato ga lastnik ureja tudi pri uvoženi. */
  const smemPoLastnistvu = smemUrejati(l.idLastnik, l.idKlubLastnik, { vrsta: 'liga', id: l.id })
  const uvozena = l.vir != null
  const smem = smemPoLastnistvu && !uvozena
  const vPripravi = l.dejanskiStatus === 'PRIPRAVA'
  /* Redni del in končnica sta ločena: tekme serij nosijo krog končnice in ne
     kola rednega dela, zato bi v razporedu padle v 1. in 2. kolo. */
  const vsiRedni = (srecanja.data ?? []).filter((s) => s.idSerija == null)
  /* Prestavljeno srečanje brez novega termina ne sodi v noben dan: kola ga ne
     kažejo in ne štejejo, razpored pa ga našteje pod »?« na koncu traku kol. */
  const cakajoca = vsiRedni.filter((s) => s.cakaNaTermin)
  const vsa = vKolih(vsiRedni)
  const tekmeKoncnice = (srecanja.data ?? []).filter((s) => s.idSerija != null)
  const imaRazpored = vsiRedni.length > 0
  const imaKoncnico = l.koncnicaEkip != null

  /* Napredek lige pove strežnik (LigaDto, PotekLige): kolo je odigrano, ko je
     njegov datum mimo, naslednje pa je prvo, ki ga termin še ni prehitel. Isto
     pravilo velja na domači strani in v seznamu lig. Prej je stran štela kolo
     šele, ko je bilo končano VSAKO srečanje — ob enem nevpisanem izidu je
     glava tedne kazala »naslednje 24. 9.«, ko je bil 24. 9. že zdavnaj mimo. */
  const kola = [...new Set(vsa.map((s) => s.kolo))].sort((a, b) => a - b)
  const odigranaKola = new Set(l.odigranaKola)
  const koloOdigrano = (k: number) => odigranaKola.has(k)
  const odigranihKol = l.odigranihKol
  const naslednjeKolo = l.naslednje?.kolo ?? null
  /* Kvalifikacije in končnica nastanejo iz KONČNE lestvice, zato tu ne zadošča
     datum: redni del je končan, ko je vpisan izid vsakega srečanja. */
  const vseKoncano = vsiRedni.every((s) => s.status === 'KONCANO')
  /* Razpored se sme razveljaviti, dokler se ni začelo nobeno srečanje: prepis
     papirnatega žreba je dolg in tipkarska napaka se odkrije šele, ko jo kdo
     prebere. Postavljeno srečanje (POTEKA) ima že tekme in morda rezultate,
     zato tam vrata zapre tudi strežnik. */
  const nobenoOdigrano = imaRazpored && vsiRedni.every((s) => s.status === 'RAZPORED')

  /* Ob prihodu na stran je izbrano naslednje kolo (to gledalec išče), sicer
     zadnje. Ročno izbiro spustimo, če je razpored medtem prišel drugačen. */
  const privzetoKolo = naslednjeKolo ?? kola[kola.length - 1] ?? 1
  /* »?« velja, dokler je kaj brez termina - ko organizator vpiše zadnji dan,
     gumba ni več in stran se vrne na privzeto kolo. */
  const brezTerminaIzbrano = rocnoKolo === KOLO_BREZ_TERMINA && cakajoca.length > 0
  const kolo = brezTerminaIzbrano
    ? KOLO_BREZ_TERMINA
    : rocnoKolo != null && kola.includes(rocnoKolo)
      ? rocnoKolo
      : privzetoKolo
  /* Zapisniki za bralnik (V79): organizator lige z dvema igralcema na ekipo natisne
     zapisnike kola in jih po kolu fotografira (docs/pravila/branje-zapisnikov.md). */
  const zaBralnik = smem && imaRazpored && zapisnikiNaVoljo && igralcevFormata(l.formatSrecanja) === 2
  const koloZapisnikov = kolo === KOLO_BREZ_TERMINA ? privzetoKolo : kolo

  /* Zavihek se ponudi, ko je odigranih dovolj tekem (isti prag kot pri turnirju
     in v zaledju). Merilo ni celo kolo: v ligi, kjer se ekipe menjajo za
     termine, je v vsakem kolu še kakšno srečanje neodigrano in zavihka dolgo ni. */
  const imaZanimivosti = odigranihTekemLige(vsa) >= PRAG_ZANIMIVOSTI

  const zanimivostiVsebina = (
    <>
      {/* Kaj vidijo ostali - samo lastniku in adminu; gost ga ne dobi. */}
      {smemPoLastnistvu && <NastavitveZanimivosti vrsta="liga" id={idLiga} />}
      <NapakaPoizvedbe poizvedba={zanimivosti} kaj="zanimivosti" />
      {zanimivosti.isPending && <p className="obvestilo">Nalaganje …</p>}
      {zanimivosti.data && <ZanimivostiTekmovanja podatki={zanimivosti.data} jeLiga />}
    </>
  )

  const nivojiPiramide = lige.data ? piramidaLig(l, lige.data) : []
  /* Samostojna liga (nima višje in nobena ne kaže nanjo) piramide ne dobi -
     ena sama vrstica z eno ligo ne pove nič. */
  const kaziPiramido = nivojiPiramide.length > 1 || (nivojiPiramide[0]?.lige.length ?? 0) > 1

  /* Kvalifikacije (V41): liga je lahko sama liga kvalifikacij (nosi obe ligi,
     med katerima se igra) ali navadna liga z mejami do sosednjih lig, prek
     katerih jih igra. */
  const jeKval = l.idKvalifikacijeVisja != null
  const redniDelKoncan = imaRazpored && vseKoncano
  const meje = mejeKvalifikacij(l, lige.data ?? [], smemUrejati)
  const kvalifikacijeVPiramidi = (lige.data ?? []).filter(
    (k) => k.idKvalifikacijeVisja != null
      && nivojiPiramide.some((n) => n.lige.some((x) => x.id === k.idKvalifikacijeVisja)),
  )
  /* Razveljaviti jih je mogoče, dokler se ni začelo nobeno srečanje — pari in
     mala liga enako. */
  const kvalNedotaknjene = jeKval && (srecanja.data ?? []).every((s) => s.status === 'RAZPORED')
  const lestvicaDodatki = (
    <UstvariKvalifikacije
      meje={meje}
      redniDelKoncan={redniDelKoncan}
      onUstvari={nastaviKvalifikacijeZa}
    />
  )

  /* Okno se izriše le za ekipo, ki v ligi res igra - parameter v naslovu je
     lahko star ali vpisan na roke. */
  const ekipaVLigi =
    odprtaEkipa != null &&
    vsa.concat(tekmeKoncnice).some(
      (s) => s.idEkipaDomaci === odprtaEkipa || s.idEkipaGost === odprtaEkipa,
    )

  /* Okna so ista na obeh širinah - razlikuje se le, od kod se odprejo
     (na telefonu iz zavihka »Pravila« oz. menija »⋯«). */
  const okna = (
    <>
      {/* Logotip je prikaz, ne pravilo: lastnik ga sme tudi pri uvoženi ligi
          in v vsakem stanju (kot skrite razdelke Zanimivosti). */}
      {logotipOdprt && (
        <LogotipOkno
          vrsta="liga"
          id={idLiga}
          ime={l.sezona ? `${l.ime} · ${l.sezona}` : l.ime}
          logotip={l.logotip}
          onZapri={() => nastaviLogotipOdprt(false)}
        />
      )}

      {pokroviteljiOdprti && (
        <PokroviteljiOkno
          vrsta="liga"
          id={idLiga}
          ime={l.sezona ? `${l.ime} · ${l.sezona}` : l.ime}
          onZapri={() => nastaviPokrovitelje(false)}
        />
      )}

      {jeAdmin && organizatorjiOdprti && (
        <OrganizatorjiOkno
          vrsta="liga"
          id={idLiga}
          ime={l.sezona ? `${l.ime} · ${l.sezona}` : l.ime}
          onZapri={() => nastaviOrganizatorje(false)}
        />
      )}

      {pravilaOdprta && (
        <PravilaOkno
          liga={l}
          lahkoUreja={vPripravi && smem}
          smemUrejatiPrehode={smemPoLastnistvu && !jeKval}
          nizje={nizjeLige(l, lige.data ?? [])}
          onUredi={() => {
            nastaviPravilaOdprta(false)
            nastaviObrazecOdprt(true)
          }}
          onUrediPrehode={() => {
            nastaviPravilaOdprta(false)
            nastaviPrehodiOdprte(true)
          }}
          onZapri={() => nastaviPravilaOdprta(false)}
        />
      )}

      {/* Prehodi niso pravilo tekmovanja, ampak opis sezone - zato jih sme
          lastnik urejati tudi po žrebu, ko so pravila že zaklenjena. */}
      {prehodiOdprti && (
        <PrehodiOkno
          liga={l}
          vse={lige.data ?? []}
          onZapri={() => nastaviPrehodiOdprte(false)}
          onShranjeno={() => {
            odjemalec.invalidateQueries({ queryKey: ['liga', idLiga] })
            /* Spremenile so se lahko tudi nižje lige, zato cel seznam. */
            odjemalec.invalidateQueries({ queryKey: ['lige'] })
          }}
        />
      )}

      {ekipaVLigi && odprtaEkipa != null && (
        <EkipaLigeOkno
          liga={l}
          idEkipa={odprtaEkipa}
          srecanja={srecanja.data ?? []}
          onZapri={zapriEkipo}
        />
      )}

      {ekipeOdprte && (
        <EkipeKaderOkno idLiga={idLiga} onZapri={() => nastaviEkipeOdprte(false)} />
      )}

      {/* Termini prav tako niso pravilo tekmovanja: kolo se prestavi tudi
          sredi sezone, ko so pravila že zaklenjena. */}
      {terminiOdprti && (
        <TerminiOkno
          liga={l}
          srecanja={vsiRedni}
          onZapri={() => nastaviTerminiOdprte(false)}
          onShranjeno={() => {
            odjemalec.invalidateQueries({ queryKey: ['srecanja', idLiga] })
            /* Glava strani nosi »naslednje kolo <datum>«, domača stran pa
               povzetek lige - oba berta iste termine. */
            odjemalec.invalidateQueries({ queryKey: ['liga', idLiga] })
            odjemalec.invalidateQueries({ queryKey: ['domov-lige'] })
          }}
        />
      )}

      {tabliceOdprte && <VodenjeSTablicamiOkno liga={l} onZapri={() => nastaviTabliceOdprte(false)} />}

      {/* Nepovratno dejanje: srečanja gredo, liga se vrne v pripravo. Ponujeno
          je samo, dokler se ni začelo nobeno srečanje. */}
      {razveljavitevOdprta && (
        <PotrditvenoOkno
          naslov="Razveljavi razpored"
          sporocilo={
            'Vsa srečanja lige se zbrišejo skupaj s termini kol, liga pa se vrne v pripravo. '
            + 'Ekipe in kader ostanejo. Nato lahko razpored vpišeš ali izžrebaš znova.'
          }
          besedaPotrditve="Razveljavi razpored"
          onPotrdi={() => razveljavi.mutate()}
          onZapri={() => nastaviRazveljavitev(false)}
        />
      )}

      {obrazecOdprt && (
        <LigaObrazecOkno
          liga={l}
          onZapri={() => nastaviObrazecOdprt(false)}
          onShranjeno={() => {
            odjemalec.invalidateQueries({ queryKey: ['liga', idLiga] })
            odjemalec.invalidateQueries({ queryKey: ['lige'] })
          }}
        />
      )}

      {kvalifikacijeZa && (
        <KvalifikacijeOkno
          visja={kvalifikacijeZa.visja}
          nizja={kvalifikacijeZa.nizja}
          onZapri={() => nastaviKvalifikacijeZa(null)}
        />
      )}

      {/* Nepovratno: liga kvalifikacij gre z ekipami vred; ponujeno samo,
          dokler se ni začelo nobeno srečanje. */}
      {razveljavitevKvalOdprta && (
        <PotrditvenoOkno
          naslov="Razveljavi kvalifikacije"
          sporocilo={
            'Liga kvalifikacij se zbriše skupaj z ekipami in srečanji. Lestvici obeh lig '
            + 'ostaneta nedotaknjeni; kvalifikacije lahko nato ustvariš znova.'
          }
          besedaPotrditve="Razveljavi kvalifikacije"
          onPotrdi={() => razveljaviKval.mutate()}
          onZapri={() => nastaviRazveljavitevKval(false)}
        />
      )}
    </>
  )

  if (jeTelefon) {
    const delez = imaRazpored ? Math.round((odigranihKol / kola.length) * 100) : 0
    return (
      <section className={'liga' + (imaRazpored ? ' stran-mobi--zavihki' : '')}>
        {/* Glavnega dejanja liga nima, zato gre vse urejevalsko pod »⋯«:
            gumba »Pravila« in »Ekipe in kader« sta se s tem umaknila izpod
            naslova, kjer sta lestvico potiskala pod rob zaslona. Preklop
            spremljanja pa ni urejanje (sme ga vsak prijavljen) in je premalo
            globoko za meni — stoji ob njem. */}
        <GlavaDejanja>
          <GumbSpremljanja
            ime={l.ime}
            slog="glava"
            spremljam={jePrijavljen && spremljam(idLiga)}
            naPreklop={() => spremljajAliRacun(l.ime)}
          />
          {smem && (
            <MeniDejanj naslov="Dejanja lige">
              {(zapri) => (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    className="uporabnik-meni__postavka"
                    disabled={vPripravi}
                    onClick={() => {
                      zapri()
                      nastaviEkipeOdprte(true)
                    }}
                  >
                    Ekipe in kader
                    {vPripravi && (
                      <span className="uporabnik-meni__pojasnilo">
                        V pripravi jih ureja sekcija na strani
                      </span>
                    )}
                  </button>
                  {/* Termini se za razliko od pravil ne zaklenejo - kolo se
                      prestavi tudi sredi sezone - a seznama kol pred žrebom
                      ni; do takrat jih nosi obrazec lige (prvo kolo + razmik). */}
                  <button
                    type="button"
                    role="menuitem"
                    className="uporabnik-meni__postavka"
                    disabled={!imaRazpored}
                    onClick={() => {
                      zapri()
                      nastaviTerminiOdprte(true)
                    }}
                  >
                    Termini kol
                    {!imaRazpored && (
                      <span className="uporabnik-meni__pojasnilo">
                        Na voljo, ko je razpored generiran
                      </span>
                    )}
                  </button>
                  {/* Ligaški večer na tablicah (V91): srečanja obstajajo šele po žrebu. */}
                  {imaRazpored && (
                    <button
                      type="button"
                      role="menuitem"
                      className="uporabnik-meni__postavka"
                      onClick={() => {
                        zapri()
                        nastaviTabliceOdprte(true)
                      }}
                    >
                      Vodenje s tablicami
                    </button>
                  )}
                  {/* Zapisniki za bralnik (V79): na telefonu je glavno slikanje po kolu. */}
                  {zaBralnik && (
                    <Link
                      role="menuitem"
                      className="uporabnik-meni__postavka"
                      to="/zapisniki/branje"
                      onClick={zapri}
                    >
                      Branje zapisnikov
                      <span className="uporabnik-meni__pojasnilo">Fotografiraj zapisnike kola</span>
                    </Link>
                  )}
                  {zaBralnik && (
                    <Link
                      role="menuitem"
                      className="uporabnik-meni__postavka"
                      to={`/lige/${idLiga}/zapisniki-kola?kolo=${koloZapisnikov}`}
                      onClick={zapri}
                    >
                      Zapisniki kola za tisk
                    </Link>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    className="uporabnik-meni__postavka"
                    disabled={!vPripravi}
                    onClick={() => {
                      zapri()
                      nastaviObrazecOdprt(true)
                    }}
                  >
                    Uredi pravila
                    {!vPripravi && (
                      <span className="uporabnik-meni__pojasnilo">
                        Zaklenjeno, ker je razpored generiran
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="uporabnik-meni__postavka"
                    onClick={() => {
                      zapri()
                      nastaviLogotipOdprt(true)
                    }}
                  >
                    Logotip
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="uporabnik-meni__postavka"
                    onClick={() => {
                      zapri()
                      nastaviPokrovitelje(true)
                    }}
                  >
                    Pokrovitelji
                  </button>
                  {jeAdmin && (
                    <button
                      type="button"
                      role="menuitem"
                      className="uporabnik-meni__postavka"
                      onClick={() => {
                        zapri()
                        nastaviOrganizatorje(true)
                      }}
                    >
                      Organizatorji
                    </button>
                  )}
                  {/* Razveljavitev se ponudi samo v oknu, ko je še mogoča —
                      trajno ugasnjena postavka bi bila sredi sezone samo šum. */}
                  {nobenoOdigrano && (
                    <button
                      type="button"
                      role="menuitem"
                      className="uporabnik-meni__postavka uporabnik-meni__postavka--nevaren"
                      onClick={() => {
                        zapri()
                        nastaviRazveljavitev(true)
                      }}
                    >
                      Razveljavi razpored
                      <span className="uporabnik-meni__pojasnilo">
                        Liga se vrne v pripravo; ekipe in kader ostanejo
                      </span>
                    </button>
                  )}
                  {kvalNedotaknjene && (
                    <button
                      type="button"
                      role="menuitem"
                      className="uporabnik-meni__postavka uporabnik-meni__postavka--nevaren"
                      onClick={() => {
                        zapri()
                        nastaviRazveljavitevKval(true)
                      }}
                    >
                      Razveljavi kvalifikacije
                      <span className="uporabnik-meni__pojasnilo">
                        Liga kvalifikacij se zbriše; ligi ostaneta
                      </span>
                    </button>
                  )}
                </>
              )}
            </MeniDejanj>
          )}
        </GlavaDejanja>

        {/* Ime, stanje in napredek ostanejo na zaslonu med drsenjem po
            lestvici - pri 390 px je sicer po nekaj potegih vseeno, katero
            ligo gledaš. */}
        <GlavaNaslov>
          {/* Ime zgoraj, sezona pod njim - isti vrstni red kot na namizju. */}
          <div className="glava-telefon__naslov">
            <div className="naslov-z-logotipom naslov-z-logotipom--telefon">
              <LogotipTekmovanja logotip={l.logotip} mesto="telefon" />
              <div>
                <div className="naslov-mobi__vrsta">
                  <h1 className="naslov-mobi naslov-mobi--ena-vrsta">{l.ime}</h1>
                  <ZnackaVNaslovu status={l.status} />
                </div>
                {l.sezona && <span className="naslov-mobi__pod">{l.sezona}</span>}
              </div>
            </div>
            <div className="liga-mobi__stanje">
              {/* Brez odstotka: »odigrano 1 od 6 kol« ga že pove, palica pod
                  vrstico pa ga nariše - z njim se je vrstica pri 375 px lomila. */}
              <span>{stanjeMobi(l, vsa, kola, tekmeKoncnice)}</span>
            </div>
            {imaRazpored && (
              <span className="palica palica--tanka">
                <span className="palica__polnilo" style={{ width: `${delez}%` }} />
              </span>
            )}
          </div>
        </GlavaNaslov>

        {imaRazpored && (
          <GlavaZavihki>
            <ZavihkiTelefona
              zavihki={[
                { kljuc: 'LESTVICA', oznaka: 'Lestvica' },
                { kljuc: 'RAZPORED', oznaka: 'Razpored' },
                ...(imaKoncnico ? [{ kljuc: 'KONCNICA' as const, oznaka: 'Končnica' }] : []),
                /* Piramida je svoj zavihek (odločitev lastnika, sep 2026);
                   prej je stala na dnu zavihka z lestvico. Ponujena je tudi
                   samostojni ligi in tam pove, da piramide ni - zavihek, ki
                   se od lige do lige pojavlja in izginja, bi zmedel. Liga
                   kvalifikacij ni nivo piramide, ampak meja med dvema. */
                /* Zanimivosti pred piramido: v pasu so trije zavihki, ostali gredo
                   pod »Več«. Zanimivosti so vsebina, zaradi katere gledalec odpre
                   ligo, piramida pa kontekst lige, zato na telefonu odide v meni. */
                ...(imaZanimivosti
                  ? [{ kljuc: 'ZANIMIVOSTI' as const, oznaka: 'Zanimivosti' }]
                  : []),
                { kljuc: 'PIRAMIDA', oznaka: jeKval ? 'Med ligama' : 'Piramida lig' },
                /* Pravila niso pogled, ampak referenca - zato okno in ne
                   zavihek z vsebino. */
                { kljuc: 'PRAVILA', oznaka: 'Pravila' },
              ]}
              aktiven={mobilniPogled}
              onIzberi={(kljuc) =>
                kljuc === 'PRAVILA' ? nastaviPravilaOdprta(true) : nastaviMobilniPogled(kljuc)
              }
            />
          </GlavaZavihki>
        )}

        {vPripravi && smem && (
          <EkipeUredi liga={l} onUrediPravila={() => nastaviObrazecOdprt(true)} />
        )}

        {vPripravi && !smem && (
          <p className="obvestilo">
            Liga je v pripravi. Ekipe in kader ureja organizator, razpored pride po žrebu.
          </p>
        )}

        {/* Liga kvalifikacij brez razporeda (pari ali mala liga v pripravi)
            zavihkov nima - med katerima ligama se igra, stoji na vrhu. */}
        {jeKval && !imaRazpored && (
          <OpisKvalifikacij liga={l} napaka={razveljaviKval.error} />
        )}

        {/* Kvalifikacije med ligami imajo samo končnico - brez rednega dela
            zavihkov ni in serije stojijo na strani. */}
        {!imaRazpored && imaKoncnico && <KoncnicaLige liga={l} smem={smem} />}

        {imaRazpored && mobilniPogled === 'KONCNICA' && <KoncnicaLige liga={l} smem={smem} />}

        {imaRazpored && (mobilniPogled === 'LESTVICA' || mobilniPogled === 'RAZPORED') && (
          <SrecanjaVZivo srecanja={vZivo} />
        )}

        {imaRazpored && mobilniPogled === 'LESTVICA' && (
          <>
            <LestvicaMobi
              idLiga={idLiga}
              liga={l}
              srecanja={vsa}
              nivoji={nivojiPiramide}
              meje={meje}
              odprtaEkipa={odprtaEkipa}
              onOdpriEkipo={odpriEkipo}
            />
            {lestvicaDodatki}
            {/* Osebni izkupički so drugo branje iste lige - zato zaprta sklopa
                na dnu zavihka z lestvico in ne svoj zavihek. */}
            <LestviceLige idLiga={idLiga} jeTelefon />
          </>
        )}

        {imaRazpored && mobilniPogled === 'PIRAMIDA' && (
          jeKval ? (
            <OpisKvalifikacij liga={l} napaka={razveljaviKval.error} />
          ) : kaziPiramido ? (
            <Piramida liga={l} nivoji={nivojiPiramide} kvalifikacije={kvalifikacijeVPiramidi} />
          ) : (
            <div className="liga__piramida">
              <div className="liga__piramida-glava">
                <span className="podnaslov-sekcije liga__podnaslov--vrstica">Piramida lig</span>
                {l.sezona && <span className="sekcija__meta">{l.sezona}</span>}
              </div>
              <p className="obvestilo">
                Liga ni povezana v piramido — višja ali nižja liga zanjo ni vpisana.
              </p>
              {/* Prehodi niso pravilo tekmovanja, zato jih lastnik ureja v
                  vsakem stanju lige (tudi uvožene) - isti pogoj kot v Pravilih. */}
              {smemPoLastnistvu && (
                <div>
                  <button
                    type="button"
                    className="gumb gumb--majhen"
                    onClick={() => nastaviPrehodiOdprte(true)}
                  >
                    Uredi prehode
                  </button>
                </div>
              )}
            </div>
          )
        )}

        {imaRazpored && mobilniPogled === 'RAZPORED' && (
          <RazporedMobi
            srecanja={vsa}
            cakajoca={cakajoca}
            kola={kola}
            kolo={kolo}
            rocniZreb={l.rocniZreb}
            koloOdigrano={koloOdigrano}
            onKolo={nastaviKolo}
          />
        )}

        {imaRazpored && mobilniPogled === 'ZANIMIVOSTI' && zanimivostiVsebina}

        <PokroviteljiTrak vrsta="liga" id={idLiga} />

        {okna}
      </section>
    )
  }

  return (
    <section className="liga">
      <OpozoriloOsvezitve poizvedba={liga} />
      <div>
        <Link to="/lige" className="povezava-nazaj">← Lige</Link>

        <div className="stran-glava stran-glava--dno">
          <div className="naslov-z-logotipom">
            <LogotipTekmovanja logotip={l.logotip} mesto="glava" />
            <div>
              {/* Ime lige zgoraj, sezona pod njim - zavestno drugače od para
                  nadnaslov/naslov drugod: ligo gledalec išče po imenu, sezona
                  (prosto besedilo, »2025/26«, »8. sezona«) jo le umesti. Vrstice
                  »10 ekip · dvokrožno« pod naslovom ni več: sistem je v pravilih,
                  potek pa v napredku ob strani. */}
              <h1 className="naslov-strani naslov-strani--podstran">
                <span className="naslov-strani__glavni">{l.ime}</span>
                {l.sezona && <span className="naslov-strani__pod">{l.sezona}</span>}
              </h1>
              {l.opombe && <p className="opomba-bloka">{l.opombe}</p>}
            </div>
          </div>

          <div className="liga__stanje-blok">
            <div className="naslovna-vrstica__desno">
              <ZnackaStatusa status={l.status} />
              <span className="sekcija__meta">
                {stanjeLige(l, vsa, kola, kaziPiramido, lige.data != null, tekmeKoncnice)}
              </span>
            </div>

            {imaRazpored && (
              <div>
                <div className="liga__napredek">
                  <span className="kolofon__oznaka">Odigrano</span>
                  <span className="kolofon__vrednost">
                    {odigranihKol} / {kola.length}
                  </span>
                </div>
                <span className="palica">
                  <span
                    className="palica__polnilo"
                    style={{ width: `${Math.round((odigranihKol / kola.length) * 100)}%` }}
                  />
                </span>
              </div>
            )}

            <div className="stran-glava__dejanja stran-glava__dejanja--vrsta">
              {/* Spremljanje ni urejanje: sme ga vsak prijavljen (gost dobi
                  kratko registracijo), zato stoji pred urejevalskimi gumbi.
                  Označena liga je nato na domači strani in v e-pošti po kolu. */}
              <GumbSpremljanja
                ime={l.ime}
                spremljam={jePrijavljen && spremljam(idLiga)}
                naPreklop={() => spremljajAliRacun(l.ime)}
              />
              <button type="button" className="gumb" onClick={() => nastaviPravilaOdprta(true)}>
                Pravila
              </button>
              {/* V pripravi ekipe in kader ureja sekcija na strani, zato okna ne
                  ponujamo dvakrat. */}
              {smem && !vPripravi && (
                <button
                  type="button"
                  className="gumb gumb--majhen"
                  onClick={() => nastaviEkipeOdprte(true)}
                >
                  Ekipe in kader
                </button>
              )}
              {/* Seznam kol obstaja šele po žrebu; pred njim termine nosi
                  obrazec lige (prvo kolo + razmik). */}
              {smem && imaRazpored && (
                <button
                  type="button"
                  className="gumb gumb--majhen"
                  onClick={() => nastaviTerminiOdprte(true)}
                >
                  Termini
                </button>
              )}
              {smem && imaRazpored && (
                <button
                  type="button"
                  className="gumb gumb--majhen"
                  onClick={() => nastaviTabliceOdprte(true)}
                >
                  Vodenje s tablicami
                </button>
              )}
              {zaBralnik && (
                <Link to={`/lige/${idLiga}/zapisniki-kola?kolo=${koloZapisnikov}`} className="gumb gumb--majhen">
                  Zapisniki kola
                </Link>
              )}
              {zaBralnik && (
                <Link to="/zapisniki/branje" className="gumb gumb--majhen">
                  Branje zapisnikov
                </Link>
              )}
              {/* Logotip sme lastnik tudi pri uvoženi ligi - je prikaz. */}
              {smemPoLastnistvu && (
                <button
                  type="button"
                  className="gumb gumb--majhen"
                  onClick={() => nastaviLogotipOdprt(true)}
                >
                  Logotip
                </button>
              )}
              {smemPoLastnistvu && (
                <button
                  type="button"
                  className="gumb gumb--majhen"
                  onClick={() => nastaviPokrovitelje(true)}
                >
                  Pokrovitelji
                </button>
              )}
              {/* Dostop organizatorjev in štetje v mejo paketa ureja samo admin. */}
              {jeAdmin && (
                <button
                  type="button"
                  className="gumb gumb--majhen"
                  onClick={() => nastaviOrganizatorje(true)}
                >
                  Organizatorji
                </button>
              )}
              {/* Razveljavitev stoji ob ostalih dejanjih samo v oknu, ko je še
                  mogoča (nobeno srečanje se ni začelo) — sredi sezone bi bil
                  trajno ugasnjen gumb za brisanje razporeda samo grožnja. */}
              {smem && nobenoOdigrano && (
                <button
                  type="button"
                  className="gumb gumb--majhen gumb--nevaren"
                  onClick={() => nastaviRazveljavitev(true)}
                >
                  Razveljavi razpored
                </button>
              )}
              {smem && kvalNedotaknjene && (
                <button
                  type="button"
                  className="gumb gumb--majhen gumb--nevaren"
                  onClick={() => nastaviRazveljavitevKval(true)}
                >
                  Razveljavi kvalifikacije
                </button>
              )}
            </div>
          </div>
        </div>

        {imaRazpored && (
          <div className="izbirnik liga__zavihki">
            <button
              type="button"
              className={
                'izbirnik__gumb' + (mobilniPogled === 'LESTVICA' ? ' izbirnik__gumb--aktiven' : '')
              }
              onClick={() => nastaviMobilniPogled('LESTVICA')}
            >
              Lestvica
            </button>
            <button
              type="button"
              className={
                'izbirnik__gumb' + (mobilniPogled === 'RAZPORED' ? ' izbirnik__gumb--aktiven' : '')
              }
              onClick={() => nastaviMobilniPogled('RAZPORED')}
            >
              Razpored
            </button>
            {imaZanimivosti && (
              <button
                type="button"
                className={
                  'izbirnik__gumb' +
                  (mobilniPogled === 'ZANIMIVOSTI' ? ' izbirnik__gumb--aktiven' : '')
                }
                onClick={() => nastaviMobilniPogled('ZANIMIVOSTI')}
              >
                Zanimivosti
              </button>
            )}
            <button
              type="button"
              className="izbirnik__gumb"
              onClick={() => nastaviPravilaOdprta(true)}
            >
              Pravila
            </button>
          </div>
        )}

        {/* Pas zgoraj je SAMO mobilni (nad 640 px sta lestvica in razpored
            oba vidna in zavihkov ni), zanimivosti pa so pogled tudi na
            namizju — zato tam svoj preklop dveh gumbov. Trije gumbi bi iz
            lestvice in razporeda naredili zavihka, kar je zavestno drugače. */}
        {imaRazpored && imaZanimivosti && (
          <div className="izbirnik liga__zavihki-namizje">
            <button
              type="button"
              className={
                'izbirnik__gumb' +
                (mobilniPogled === 'ZANIMIVOSTI' ? '' : ' izbirnik__gumb--aktiven')
              }
              aria-pressed={mobilniPogled !== 'ZANIMIVOSTI'}
              onClick={() => nastaviMobilniPogled('LESTVICA')}
            >
              Lestvica in razpored
            </button>
            <button
              type="button"
              className={
                'izbirnik__gumb' +
                (mobilniPogled === 'ZANIMIVOSTI' ? ' izbirnik__gumb--aktiven' : '')
              }
              aria-pressed={mobilniPogled === 'ZANIMIVOSTI'}
              onClick={() => nastaviMobilniPogled('ZANIMIVOSTI')}
            >
              Zanimivosti
            </button>
          </div>
        )}
      </div>

      {imaRazpored && mobilniPogled === 'ZANIMIVOSTI' && zanimivostiVsebina}

      {mobilniPogled !== 'ZANIMIVOSTI' && <SrecanjaVZivo srecanja={vZivo} />}

      {/* Piramida je kontekst lige in ne njena vsebina, zato jo zavihek
          zanimivosti umakne skupaj z lestvico. */}
      {kaziPiramido && mobilniPogled !== 'ZANIMIVOSTI' && (
        <Piramida liga={l} nivoji={nivojiPiramide} kvalifikacije={kvalifikacijeVPiramidi} />
      )}

      {/* Liga kvalifikacij namesto piramide pove, med katerima ligama se igra. */}
      {jeKval && mobilniPogled !== 'ZANIMIVOSTI' && (
        <OpisKvalifikacij liga={l} napaka={razveljaviKval.error} />
      )}

      {vPripravi && smem && (
        <EkipeUredi liga={l} onUrediPravila={() => nastaviObrazecOdprt(true)} />
      )}

      {vPripravi && !smem && (
        <p className="obvestilo">
          Liga je v pripravi. Ekipe in kader ureja organizator, razpored pride po žrebu
          (urejate lahko le lige svojega kluba oz. kot administrator).
        </p>
      )}

      {!imaRazpored && imaKoncnico && <KoncnicaLige liga={l} smem={smem} />}

      {imaRazpored && (
        <>
          {/* »skrita« velja samo pod 640 px (tam sta zavihka), zato zavihek
              zanimivosti obe sekciji umakne z atributom hidden - drugače bi
              se na namizju izrisali pod njim. */}
          <div
            hidden={mobilniPogled === 'ZANIMIVOSTI'}
            className={
              'liga__sekcija' + (mobilniPogled === 'LESTVICA' ? '' : ' liga__sekcija--skrita')
            }
          >
            <div className="naslovna-vrstica">
              <h2>{faza === 'REDNI' ? 'Lestvica' : 'Končnica'}</h2>
              {imaKoncnico && (
                <div className="izbirnik">
                  <button
                    type="button"
                    className={
                      'izbirnik__gumb' + (faza === 'REDNI' ? ' izbirnik__gumb--aktiven' : '')
                    }
                    onClick={() => nastaviFazo('REDNI')}
                  >
                    Redni del
                  </button>
                  <button
                    type="button"
                    className={
                      'izbirnik__gumb' + (faza === 'KONCNICA' ? ' izbirnik__gumb--aktiven' : '')
                    }
                    onClick={() => nastaviFazo('KONCNICA')}
                  >
                    Končnica
                  </button>
                </div>
              )}
            </div>

            {faza === 'REDNI' ? (
              <>
                <Lestvica
                  idLiga={idLiga}
                  liga={l}
                  srecanja={vsa}
                  nivoji={nivojiPiramide}
                  meje={meje}
                  odprtaEkipa={odprtaEkipa}
                  onOdpriEkipo={odpriEkipo}
                />
                {lestvicaDodatki}
              </>
            ) : (
              <KoncnicaLige liga={l} smem={smem} />
            )}
          </div>

          <div
            hidden={mobilniPogled === 'ZANIMIVOSTI'}
            className={
              'liga__sekcija' + (mobilniPogled === 'RAZPORED' ? '' : ' liga__sekcija--skrita')
            }
          >
            <Razpored
              srecanja={vsa}
              cakajoca={cakajoca}
              kola={kola}
              kolo={kolo}
              odigranihKol={odigranihKol}
              rocniZreb={l.rocniZreb}
              koloOdigrano={koloOdigrano}
              onKolo={nastaviKolo}
            />
          </div>

          {/* Zaprta sklopa na dnu strani: lestvica lige so ekipe, osebni
              izkupički pa drugo branje - zato pod njo in ne v zavihku.
              Z zavihkom zanimivosti odideta skupaj z lestvico: sta njeno
              nadaljevanje in ne stalnica strani. */}
          {mobilniPogled !== 'ZANIMIVOSTI' && (
            <LestviceLige idLiga={idLiga} jeTelefon={false} />
          )}
        </>
      )}

      <PokroviteljiTrak vrsta="liga" id={idLiga} />

      {okna}
    </section>
  )
}

/* ---------- Zavihki na telefonu ---------- */

type KljucZavihka = MobilniPogled | 'PRAVILA'

/* Koliko zavihkov gre v pas brez drsenja: štirje (Lestvica · Razpored ·
   Piramida lig · Pravila) so hkrati na zaslonu vse do 360 px. Peti (Končnica
   ali Zanimivosti) je pas prej potisnil v drsenje in »Pravila« so ostala
   odrezana za desnim robom - gledalec ni vedel, da so tam. */
const ZAVIHKOV_V_PASU = 4

/* Pas zavihkov lige na telefonu. Kadar jih je več, kot jih gre v pas, prvi
   trije ostanejo zavihki, ostali gredo pod zadnjega, »Več ▾«. Lestvica in
   razpored sta zato vedno na očeh. Ko je izbran pogled iz menija, je »Več«
   obarvan kot izbran zavihek, v meniju pa je pogled označen. Imena pogleda
   »Več« ne prevzame: »Zanimivosti ▾« ob »Piramida lig« pri 375 px seže
   20 px čez rob - pas bi spet drsel. */
function ZavihkiTelefona({
  zavihki,
  aktiven,
  onIzberi,
}: {
  zavihki: { kljuc: KljucZavihka; oznaka: string }[]
  aktiven: MobilniPogled
  onIzberi: (kljuc: KljucZavihka) => void
}) {
  const vPasu =
    zavihki.length <= ZAVIHKOV_V_PASU ? zavihki : zavihki.slice(0, ZAVIHKOV_V_PASU - 1)
  const vMeniju = zavihki.slice(vPasu.length)
  const izbranVMeniju = vMeniju.find((z) => z.kljuc === aktiven)
  return (
    <div className="podnavigacija podnavigacija--telefon podnavigacija--enakomerna">
      {vPasu.map((z) => (
        <button
          key={z.kljuc}
          type="button"
          className={'izbirnik__gumb' + (z.kljuc === aktiven ? ' izbirnik__gumb--aktiven' : '')}
          aria-pressed={z.kljuc === 'PRAVILA' ? undefined : z.kljuc === aktiven}
          onClick={() => onIzberi(z.kljuc)}
        >
          {z.oznaka}
        </button>
      ))}
      {vMeniju.length > 0 && (
        <MeniDejanj
          naslov={izbranVMeniju ? `Ostali pogledi lige (izbrano: ${izbranVMeniju.oznaka})` : 'Ostali pogledi lige'}
          oznaka="Več ▾"
          razred={'izbirnik__gumb' + (izbranVMeniju ? ' izbirnik__gumb--aktiven' : '')}
        >
          {(zapri) =>
            vMeniju.map((z) => (
              <button
                key={z.kljuc}
                type="button"
                role="menuitem"
                className={
                  'uporabnik-meni__postavka' +
                  (z.kljuc === aktiven ? ' uporabnik-meni__postavka--izbrana' : '')
                }
                aria-current={z.kljuc === aktiven ? 'page' : undefined}
                onClick={() => {
                  zapri()
                  onIzberi(z.kljuc)
                }}
              >
                {z.oznaka}
              </button>
            ))
          }
        </MeniDejanj>
      )}
    </div>
  )
}

/* ---------- Stanje lige v glavi strani ---------- */

/* Ena mono vrstica ob znački: kdaj je naslednje kolo, kdaj se je liga končala
   oz. da razporeda še ni. Samostojna liga brez piramide to tudi pove - drugače
   bi gledalec sklepal, da podatek manjka. Dokler seznam lig (piramida) ni
   naložen, tega ne trdimo: med nalaganjem je ligi v piramidi za trenutek
   pisalo »Samostojna«.

   Naslednje kolo pove strežnik (LigaDto.naslednje) po istem pravilu kot
   domača stran. */
function stanjeLige(
  liga: LigaDto,
  srecanja: SrecanjeDto[],
  kola: number[],
  imaPiramido: boolean,
  piramidaZnana: boolean,
  tekmeKoncnice: SrecanjeDto[],
): string {
  if (srecanja.length === 0) {
    /* Liga samo s pari (kvalifikacije) rednega dela nima - glavo nosijo pari. */
    if (tekmeKoncnice.length > 0) return stanjeKoncnice(liga, tekmeKoncnice, 'naslednja tekma') ?? ''
    if (liga.idKvalifikacijeVisja != null || imaPiramido || !piramidaZnana) return 'Razpored ni generiran'
    return 'Samostojna — brez piramide'
  }
  const naslednje = liga.naslednje
  if (liga.status === 'ZAKLJUCEN' || naslednje == null) {
    return stanjeKoncnice(liga, tekmeKoncnice, 'naslednja tekma') ?? konecRednegaDela(liga, srecanja, kola)
  }
  return naslednje.datum
    ? `Naslednje kolo ${oblikujDanMesec(naslednje.datum)}`
    : `Naslednje ${naslednje.kolo}. kolo`
}

/* Ko naslednjega kola ni: liga je končana ali pa so vsa kola po datumu mimo in
   kak izid še ni vpisan. Takrat ni »Končano« - značka ob vrstici še piše
   »V teku«, zato bi si nasprotovali. */
function konecRednegaDela(liga: LigaDto, srecanja: SrecanjeDto[], kola: number[]): string {
  const datum = datumKola(srecanja, kola[kola.length - 1])
  if (!datum) return 'Vsa kola odigrana'
  return liga.status === 'ZAKLJUCEN'
    ? `Končano ${oblikujDanMesec(datum)}`
    : `Zadnje kolo ${oblikujDanMesec(datum)}`
}

/* Po rednem delu glavo nosi končnica: dokler kaka njena tekma čaka, kdaj je
   naslednja, po zadnji pa dan zadnje odigrane - »Končano 11. 4.« (zadnje kolo
   rednega dela) ob finalu 30. 5. bi bilo narobe. Null, ko liga končnice nima
   in velja stanje rednega dela. */
function stanjeKoncnice(liga: LigaDto, tekme: SrecanjeDto[], naslednja: string): string | null {
  const zakljucena = liga.status === 'ZAKLJUCEN'
  const oznaka = liga.idKvalifikacijeVisja != null ? 'Kvalifikacije' : 'Končnica'
  if (tekme.length === 0) {
    return liga.koncnicaEkip != null && !zakljucena ? 'Redni del odigran · končnica sledi' : null
  }
  const termini = (odigrane: boolean) =>
    tekme
      .filter((s) => (s.status === 'KONCANO') === odigrane)
      .flatMap((s) => (s.predvidenZacetek ? [s.predvidenZacetek.slice(0, 10)] : []))
      .sort()
  if (!zakljucena && tekme.some((s) => s.status !== 'KONCANO')) {
    const prihodnji = termini(false)
    return prihodnji.length > 0
      ? `${oznaka} · ${naslednja} ${oblikujDanMesec(prihodnji[0])}`
      : `${oznaka} v teku`
  }
  const pretekli = termini(true)
  return pretekli.length > 0 ? `Končano ${oblikujDanMesec(pretekli[pretekli.length - 1])}` : null
}

/* Ista vrsta na telefonu, a z napredkom spredaj: v lepljivi glavi je ena sama
   mono vrstica, zato mora nositi oboje - koliko kol je za nami in kdaj je
   naslednje. */
function stanjeMobi(
  liga: LigaDto,
  srecanja: SrecanjeDto[],
  kola: number[],
  tekmeKoncnice: SrecanjeDto[],
): string {
  if (srecanja.length === 0) {
    if (tekmeKoncnice.length > 0) return stanjeKoncnice(liga, tekmeKoncnice, 'naslednja') ?? ''
    return 'Razpored ni generiran'
  }
  const naslednje = liga.naslednje
  if (liga.status === 'ZAKLJUCEN' || naslednje == null) {
    return stanjeKoncnice(liga, tekmeKoncnice, 'naslednja') ?? konecRednegaDela(liga, srecanja, kola)
  }
  const potek = potekKol(liga.odigranihKol, kola.length)
  return naslednje.datum ? `${potek} · naslednje ${oblikujDanMesec(naslednje.datum)}` : potek
}

/* Srečanje, katerega dan je že mimo, izida pa nima (ekipi sta ga morda
   prestavili ali pa ga organizator še ni vpisal). Prej je na mestu izida
   stala ura, »18.30« ob srečanju izpred dveh tednov pa se je bralo, kot da se
   šele bo igralo. Zdaj tam stoji pomišljaj, pod vrstico pa »Izid ni vpisan« -
   napis in ne samo title, ker ga na telefonu ni kje prebrati. */
function brezIzida(s: SrecanjeDto): boolean {
  const dan = s.predvidenZacetek?.slice(0, 10)
  return s.status !== 'KONCANO' && dan != null && dan < danesIso()
}

/* Srečanja kola, razdeljena po začetku. Kolo, kjer ima vsaka ekipa več
   srečanj zapored (18.30 in 19.45), ima nad vsako uro svoj naslov s črto -
   brez njega se je ista ekipa v seznamu pojavila dvakrat brez pojasnila. Prej
   je ura stala na mestu izida, kjer je nihče ni bral kot mejo. Srečanje,
   prestavljeno na drug dan, dobi naslov z dnevom. Kolo z enim samim začetkom
   je ena skupina brez naslova (termin nosi krmar kola). */
function skupineKola(vKolu: SrecanjeDto[]): { naslov: string | null; srecanja: SrecanjeDto[] }[] {
  const zacetki = [...new Set(vKolu.map((s) => s.predvidenZacetek ?? ''))]
  if (zacetki.length <= 1) return [{ naslov: null, srecanja: vKolu }]
  const enDan = new Set(zacetki.filter(Boolean).map((z) => z.slice(0, 10))).size <= 1
  /* Zaledje srečanja vrne po uri, a skupine morajo biti strnjene tudi, če kak
     termin popravi organizator - zato urejeno po začetku (stabilno), brez
     termina na konec. */
  const urejena = [...vKolu].sort((a, b) =>
    (a.predvidenZacetek ?? '￿').localeCompare(b.predvidenZacetek ?? '￿'),
  )
  const skupine: { naslov: string | null; srecanja: SrecanjeDto[] }[] = []
  let prejsnji: string | null | undefined
  for (const s of urejena) {
    const z = s.predvidenZacetek ?? null
    if (skupine.length === 0 || z !== prejsnji) {
      const naslov = z == null
        ? 'Termin ni določen'
        : (enDan ? oblikujUro(z) : oblikujTermin(z)) || oblikujTermin(z)
      skupine.push({ naslov, srecanja: [] })
      prejsnji = z
    }
    skupine[skupine.length - 1].srecanja.push(s)
  }
  return skupine
}

/* Termin kola (pomozno/prestavitve): najzgodnejši začetek srečanj, ki v kolu
   sodijo - kolo se odigra en dan, prestavljeno srečanje pa se sme igrati na
   svoj dan in kola ne premakne. Piše ga zaledje iz semena lige oz. ročnega
   popravka v TerminiOkno. */
function datumKola(srecanja: SrecanjeDto[], kolo: number): string | null {
  return terminKola(srecanja, kolo)?.slice(0, 10) ?? null
}

/* Ali se srečanja kola začnejo ob različnih urah — liga z urami (večer z več
   krogi zapored, npr. ob 18.30 in 19.45). Takrat kolo nosi samo dan, ure pa
   stojijo nad skupinami srečanj (skupineKola). */
function ureVKolu(srecanja: SrecanjeDto[], kolo: number): boolean {
  const ure = srecanja.filter((s) => s.kolo === kolo).map((s) => oblikujUro(s.predvidenZacetek))
  return new Set(ure.filter(Boolean)).size > 1
}

/* Kaj piše ob številki kola v razporedu. Kolo, ki šele pride, nosi termin —
   »kdaj se to igra« je edino, kar gledalec ob neodigranem kolu išče; beseda
   »razpored« ni povedala nič. Ostane samo, kadar termina ni (organizator ga
   ni vpisal). Odigrano kolo obdrži oznako, datum pa mu je kontekst. Kolo z več
   urami nosi samo dan — ure so v naslovih skupin srečanj. */
function metaKola(srecanja: SrecanjeDto[], kolo: number, odigrano: boolean): string {
  const zacetek = ureVKolu(srecanja, kolo) ? datumKola(srecanja, kolo) : terminKola(srecanja, kolo)
  const termin = oblikujTermin(zacetek)
  if (odigrano) return [termin, 'odigrano'].filter(Boolean).join(' · ')
  return termin || 'razpored'
}

/* ---------- Piramida lig ---------- */

interface PiramidaNivo {
  nivo: number
  lige: LigaDto[]
  napreduje: number
  izpade: number
  kvalGor: number
  kvalDol: number
}

/* Lige, ki so z izbrano povezane prek »višje lige« — navzgor do vrha in navzdol
   po vseh vejah, torej tudi sosednje skupine istega nivoja.

   Merilo je izključno vpisana povezava, sezona ne filtrira. Prej je morala biti
   sezona enaka (da se ne bi zlile piramide več sezon), a povezava je trd kazalec
   na eno samo ligo — vpisana je bila namenoma. Filter je zato tiho razdrl
   piramide, kjer je bila sezona zapisana drugače (»8. Sezona« proti »25/26«), in
   človek ni imel kje videti, zakaj. Lige druge sezone so v izrisu označene. */
function piramidaLig(liga: LigaDto, vse: LigaDto[]): PiramidaNivo[] {
  const poId = new Map(vse.map((k) => [k.id, k]))
  const nizje = new Map<number, LigaDto[]>()
  for (const k of vse) {
    if (k.idVisjaLiga != null && poId.has(k.idVisjaLiga)) {
      nizje.set(k.idVisjaLiga, [...(nizje.get(k.idVisjaLiga) ?? []), k])
    }
  }

  const najdene = new Map<number, LigaDto>()
  const vrsta: LigaDto[] = [poId.get(liga.id) ?? liga]
  while (vrsta.length > 0) {
    const t = vrsta.pop() as LigaDto
    if (najdene.has(t.id)) continue
    najdene.set(t.id, t)
    const visja = t.idVisjaLiga != null ? poId.get(t.idVisjaLiga) : undefined
    if (visja) vrsta.push(visja)
    for (const n of nizje.get(t.id) ?? []) vrsta.push(n)
  }

  const poNivojih = new Map<number, LigaDto[]>()
  for (const k of najdene.values()) {
    const n = nivoLige(k, poId)
    poNivojih.set(n, [...(poNivojih.get(n) ?? []), k])
  }

  return [...poNivojih.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([nivo, seznam]) => ({
      nivo,
      lige: [...seznam].sort((a, b) => a.ime.localeCompare(b.ime, 'sl')),
      /* Tok nivoja povzame ligo z največ napredovanji oz. izpadi: skupine istega
         nivoja imajo pravila enaka, razhajanje pa naj bo raje prikazano kot
         zamolčano. */
      napreduje: Math.max(...seznam.map((k) => k.stNapreduje)),
      izpade: Math.max(...seznam.map((k) => k.stIzpade)),
      kvalGor: Math.max(...seznam.map((k) => k.stKvalifikacijeGor)),
      kvalDol: Math.max(...seznam.map((k) => k.stKvalifikacijeDol)),
    }))
}

/* Globina lige v piramidi: 1 je vrh (nima višje lige). Obiske beležimo, da
   morebiten cikel v podatkih ne zavrti zanke. */
function nivoLige(liga: LigaDto, poId: Map<number, LigaDto>): number {
  let globina = 1
  let t = liga
  const videne = new Set<number>([liga.id])
  while (t.idVisjaLiga != null) {
    const visja = poId.get(t.idVisjaLiga)
    if (!visja || videne.has(visja.id)) break
    videne.add(visja.id)
    t = visja
    globina++
  }
  return globina
}

function Piramida({
  liga,
  nivoji,
  kvalifikacije,
}: {
  liga: LigaDto
  nivoji: PiramidaNivo[]
  /* Lige kvalifikacij, katerih višja liga je v piramidi — stojijo pod
     nivojem višje lige, ker se igrajo za mesto v njej. */
  kvalifikacije: LigaDto[]
}) {
  /* Piramida naj bi bila ena sezona. Če povezave vežejo lige različnih sezon,
     tega ne skrijemo za sezono izbrane lige — v glavi piše, da jih je več,
     posamezne pa nosijo svojo. Kategorije (»Mešano«) glava ne nosi: pove jo
     že ime lige. */
  const sezone = new Set(nivoji.flatMap((n) => n.lige).map((k) => k.sezona ?? ''))
  const razlicneSezone = sezone.size > 1
  const meta = razlicneSezone ? 'več sezon' : liga.sezona

  return (
    <div className="liga__piramida">
      <div className="liga__piramida-glava">
        <span className="podnaslov-sekcije liga__podnaslov--vrstica">Piramida lig</span>
        {meta && <span className="sekcija__meta">{meta}</span>}
      </div>
      {nivoji.map((n) => {
        const tok = tokNivoja(n)
        const kvalPod = kvalifikacije.filter((k) =>
          n.lige.some((x) => x.id === k.idKvalifikacijeVisja),
        )
        return (
          <Fragment key={n.nivo}>
            <div className="liga__piramida-vrstica">
              <span className="liga__piramida-nivo">{n.nivo}. nivo</span>
              <span className="liga__piramida-lige">
                {n.lige.map((k) =>
                  k.id === liga.id ? (
                    <span
                      key={k.id}
                      className="liga__piramida-liga liga__piramida-liga--tukaj"
                      aria-current="page"
                    >
                      {imeVPiramidi(k, razlicneSezone)}
                    </span>
                  ) : (
                    <Link key={k.id} to={`/lige/${k.id}`} className="liga__piramida-liga">
                      {imeVPiramidi(k, razlicneSezone)}
                    </Link>
                  ),
                )}
              </span>
              <span className={`liga__piramida-tok${tok.razred}`}>{tok.besedilo}</span>
            </div>
            {kvalPod.map((k) => (
              <div key={k.id} className="liga__piramida-vrstica liga__piramida-vrstica--kval">
                <span className="liga__piramida-nivo">kval.</span>
                <span className="liga__piramida-lige">
                  <Link to={`/lige/${k.id}`} className="liga__piramida-liga">{k.ime}</Link>
                </span>
                <span className="liga__piramida-tok">{nacinKvalifikacij(k)}</span>
              </div>
            ))}
          </Fragment>
        )
      })}
    </div>
  )
}

/* Ime lige v piramidi. Sezono pripiše samo, kadar se v piramidi mešajo — sicer
   bi jo vsaka vrstica ponavljala, čeprav stoji že v glavi sklopa. */
function imeVPiramidi(liga: LigaDto, razlicneSezone: boolean): string {
  if (!razlicneSezone) return liga.ime
  return `${liga.ime} · ${liga.sezona || 'brez sezone'}`
}

/* Lige, ki kažejo na dano kot na svojo višjo — torej nivo pod njo. */
function nizjeLige(liga: LigaDto, vse: LigaDto[]): LigaDto[] {
  return vse
    .filter((k) => k.idVisjaLiga === liga.id)
    .sort((a, b) => a.ime.localeCompare(b.ime, 'sl'))
}

/* Opis toka nivoja: vrh samo izpade, dno samo napreduje, vmesni oboje.
   Kvalifikacije pridejo k neposrednemu prehodu (»↓ 1 + 1 kval.«); glagol
   (»izpadeta«) ostane le pri čistem prehodu, sicer bi bila vrstica predolga. */
function tokNivoja(n: PiramidaNivo): { besedilo: string; razred: string } {
  const gor = n.napreduje > 0 || n.kvalGor > 0
  const dol = n.izpade > 0 || n.kvalDol > 0
  if (gor && dol) {
    return { besedilo: `${smerToka('↑', n.napreduje, n.kvalGor)} · ${smerToka('↓', n.izpade, n.kvalDol)}`, razred: '' }
  }
  if (dol) {
    return {
      besedilo: n.kvalDol > 0
        ? smerToka('↓', n.izpade, n.kvalDol)
        : `↓ ${n.izpade} ${izpadeTekst(n.izpade)}`,
      razred: ' liga__piramida-tok--izpad',
    }
  }
  if (gor) {
    return {
      besedilo: n.kvalGor > 0
        ? smerToka('↑', n.napreduje, n.kvalGor)
        : `↑ ${n.napreduje} ${napredujeTekst(n.napreduje)}`,
      razred: ' liga__piramida-tok--napredek',
    }
  }
  return { besedilo: '', razred: '' }
}

function smerToka(puscica: string, neposredno: number, kval: number): string {
  if (kval === 0) return `${puscica} ${neposredno}`
  if (neposredno === 0) return `${puscica} ${kval} kval.`
  return `${puscica} ${neposredno} + ${kval} kval.`
}

/* ---------- Kvalifikacije med ligami ---------- */

/* Meja lige do sosednje, prek katere se igrajo kvalifikacije: GOR je višja
   liga (ta liga igra za napredovanje), DOL nižja (ta liga igra za obstanek).
   Ustvari jih lastnik VIŠJE lige — tudi s strani nižje, če je njen. */
interface MejaKvalifikacij {
  smer: 'GOR' | 'DOL'
  visja: LigaDto
  nizja: LigaDto
  obstojece: LigaDto | null
  smemUstvariti: boolean
}

function mejeKvalifikacij(
  liga: LigaDto,
  vse: LigaDto[],
  smemUrejati: (
    idLastnik: number | null,
    idKlubLastnik: number | null,
    tekmovanje?: TekmovanjeDostopa,
  ) => boolean,
): MejaKvalifikacij[] {
  if (liga.idKvalifikacijeVisja != null) return []
  const ta = vse.find((k) => k.id === liga.id) ?? liga
  const meja = (smer: 'GOR' | 'DOL', visja: LigaDto, nizja: LigaDto): MejaKvalifikacij => ({
    smer,
    visja,
    nizja,
    obstojece: vse.find(
      (k) => k.idKvalifikacijeVisja === visja.id && k.idKvalifikacijeNizja === nizja.id,
    ) ?? null,
    smemUstvariti: visja.vir == null
      && smemUrejati(visja.idLastnik, visja.idKlubLastnik, { vrsta: 'liga', id: visja.id }),
  })
  const meje: MejaKvalifikacij[] = []
  const visja = liga.idVisjaLiga != null ? vse.find((k) => k.id === liga.idVisjaLiga) : undefined
  if (visja && (ta.stKvalifikacijeGor > 0 || visja.stKvalifikacijeDol > 0)) {
    meje.push(meja('GOR', visja, ta))
  }
  for (const nizja of nizjeLige(liga, vse)) {
    if (ta.stKvalifikacijeDol > 0 || nizja.stKvalifikacijeGor > 0) {
      meje.push(meja('DOL', ta, nizja))
    }
  }
  return meje
}

/* Kako se kvalifikacije igrajo — iz pravil lige kvalifikacij: pari imajo
   končnico (zmag v seriji), mala liga je navaden redni del. */
function nacinKvalifikacij(liga: LigaDto): string {
  if (liga.koncnicaZmag != null) {
    return liga.koncnicaZmag === 1 ? 'ena tekma' : `serija do ${liga.koncnicaZmag} zmag`
  }
  return liga.dvokrozno ? 'vsak z vsakim, doma in v gosteh' : 'vsak z vsakim'
}

/* Poziv organizatorju pod lestvico: redni del je odigran, kvalifikacij s
   sosednjo ligo pa še ni. Ali je odigran tudi redni del druge lige, pove šele
   okno (strežnikove ovire) — tu bi to terjalo njen razpored. */
function UstvariKvalifikacije({
  meje,
  redniDelKoncan,
  onUstvari,
}: {
  meje: MejaKvalifikacij[]
  redniDelKoncan: boolean
  onUstvari: (m: MejaKvalifikacij) => void
}) {
  const odprte = meje.filter((m) => m.smemUstvariti && m.obstojece == null)
  if (!redniDelKoncan || odprte.length === 0) return null
  return (
    <div className="liga__kvalifikacije-poziv">
      {odprte.map((m) => {
        const druga = m.smer === 'GOR' ? m.visja : m.nizja
        return (
          <div key={druga.id} className="liga__kvalifikacije-vrsta">
            <span>Kvalifikacije z ligo {druga.ime} še niso ustvarjene.</span>
            <button type="button" className="gumb gumb--majhen" onClick={() => onUstvari(m)}>
              Ustvari kvalifikacije
            </button>
            <Namig clanek="kvalifikacije" />
          </div>
        )
      })}
    </div>
  )
}

/* Liga kvalifikacij namesto piramide pove, med katerima ligama se igra in
   za kaj: zmagovalec (oz. zgornja mesta male lige) igra v višji ligi. */
function OpisKvalifikacij({ liga, napaka }: { liga: LigaDto; napaka: unknown }) {
  if (liga.idKvalifikacijeVisja == null || liga.idKvalifikacijeNizja == null) return null
  const poParih = liga.koncnicaZmag != null
  return (
    <div className="liga__piramida liga__kvalifikacije">
      {/* Pare z načinom (»1 par · ena tekma«) naslovi sklop parov pod tem -
          tu bi se ponovil. Mala liga ga drugje ne pove. */}
      <div className="liga__piramida-glava">
        <span className="podnaslov-sekcije liga__podnaslov--vrstica">Med ligama</span>
        {!poParih && <span className="sekcija__meta">{nacinKvalifikacij(liga)}</span>}
      </div>
      <div className="liga__piramida-vrstica">
        <span className="liga__piramida-nivo">višja</span>
        <span className="liga__piramida-lige">
          <Link to={`/lige/${liga.idKvalifikacijeVisja}`} className="liga__piramida-liga">
            {liga.kvalifikacijeVisjaIme}
          </Link>
        </span>
        <span className="liga__piramida-tok liga__piramida-tok--izpad">za obstanek</span>
      </div>
      <div className="liga__piramida-vrstica">
        <span className="liga__piramida-nivo">nižja</span>
        <span className="liga__piramida-lige">
          <Link to={`/lige/${liga.idKvalifikacijeNizja}`} className="liga__piramida-liga">
            {liga.kvalifikacijeNizjaIme}
          </Link>
        </span>
        <span className="liga__piramida-tok liga__piramida-tok--napredek">za napredovanje</span>
      </div>
      <p className="namig">
        {poParih
          ? `Zmagovalec para igra v ligi ${liga.kvalifikacijeVisjaIme}, poraženec v ligi ${liga.kvalifikacijeNizjaIme}.`
          : `Zgornja mesta igrajo v ligi ${liga.kvalifikacijeVisjaIme}, ostala v ligi ${liga.kvalifikacijeNizjaIme}.`}
      </p>
      <SporociloNapake napaka={napaka} />
    </div>
  )
}

/* ---------- Lestvica ---------- */

interface LestvicaLastnosti {
  idLiga: number
  liga: LigaDto
  srecanja: SrecanjeDto[]
  nivoji: PiramidaNivo[]
  /* Meje kvalifikacij do sosednjih lig — legenda po njih ve, ali so
     kvalifikacije že ustvarjene (in je oznaka povezava nanje). */
  meje: MejaKvalifikacij[]
  /* Ekipa, katere okno je odprto - njena vrstica ostane označena. */
  odprtaEkipa: number | null
  onOdpriEkipo: (idEkipa: number) => void
}

function Lestvica({
  idLiga,
  liga,
  srecanja,
  nivoji,
  meje,
  odprtaEkipa,
  onOdpriEkipo,
}: LestvicaLastnosti) {
  const lestvica = useQuery({
    queryKey: ['lestvica', idLiga],
    queryFn: () => ligeApi.lestvica(idLiga),
  })
  if (lestvica.isPending) return <p className="obvestilo">Nalaganje lestvice …</p>
  if (lestvica.error) return <NapakaPoizvedbe poizvedba={lestvica} kaj="lestvice" />
  if (!lestvica.data || lestvica.data.length === 0) return null

  const cilji = ciljneLige(liga, nivoji)

  return (
    <div>
      <div className="tabela-ovoj">
        <table className="tabela liga__lestvica">
          <caption className="samo-za-bralnik">
            Lestvica lige: ekipe po osvojenih točkah. Klik na vrstico odpre kader in
            srečanja ekipe.
          </caption>
          <thead>
            <tr>
              <th scope="col" className="lestvica__mesto">#</th>
              <th scope="col">Ekipa</th>
              <th scope="col" className="lestvica__stevilka lestvica__odigrane">Odig.</th>
              <th scope="col" className="lestvica__stevilka lestvica__izkupicek">Z</th>
              <th scope="col" className="lestvica__stevilka lestvica__izkupicek">N</th>
              <th scope="col" className="lestvica__stevilka lestvica__izkupicek">P</th>
              <th scope="col" className="lestvica__stevilka lestvica__tekme">Tekme</th>
              <th scope="col" className="lestvica__stevilka lestvica__nizi">Nizi</th>
              <th scope="col" className="lestvica__forma-glava">Zadnjih {FORMA_NAMIZJE}</th>
              <th scope="col" className="lestvica__rating">Točke</th>
            </tr>
          </thead>
          <tbody>
            {lestvica.data.map((v) => {
              const odprta = odprtaEkipa === v.idEkipa
              return (
                <tr
                  key={v.idEkipa}
                  className={vrsticaRazred(v, odprta)}
                  onClick={() => onOdpriEkipo(v.idEkipa)}
                >
                  <td className="lestvica__mesto">{v.mesto}</td>
                  <td>
                    {/* Vrstica je klikljiva zaradi hitrosti, tipkovnica in
                        bralnik zaslona pa potrebujeta pravi gumb; klik nanj
                        zato ne sme še enkrat potovati do vrstice. */}
                    <button
                      type="button"
                      className="lestvica__ekipa"
                      aria-haspopup="dialog"
                      onClick={(dogodek) => {
                        dogodek.stopPropagation()
                        onOdpriEkipo(v.idEkipa)
                      }}
                    >
                      <span className="lestvica__ime">{v.ekipa}</span>
                      <span className="lestvica__kader-oznaka">Kader in tekme</span>
                    </button>
                  </td>
                  <td className="lestvica__stevilka lestvica__odigrane">{v.odigrane}</td>
                  <td className="lestvica__stevilka lestvica__izkupicek lestvica__zmage">
                    {v.zmage}
                  </td>
                  <td className="lestvica__stevilka lestvica__izkupicek">{v.neodlocene}</td>
                  <td className="lestvica__stevilka lestvica__izkupicek lestvica__porazi">
                    {v.porazi}
                  </td>
                  <td className="lestvica__stevilka lestvica__tekme">
                    {v.dobljeneTekme}:{v.prejeteTekme}
                  </td>
                  <td className="lestvica__stevilka lestvica__nizi">
                    {v.dobljeniNizi}:{v.prejetiNizi}
                  </td>
                  <td className="lestvica__forma-celica">
                    <Forma znaki={forma(v.idEkipa, srecanja, FORMA_NAMIZJE)} />
                  </td>
                  <td className="lestvica__rating">{v.tocke}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <LegendaCon liga={liga} cilji={cilji} meje={meje} />
      <IzenaceneEkipe vrstice={lestvica.data} />
    </div>
  )
}

/* Ista lestvica na telefonu. Namizna tabela ima deset stolpcev (odigrane,
   Z/N/P, tekme, nizi ...) - pri 390 px se prebere le prvih nekaj, ostali pa
   vrstico raztegnejo. Tu ima vrstica dve vrsti: ime s formo zadnjih treh
   srečanj, pod njim bilanca z razmerjem tekem in nizov; točke so ob desnem
   robu. Razmerji sta bili le na namizju, dokler ni pet ekip po prvem kolu
   imelo 1-1 in 2 točki - brez njiju igralec ni vedel, zakaj je njegova ekipa
   sedma (za točkami in medsebojnim izidom odločita prav razlika tekem in
   nizov, LestvicaLigeStoritev).

   Ločenega gumba »Kader in tekme« ni: vrstica je gumb in odpre okno ekipe -
   dve zadetkovni površini v 390 px vrstici sta ena preveč. Da se vrstica
   odpre, pove modro ime ekipe (modro besedilo je v aplikaciji povezava); na
   namizju to pove napis »Kader in tekme«. */
function LestvicaMobi({
  idLiga,
  liga,
  srecanja,
  nivoji,
  meje,
  odprtaEkipa,
  onOdpriEkipo,
}: LestvicaLastnosti) {
  const lestvica = useQuery({
    queryKey: ['lestvica', idLiga],
    queryFn: () => ligeApi.lestvica(idLiga),
  })
  const vrstice = lestvica.data ?? []
  const cilji = ciljneLige(liga, nivoji)

  return (
    <div>
      {/* Zavihki nad vsebino že režejo pas, zato naslovna vrstica brez črte. */}
      <div className="naslovna-mobi naslovna-mobi--brez-crte">
        <h2>Lestvica</h2>
        {vrstice.length > 0 && (
          <span className="naslovna-mobi__stevec">
            {vrstice.length} {ekipTekst(vrstice.length)}
          </span>
        )}
      </div>

      {lestvica.isPending && <p className="obvestilo">Nalaganje lestvice …</p>}
      <NapakaPoizvedbe poizvedba={lestvica} kaj="lestvice" />

      {vrstice.length > 0 && (
        <div className="lestvica-mobi">
          {vrstice.map((v) => {
            const odprta = odprtaEkipa === v.idEkipa
            const cona = v.cona ? v.cona.toLowerCase() : null
            return (
              <button
                key={v.idEkipa}
                type="button"
                className={
                  'lestvica-mobi__vrstica lestvica-mobi__vrstica--ekipa' +
                  (cona ? ` lestvica-mobi__vrstica--${cona}` : '') +
                  (odprta ? ' lestvica-mobi__vrstica--odprta' : '')
                }
                aria-haspopup="dialog"
                onClick={() => onOdpriEkipo(v.idEkipa)}
              >
                <span
                  className={
                    'lestvica-mobi__mesto lestvica-mobi__mesto--ekipa' +
                    (cona ? ` lestvica-mobi__mesto--${cona}` : '')
                  }
                >
                  {v.mesto}
                </span>
                <span className="lestvica-mobi__ime lestvica-mobi__ime--ekipa">{v.ekipa}</span>
                <span className="lestvica-mobi__forma">
                  <Forma znaki={forma(v.idEkipa, srecanja, FORMA_TELEFON)} />
                </span>
                <span className="lestvica-mobi__izkupicek">
                  {liga.dovoljenoNeodloceno
                    ? `${v.zmage}-${v.neodlocene}-${v.porazi}`
                    : `${v.zmage}-${v.porazi}`}
                  {' · '}tekme {v.dobljeneTekme}:{v.prejeteTekme}
                  {' · '}nizi {v.dobljeniNizi}:{v.prejetiNizi}
                </span>
                <span className="lestvica-mobi__tocke">{v.tocke}</span>
              </button>
            )
          })}
        </div>
      )}

      {vrstice.length > 0 && <LegendaCon liga={liga} cilji={cilji} meje={meje} mobi />}
      <IzenaceneEkipe vrstice={vrstice} />
    </div>
  )
}

/* Legenda con lestvice, od vrha navzdol v istem vrstnem redu kot pasovi:
   napreduje, kvalifikacije za napredovanje, kvalifikacije za obstanek,
   izpade. Ustvarjene kvalifikacije so povezava nanje — gledalec iz lestvice
   pride naravnost do para, ki odloča o mestu.

   Liga kvalifikacij sama nosi zgornja mesta kot »napreduje« in spodnja kot
   »izpade« (male lige) — tam legenda pove, v kateri ligi ekipe igrajo. */
function LegendaCon({
  liga,
  cilji,
  meje,
  mobi = false,
}: {
  liga: LigaDto
  cilji: { visja: string | null; nizja: string | null }
  meje: MejaKvalifikacij[]
  mobi?: boolean
}) {
  const jeKval = liga.idKvalifikacijeVisja != null
  const postavke: { razred: string; besedilo: string; povezava: LigaDto | null }[] = []
  if (liga.stNapreduje > 0) {
    postavke.push({
      razred: 'napreduje',
      besedilo: jeKval
        ? `Igra v ${ligaVMestniku(liga.kvalifikacijeVisjaIme ?? '')}`
        : cilji.visja ? `Napreduje v ${ligaVTozilniku(cilji.visja)}` : 'Napreduje',
      povezava: null,
    })
  }
  if (liga.stKvalifikacijeGor > 0) {
    postavke.push({
      razred: 'kvalifikacije_gor',
      besedilo: cilji.visja ? `Kvalifikacije za ${ligaVTozilniku(cilji.visja)}` : 'Kvalifikacije za napredovanje',
      povezava: meje.find((m) => m.smer === 'GOR')?.obstojece ?? null,
    })
  }
  if (liga.stKvalifikacijeDol > 0) {
    const dol = meje.filter((m) => m.smer === 'DOL')
    postavke.push({
      razred: 'kvalifikacije_dol',
      besedilo: 'Kvalifikacije za obstanek',
      /* Z več nižjimi ligami je kvalifikacij več - takrat povezave ni, vodi
         jih piramida (vrstice »kval.«). */
      povezava: dol.length === 1 ? dol[0].obstojece : null,
    })
  }
  if (liga.stIzpade > 0) {
    postavke.push({
      razred: 'izpade',
      besedilo: jeKval
        ? `Igra v ${ligaVMestniku(liga.kvalifikacijeNizjaIme ?? '')}`
        : cilji.nizja ? `Izpade v ${ligaVTozilniku(cilji.nizja)}` : 'Izpade',
      povezava: null,
    })
  }
  if (postavke.length === 0) return null

  return (
    <div className={'legenda' + (mobi ? ' legenda--mobi' : '')}>
      {postavke.map((p) => (
        <span key={p.razred} className="legenda__postavka">
          <span className={`legenda__znak legenda__znak--${p.razred}`} />
          {p.povezava ? <Link to={`/lige/${p.povezava.id}`}>{p.besedilo}</Link> : p.besedilo}
        </span>
      ))}
    </div>
  )
}

/* Pod lestvico, kadar imata vsaj dve ekipi enako točk: po čem se razvrstita.
   Številke v vrstici tega ne povedo same - po prvem kolu Savinja B je Tempo 2
   s tekmami 5:5 stal pod Kamerado s 4:6, ker je odločil medsebojni izid.
   Vrstni red je isti kot v zaledju (LestvicaLigeStoritev). */
function IzenaceneEkipe({ vrstice }: { vrstice: LestvicaEkipeDto[] }) {
  const tocke = vrstice.map((v) => v.tocke)
  if (new Set(tocke).size === tocke.length) return null
  return (
    <p className="namig">
      Pri enakem številu točk odloči medsebojni izid, nato razlika tekem in nato
      razlika nizov.
    </p>
  )
}

function vrsticaRazred(v: LestvicaEkipeDto, odprta: boolean): string {
  return (
    'lestvica__vrsta' +
    (v.cona ? ` lestvica__vrsta--${v.cona.toLowerCase()}` : '') +
    (odprta ? ' lestvica__vrsta--odprta' : '')
  )
}

/* Kam se iz te lige napreduje in kam izpade — ime pride iz piramide, da legenda
   ne govori splošno (»Napreduje«), ampak konkretno (»Napreduje v 1. SNTL«). */
function ciljneLige(
  liga: LigaDto,
  nivoji: PiramidaNivo[],
): { visja: string | null; nizja: string | null } {
  const nizje = nizjeLige(liga, nivoji.flatMap((n) => n.lige)).map((k) => k.ime)
  return {
    visja: liga.visjaLigaIme,
    nizja: nizje.length > 0 ? nizje.join(' / ') : null,
  }
}

const OZNAKE_FORME: Record<IzidEkipe, string> = {
  Z: 'zmaga',
  N: 'neodločeno',
  P: 'poraz',
}

/* Koliko zadnjih srečanj kaže forma: namizna tabela ima zanjo stolpec, na
   telefonu pa stoji ob imenu ekipe, kjer bi pet znakov s črko imenu pojedlo
   tretjino vrstice. */
const FORMA_NAMIZJE = 5
const FORMA_TELEFON = 3

/* Forma ekipe: njena zadnja končana srečanja, najstarejše levo. Šteje izid
   srečanja (dobljene tekme), ne posamične tekme. */
function forma(idEkipa: number, srecanja: SrecanjeDto[], koliko: number): IzidEkipe[] {
  return srecanja
    .filter(
      (s) =>
        s.status === 'KONCANO' && (s.idEkipaDomaci === idEkipa || s.idEkipaGost === idEkipa),
    )
    .sort((a, b) => a.kolo - b.kolo)
    .slice(-koliko)
    .map((s) => izidZaEkipo(s, idEkipa))
}

function Forma({ znaki }: { znaki: IzidEkipe[] }) {
  if (znaki.length === 0) return null
  return (
    <span className="lestvica__forma">
      {znaki.map((z, i) => (
        <span key={i} className={`lestvica__forma-znak lestvica__forma-znak--${z}`}>
          {/* V ozki namizni tabeli (641–720 px) je značka le kvadratek, zato
              mora črka ostati dosegljiva bralniku zaslona; skrije jo CSS, ne
              pogojni izris. */}
          <span className="lestvica__forma-crka">{z}</span>
          <span className="samo-za-bralnik">{OZNAKE_FORME[z]}</span>
        </span>
      ))}
    </span>
  )
}

/* ---------- Razpored ---------- */

/* Kadar pare ni izžrebala aplikacija, ob robu razporeda (v vrstici »Vsa
   kola«) stoji droben napis »Ročni žreb«; pojasnilo se odpre ob prehodu miške
   oz. ob dotiku. Prej je bila to cela vrstica nad razporedom, ki je zvenela
   kot opozorilo, da je z žrebom nekaj narobe. Gledalec mora še vedno izvedeti,
   od kod razpored je - sicer bi igralec, ki je pare dobil po pošti, sklepal,
   da je aplikacija izžrebala nove - zato je pojasnilo na dosegu. */
function OznakaRocnegaZreba() {
  return <ZrebOblacek oznaka="Ročni žreb">{POJASNILO_ROCNEGA_ZREBA}</ZrebOblacek>
}

/* Poved o prestavitvi pod vrstico srečanja: »Prestavljeno iz 5. kola« in, če ga
   je organizator vpisal, razlog. Srečanje stoji samo v kolu, v katerem se igra,
   zato je tu edino mesto, kjer gledalec izve, da je bilo kje drugje predvideno. */
function OpombaPrestavitve({ s }: { s: SrecanjeDto }) {
  const opis = opisPrestavitve(s, true)
  if (!opis) return null
  return (
    <span className="liga__srecanje-opomba liga__srecanje-opomba--prestavljeno">
      {opis.naslov}
      {opis.razlog && <span className="liga__srecanje-razlog">{opis.razlog}</span>}
    </span>
  )
}

/* »Srečanje«, »srečanji«, »srečanja«, »srečanj« glede na število. */
function sklonSrecanj(n: number): string {
  const ostanek = n % 100
  if (ostanek === 1) return 'srečanje'
  if (ostanek === 2) return 'srečanji'
  if (ostanek === 3 || ostanek === 4) return 'srečanja'
  return 'srečanj'
}

/* Prestavljena srečanja brez novega termina: ne sodijo v noben dan, zato jih
   kola ne kažejo. Stojijo pod »?« na koncu traku kol, kot da bi bilo to še eno
   kolo - igralec, ki svojega srečanja ne najde v nobenem kolu, pogleda tja;
   ko organizator vpiše dan, se srečanje pokaže v svojem kolu. */
function SrecanjaBrezTermina({ srecanja, mobi }: { srecanja: SrecanjeDto[]; mobi: boolean }) {
  const vrstica = (s: SrecanjeDto) => (
    <Link
      key={s.id}
      to={`/srecanja/${s.id}`}
      className={mobi ? 'liga-mobi__srecanje' : 'liga__srecanje'}
    >
      <span
        className={
          mobi
            ? 'liga-mobi__ekipa liga-mobi__ekipa--desno'
            : 'liga__srecanje-ekipa liga__srecanje-ekipa--desno'
        }
      >
        {s.domaci}
      </span>
      <span
        className={
          mobi
            ? 'liga-mobi__izid liga-mobi__izid--caka'
            : 'liga__srecanje-izid liga__srecanje-izid--caka'
        }
      >
        vs
      </span>
      <span className={mobi ? 'liga-mobi__ekipa' : 'liga__srecanje-ekipa'}>{s.gost}</span>
      {!mobi && <span className="liga__srecanje-dejanje">Postava</span>}
      <OpombaPrestavitve s={s} />
    </Link>
  )
  return mobi ? (
    <div className="liga-mobi__srecanja">{srecanja.map(vrstica)}</div>
  ) : (
    <ul className="liga__srecanja">
      {srecanja.map((s) => (
        <li key={s.id}>{vrstica(s)}</li>
      ))}
    </ul>
  )
}

/* Napis ob izbiri »?« v krmarju kola (namizje in telefon). */
function metaBrezTermina(n: number): string {
  return `${n} ${sklonSrecanj(n)} · termin še ni znan`
}

/* Gumb »?« na koncu traku kol - samo kadar je kaj brez termina. */
function GumbBrezTermina({
  stevilo,
  izbran,
  razred,
  onIzberi,
}: {
  stevilo: number
  izbran: boolean
  /* Razred gumba traku (namizje oz. telefon) in njegov »izbrano« */
  razred: string
  onIzberi: () => void
}) {
  if (stevilo === 0) return null
  const opis = `Brez termina — ${metaBrezTermina(stevilo)}`
  return (
    <button
      type="button"
      className={razred + (izbran ? ` ${razred}--izbrano` : '') + ` ${razred}--brez-termina`}
      aria-current={izbran ? 'true' : undefined}
      aria-label={opis}
      title={opis}
      onClick={onIzberi}
    >
      ?
    </button>
  )
}

interface RazporedLastnosti {
  srecanja: SrecanjeDto[]
  /* Prestavljena srečanja brez novega termina - ne sodijo v noben dan (kola jih
     ne kažejo), zato jih kaže »?« na koncu traku kol (KOLO_BREZ_TERMINA). */
  cakajoca: SrecanjeDto[]
  kola: number[]
  kolo: number
  odigranihKol: number
  /* Ali je pare vpisal organizator namesto žreba (oznaka ob robu razporeda
     to pove vsakemu obiskovalcu, tudi gostu). */
  rocniZreb: boolean
  koloOdigrano: (kolo: number) => boolean
  onKolo: (kolo: number) => void
}

function Razpored({
  srecanja,
  cakajoca,
  kola,
  kolo,
  odigranihKol,
  rocniZreb,
  koloOdigrano,
  onKolo,
}: RazporedLastnosti) {
  const brezTermina = kolo === KOLO_BREZ_TERMINA
  /* »?« je zadnja postaja traku: »Naslednje« z zadnjega kola vodi vanj. */
  const postaje = cakajoca.length > 0 ? [...kola, KOLO_BREZ_TERMINA] : kola
  const mesto = postaje.indexOf(kolo)
  const vKolu = srecanja.filter((s) => s.kolo === kolo)
  const odigrano = !brezTermina && koloOdigrano(kolo)
  const meta = brezTermina ? metaBrezTermina(cakajoca.length) : metaKola(srecanja, kolo, odigrano)
  /* Termin kola, ki šele pride, je poudarjen - to je vprašanje, s katerim
     gledalec pride na razpored. */
  const poudarjenTermin = !brezTermina && !odigrano && terminKola(srecanja, kolo) != null

  return (
    <div>
      <div className="naslovna-vrstica">
        <h2>Razpored</h2>
        <span className="sekcija__meta">
          {kola.length} {kolTekst(kola.length)} · odigrano {odigranihKol}
        </span>
      </div>

      <div className="liga__krmar">
        <button
          type="button"
          className="izbirnik__gumb"
          disabled={mesto <= 0}
          onClick={() => onKolo(postaje[mesto - 1])}
        >
          ← Prejšnje
        </button>
        <span className="liga__krmar-sredina">
          <span className="liga__krmar-kolo">{brezTermina ? 'Brez termina' : `${kolo}. kolo`}</span>
          <span className={'sekcija__meta' + (poudarjenTermin ? ' liga__kolo-termin' : '')}>
            {meta}
          </span>
        </span>
        <button
          type="button"
          className="izbirnik__gumb"
          disabled={mesto < 0 || mesto >= postaje.length - 1}
          onClick={() => onKolo(postaje[mesto + 1])}
        >
          Naslednje →
        </button>
      </div>

      {brezTermina && <SrecanjaBrezTermina srecanja={cakajoca} mobi={false} />}

      <ul className="liga__srecanja">
        {skupineKola(vKolu).map((skupina) => (
          <Fragment key={skupina.naslov ?? ''}>
            {skupina.naslov && <li className="liga__ura">{skupina.naslov}</li>}
            {skupina.srecanja.map((s) => {
              const konec = s.status === 'KONCANO'
              const domZmaga = konec && s.dobljeneDomaci > s.dobljeneGost
              const gostZmaga = konec && s.dobljeneGost > s.dobljeneDomaci
              const zamuja = brezIzida(s)
              return (
                <li key={s.id}>
                  <Link to={`/srecanja/${s.id}`} className="liga__srecanje">
                    <span
                      className={
                        'liga__srecanje-ekipa liga__srecanje-ekipa--desno' +
                        (domZmaga ? ' liga__srecanje-ekipa--zmaga' : '') +
                        (gostZmaga ? ' liga__srecanje-ekipa--poraz' : '')
                      }
                    >
                      {s.domaci}
                    </span>
                    <span
                      className={
                        'liga__srecanje-izid' + (konec ? '' : ' liga__srecanje-izid--caka')
                      }
                    >
                      {konec ? `${s.dobljeneDomaci} : ${s.dobljeneGost}` : zamuja ? '—' : 'vs'}
                      {/* Registriran izid ni odigran - brez oznake bi se 5 : 0 bralo kot tekma. */}
                      {konec && s.brezBoja && <span className="liga__brez-borbe" title="brez borbe">b. b.</span>}
                      {/* Prenesen izid je bil odigran v predtekmovanju, tu tekem nima. */}
                      {konec && s.prenesen && <span className="liga__brez-borbe" title="izid prenesen iz predtekmovanja">prenesen</span>}
                    </span>
                    <span
                      className={
                        'liga__srecanje-ekipa' +
                        (gostZmaga ? ' liga__srecanje-ekipa--zmaga' : '') +
                        (domZmaga ? ' liga__srecanje-ekipa--poraz' : '')
                      }
                    >
                      {s.gost}
                    </span>
                    <span className="liga__srecanje-dejanje">{konec ? 'Zapisnik' : 'Postava'}</span>
                    <OpombaPrestavitve s={s} />
                    {zamuja && <span className="liga__srecanje-opomba">Izid ni vpisan</span>}
                  </Link>
                </li>
              )
            })}
          </Fragment>
        ))}
      </ul>

      <div className="liga__trak">
        <div className="podnaslov-sekcije liga__trak-glava">
          <span>Vsa kola</span>
          {rocniZreb && <OznakaRocnegaZreba />}
        </div>
        <div className="liga__trak-kol">
          {kola.map((k) => (
            <button
              type="button"
              key={k}
              className={
                'liga__trak-gumb' +
                (koloOdigrano(k) ? ' liga__trak-gumb--odigrano' : '') +
                (k === kolo ? ' liga__trak-gumb--izbrano' : '')
              }
              aria-current={k === kolo ? 'true' : undefined}
              /* Gumb je samo številka; termin mora do bralnika zaslona in do
                 miške priti tu, sicer je trak brez pomena. */
              aria-label={`${k}. kolo — ${metaKola(srecanja, k, koloOdigrano(k))}`}
              title={metaKola(srecanja, k, koloOdigrano(k))}
              onClick={() => onKolo(k)}
            >
              {k}
            </button>
          ))}
          <GumbBrezTermina
            stevilo={cakajoca.length}
            izbran={brezTermina}
            razred="liga__trak-gumb"
            onIzberi={() => onKolo(KOLO_BREZ_TERMINA)}
          />
        </div>
      </div>
    </div>
  )
}

/* Isti razpored na telefonu. Krmar kola je tri celice (← / kolo z datumom /
   →) namesto treh gumbov z besedilom: »Prejšnje« in »Naslednje« sta pri
   390 px pojedla ves prostor, smer pa nosi že puščica. Naslova »Razpored« ni
   - pove ga zavihek, ki je pripeljal sem. */
function RazporedMobi({
  srecanja,
  cakajoca,
  kola,
  kolo,
  rocniZreb,
  koloOdigrano,
  onKolo,
}: Omit<RazporedLastnosti, 'odigranihKol'>) {
  const brezTermina = kolo === KOLO_BREZ_TERMINA
  const postaje = cakajoca.length > 0 ? [...kola, KOLO_BREZ_TERMINA] : kola
  const mesto = postaje.indexOf(kolo)
  const vKolu = srecanja.filter((s) => s.kolo === kolo)
  const odigrano = !brezTermina && koloOdigrano(kolo)
  const meta = brezTermina ? metaBrezTermina(cakajoca.length) : metaKola(srecanja, kolo, odigrano)
  const poudarjenTermin = !brezTermina && !odigrano && terminKola(srecanja, kolo) != null

  return (
    <>
      <div>
        <div className="liga-mobi__krmar">
          <button
            type="button"
            className="liga-mobi__krmar-gumb"
            aria-label="Prejšnje kolo"
            disabled={mesto <= 0}
            onClick={() => onKolo(postaje[mesto - 1])}
          >
            ←
          </button>
          <span className="liga-mobi__krmar-sredina">
            <span className="liga-mobi__kolo">{brezTermina ? 'Brez termina' : `${kolo}. kolo`}</span>
            <span
              className={
                'liga-mobi__kolo-meta' + (poudarjenTermin ? ' liga__kolo-termin' : '')
              }
            >
              {meta}
            </span>
          </span>
          <button
            type="button"
            className="liga-mobi__krmar-gumb"
            aria-label="Naslednje kolo"
            disabled={mesto < 0 || mesto >= postaje.length - 1}
            onClick={() => onKolo(postaje[mesto + 1])}
          >
            →
          </button>
        </div>

        {brezTermina && <SrecanjaBrezTermina srecanja={cakajoca} mobi />}

        <div className="liga-mobi__srecanja">
          {skupineKola(vKolu).map((skupina) => (
            <Fragment key={skupina.naslov ?? ''}>
              {skupina.naslov && <div className="liga__ura">{skupina.naslov}</div>}
              {skupina.srecanja.map((s) => {
                const konec = s.status === 'KONCANO'
                const domZmaga = konec && s.dobljeneDomaci > s.dobljeneGost
                const gostZmaga = konec && s.dobljeneGost > s.dobljeneDomaci
                const zamuja = brezIzida(s)
                return (
                  <Link key={s.id} to={`/srecanja/${s.id}`} className="liga-mobi__srecanje">
                    <span
                      className={
                        'liga-mobi__ekipa liga-mobi__ekipa--desno' +
                        (gostZmaga ? ' liga-mobi__ekipa--poraz' : '')
                      }
                    >
                      {s.domaci}
                    </span>
                    <span
                      className={'liga-mobi__izid' + (konec ? '' : ' liga-mobi__izid--caka')}
                    >
                      {konec ? `${s.dobljeneDomaci} : ${s.dobljeneGost}` : zamuja ? '—' : 'vs'}
                      {konec && s.brezBoja && <span className="liga__brez-borbe" title="brez borbe">b. b.</span>}
                      {konec && s.prenesen && <span className="liga__brez-borbe" title="izid prenesen iz predtekmovanja">prenesen</span>}
                    </span>
                    <span
                      className={
                        'liga-mobi__ekipa' + (domZmaga ? ' liga-mobi__ekipa--poraz' : '')
                      }
                    >
                      {s.gost}
                    </span>
                    <OpombaPrestavitve s={s} />
                    {zamuja && <span className="liga__srecanje-opomba">Izid ni vpisan</span>}
                  </Link>
                )
              })}
            </Fragment>
          ))}
        </div>
      </div>

      <div>
        <div className="liga-mobi__trak-naslov">
          <span>Vsa kola</span>
          {rocniZreb && <OznakaRocnegaZreba />}
        </div>
        <div className="liga-mobi__trak">
          {kola.map((k) => (
            <button
              type="button"
              key={k}
              className={
                'liga-mobi__trak-gumb' +
                (koloOdigrano(k) ? ' liga-mobi__trak-gumb--odigrano' : '') +
                (k === kolo ? ' liga-mobi__trak-gumb--izbrano' : '')
              }
              aria-current={k === kolo ? 'true' : undefined}
              aria-label={`${k}. kolo — ${metaKola(srecanja, k, koloOdigrano(k))}`}
              onClick={() => onKolo(k)}
            >
              {k}
            </button>
          ))}
          <GumbBrezTermina
            stevilo={cakajoca.length}
            izbran={brezTermina}
            razred="liga-mobi__trak-gumb"
            onIzberi={() => onKolo(KOLO_BREZ_TERMINA)}
          />
        </div>
      </div>
    </>
  )
}

/* ---------- Pravila (modalno okno) ---------- */

/* Pravila so referenca: gledalec jih pogleda enkrat, zato jih stran ne nosi v
   glavi, ampak jih odpre okno. Pari so isti kot prej (kolofon oznaka <-> vrednost). */
function PravilaOkno({
  liga,
  lahkoUreja,
  smemUrejatiPrehode,
  nizje,
  onUredi,
  onUrediPrehode,
  onZapri,
}: {
  liga: LigaDto
  lahkoUreja: boolean
  /* Prehodi se ne zaklenejo z razporedom, zato ima urejanje svoj pogoj. */
  smemUrejatiPrehode: boolean
  nizje: LigaDto[]
  onUredi: () => void
  onUrediPrehode: () => void
  onZapri: () => void
}) {
  const podatki: [string, string][] = [
    ['Format', OZNAKE_FORMAT[liga.formatSrecanja]],
    ['Nizi', `prvi do ${nizovZaZmago(liga.steviloNizov)}`],
    ['Konec srečanja', liga.zmagZaSrecanje ? `prvi do ${liga.zmagZaSrecanje} zmag` : 'vse tekme'],
    ['Sistem', liga.dvokrozno ? 'dvokrožno' : 'enokrožno'],
    ['Kolo', opisKola(liga.ureSrecanj)],
    /* Kako so nastali pari, je del opisa tekmovanja — pred žrebom pa še ni
       odgovora, zato se vrstica takrat ne izpiše. */
    ...(liga.dejanskiStatus === 'PRIPRAVA'
      ? []
      : ([['Žreb', liga.rocniZreb ? 'vpisal organizator' : 'naključni']] as [string, string][])),
    ['Točke', `${liga.tockeZmaga} / ${liga.tockeNeodloceno} / ${liga.tockePoraz} (Z/N/P)`],
    /* Pravila SNTL: ekipi, ki izgubi brez borbe, se odšteje še točka. */
    ...(liga.odbitekBrezBoja > 0
      ? ([['Poraz brez borbe', `−${liga.odbitekBrezBoja} ${liga.odbitekBrezBoja === 1 ? 'točka' : 'točki'} od skupnih`]] as [string, string][])
      : []),
    ['Neodločeno', liga.dovoljenoNeodloceno ? 'mogoče' : 'ni mogoče'],
    ['Dvojna registracija', liga.prepovedDvojneRegistracije ? 'prepovedana' : 'dovoljena'],
    ['Raven tekmovanja', OZNAKE_RAVEN[liga.raven]],
  ]
  if (liga.idKvalifikacijeVisja != null) {
    /* Liga kvalifikacij ni v piramidi - pove, med katerima ligama se igra. */
    podatki.push(['Kvalifikacije', `${liga.kvalifikacijeVisjaIme} / ${liga.kvalifikacijeNizjaIme}`])
    podatki.push(['Način', nacinKvalifikacij(liga)])
  } else {
    podatki.push(['Višja liga', liga.visjaLigaIme ?? '—'])
    podatki.push(['Nižje lige', nizje.length > 0 ? nizje.map((k) => k.ime).join(' · ') : '—'])
    podatki.push(['Napreduje', String(liga.stNapreduje)])
    if (liga.stKvalifikacijeGor > 0) {
      podatki.push(['Kvalifikacije za napredovanje', String(liga.stKvalifikacijeGor)])
    }
    podatki.push(['Izpade', String(liga.stIzpade)])
    if (liga.stKvalifikacijeDol > 0) {
      podatki.push(['Kvalifikacije za obstanek', String(liga.stKvalifikacijeDol)])
    }
  }

  return (
    <ModalnoOkno naslov="Pravila lige" onZapri={onZapri}>
      {lahkoUreja && (
        <div className="liga__pravila-dejanje">
          <button type="button" className="gumb gumb--majhen" onClick={onUredi}>
            Uredi pravila
          </button>
          <Namig clanek="liga-nova" razdelek="urejanje" />
        </div>
      )}
      {smemUrejatiPrehode && (
        <div className="liga__pravila-dejanje">
          <button type="button" className="gumb gumb--majhen" onClick={onUrediPrehode}>
            Uredi prehode
          </button>
          <Namig clanek="prehodi" />
        </div>
      )}
      <dl className="opis-mreza">
        {podatki.map(([k, v]) => (
          <div key={k} className="opis-mreza__par">
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </ModalnoOkno>
  )
}

/* ---------- Ekipe in kader ---------- */

/* Ime ekipe z oznako pod njim. Oznaka se izpiše samo, kadar kaj pove:
   pri klubski ekipi z lastnim imenom klub (sicer JE ime že klub), pri prosti
   pa to, da klub nima — sicer bi bila v seznamu videti kot vsaka druga. */
function ImeEkipe({ ekipa, par }: { ekipa: EkipaDto; par?: string | null }) {
  const oznaka = ekipa.klub === null ? 'prosta ekipa' : ekipa.ime ? ekipa.klub : null
  /* Par je pri enakomerni razvrstitvi glavna informacija vrstice: s to ekipo se
     sezona konča in z njo se v vsakem krogu deli nasprotnike. Zato stoji pred
     klubom, ki ga v tem pogledu nihče ne išče. */
  const podnapis = [par ? `par: ${par}` : null, oznaka].filter(Boolean).join(' · ')
  return (
    <span className="liga__ekipa-ime">
      <span>{ekipa.prikazanoIme}</span>
      {podnapis && <span className="liga__ekipa-oznaka">{podnapis}</span>}
    </span>
  )
}

/* Par ekipe na danem mestu jakostne lestvice: i-ta ekipa zgornje polovice se
   zveže z i-to ekipo spodnje (pri 10 ekipah A-F, B-G …). Pri lihem številu
   ekip zadnja iz zgornje polovice partnerja nima — v svojem krogu počiva. */
function parEkipe(seznam: EkipaDto[], indeks: number): string | null {
  const polovica = Math.ceil(seznam.length / 2)
  const parIndeks = indeks < polovica ? indeks + polovica : indeks - polovica
  return seznam[parIndeks]?.prikazanoIme ?? null
}

/* Koliko kol ima en krog razporeda po parih. Pri lihem številu parov (10, 6,
   14 ekip) v vsakem krogu en par ostane brez nasprotnega para — takrat odigra
   svoj medsebojni dvoboj in v drugem kolu počiva, zato ima liga eno kolo več
   kot pri navadnem žrebu. Drugače ne gre: lihega števila parov ni mogoče
   razdeliti na dvoboje parov. */
function kolaPoParih(stEkip: number): { kol: number; koloVec: boolean } {
  const m = stEkip % 2 === 0 ? stEkip : stEkip + 1
  const parov = m / 2
  const kol = parov % 2 === 0 ? 2 * (parov - 1) + 1 : 2 * parov
  return { kol, koloVec: kol > m - 1 }
}

/* Koliko kol bo liga imela in zakaj — organizator to izve PRED žrebom, ne
   šele iz razporeda: pri lihem številu parov je kol na krog eno več kot doslej
   in vsaka ekipa enkrat počiva. */
function namigOKolih(stEkip: number, dvokrozno: boolean): string {
  const { kol, koloVec } = kolaPoParih(stEkip)
  const skupaj = dvokrozno ? kol * 2 : kol
  const uvod = `Pri ${stEkip} ekipah bo imela liga ${skupaj} ${kolTekst(skupaj)}`
  const razlaga = koloVec
    ? `${uvod} — eno na krog več kot pri navadnem žrebu, ker parov ni sodo število:`
      + ' v vsakem krogu en par nima nasprotnega para, zato odigra medsebojno srečanje'
      + ' in drugo kolo počiva.'
    : `${uvod}, enako kot pri navadnem žrebu; zadnje kolo kroga so medsebojna`
      + ' srečanja parov.'
  return stEkip % 2 === 0
    ? razlaga
    : `${razlaga} Ekip je liho, zato zadnja iz zgornje polovice para nima in v`
      + ' svojem krogu počiva.'
}

/* Ekipe in kader lige, ki že teče. Ekipe so takrat zaklenjene (od njih je
   odvisen razpored), kader pa ne: ekipa sredi sezone pripelje novega igralca in
   ta mora v kader, preden ga organizator postavi v tekmo ali vpiše kot menjavo.
   Zato se ekipa v oknu razpre v urejanje kadra in ne v izpis. */
function EkipeKaderOkno({ idLiga, onZapri }: { idLiga: number; onZapri: () => void }) {
  const ekipe = useQuery({ queryKey: ['ekipe', idLiga], queryFn: () => ligeApi.ekipe(idLiga) })
  const [odprta, nastaviOdprto] = useState<number | null>(null)

  return (
    <ModalnoOkno naslov="Ekipe in kader" onZapri={onZapri}>
      {ekipe.isPending && <p className="obvestilo">Nalaganje …</p>}
      <NapakaPoizvedbe poizvedba={ekipe} kaj="ekip" />
      {ekipe.data && ekipe.data.length === 0 && <p className="obvestilo">Ni še ekip.</p>}
      {ekipe.data && ekipe.data.length > 0 && (
        <ul className="liga__ekipe">
          {ekipe.data.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                className="liga__ekipa liga__ekipa--klikljiva"
                aria-expanded={odprta === e.id}
                onClick={() => nastaviOdprto(odprta === e.id ? null : e.id)}
              >
                <ImeEkipe ekipa={e} />
                <span className="sekcija__meta">
                  {kaderTekst(e.steviloKadra)} {odprta === e.id ? '▴' : '▾'}
                </span>
              </button>
              {odprta === e.id && (
                <div className="liga__kader">
                  {/* Ime se sme popraviti v vsakem stanju lige - tu, ker se
                      napaka v imenu opazi šele, ko liga že teče. */}
                  <PreimenovanjeEkipe ekipa={e} preimenuj={ligeApi.preimenujEkipo} />
                  <UrejanjeKadra idEkipa={e.id} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="namig">
        Ekipe so po žrebu zaklenjene, kader pa lahko dopolniš tudi med sezono. Kdor je za
        ekipo že igral, v kadru ostane. Ime ekipe lahko popraviš kadar koli — ekipo razpri.
      </p>
    </ModalnoOkno>
  )
}

/* Urejanje ekip in kadra, dokler je liga v pripravi. Sekcija stoji na strani
   (in ne v oknu), ker je to takrat glavno opravilo organizatorja: dodaj ekipe,
   sestavi kader, generiraj razpored. */
function EkipeUredi({ liga, onUrediPravila }: { liga: LigaDto; onUrediPravila: () => void }) {
  const idLiga = liga.id
  const steviloEkip = liga.steviloEkip
  /* Liga z enakomerno razvrstitvijo: seznam ekip ni šifrant prijavljenih,
     ampak jakostna lestvica, ki jo organizator uredi pred žrebom. */
  const enakomerna = liga.enakomernaRazvrstitev
  const dvokrozno = liga.dvokrozno
  const odjemalec = useQueryClient()
  const ekipe = useQuery({ queryKey: ['ekipe', idLiga], queryFn: () => ligeApi.ekipe(idLiga) })
  const klubi = useQuery({ queryKey: ['klubi'], queryFn: klubiApi.seznam })
  /* Vrsta ekipe je odločitev pred vnosom: klubska se izbere iz registra,
     prosta se poimenuje sama in v register klubov ne pride. */
  const [nacin, nastaviNacin] = useState<'klub' | 'prosta'>('klub')
  const [idKlub, nastaviKlub] = useState('')
  const [ime, nastaviIme] = useState('')
  const [urejanKader, nastaviUrejanKader] = useState<EkipaDto | null>(null)
  const [preimenovana, nastaviPreimenovano] = useState<EkipaDto | null>(null)
  const [zrebOdprt, nastaviZrebOdprt] = useState(false)

  /* Strežnik pošlje ekipe že v veljavnem jakostnem vrstnem redu; tu se ureja
     samo lokalna kopija, dokler je ne shranimo (isto kot jakostni vrstni red
     prijavljenih na dogodku). */
  const [vrstni, nastaviVrstni] = useState<EkipaDto[]>([])
  const kljucStreznika = (ekipe.data ?? []).map((e) => e.id).join(',')

  useEffect(() => {
    nastaviVrstni(ekipe.data ?? [])
    // ob spremembi seznama na strežniku (nova ekipa, odstranitev, shranjeno)
    // se lokalna kopija zavrže
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kljucStreznika])

  const osveziEkipe = () => odjemalec.invalidateQueries({ queryKey: ['ekipe', idLiga] })
  const osveziLigo = () => odjemalec.invalidateQueries({ queryKey: ['liga', idLiga] })

  /* Ime je pri prosti ekipi edino poimenovanje (strežnik zahteva vsaj dva
     znaka), pri klubski pa neobvezen nadomestek za »Klub N«. */
  const lahkoDodam = nacin === 'klub' ? idKlub !== '' : ime.trim().length >= 2

  const dodaj = useMutation({
    mutationFn: () =>
      ligeApi.dodajEkipo(idLiga, {
        idKlub: nacin === 'klub' ? Number(idKlub) : null,
        zaporedna: null,
        ime: ime.trim() || null,
      }),
    onSuccess: () => { osveziEkipe(); osveziLigo(); nastaviKlub(''); nastaviIme('') },
  })
  const odstrani = useMutation({
    mutationFn: (idEkipa: number) => ligeApi.odstraniEkipo(idEkipa),
    onSuccess: () => { osveziEkipe(); osveziLigo() },
  })
  const razpored = useMutation({
    mutationFn: () => ligeApi.generirajRazpored(idLiga),
    onSuccess: () => {
      odjemalec.invalidateQueries({ queryKey: ['srecanja', idLiga] })
      osveziLigo()
      odjemalec.invalidateQueries({ queryKey: ['lestvica', idLiga] })
    },
  })
  const shraniVrstniRed = useMutation({
    mutationFn: () => ligeApi.vrstniRedEkip(idLiga, vrstni.map((e) => e.id)),
    onSuccess: osveziEkipe,
  })

  /* Pri enakomerni razvrstitvi se ureja lokalna kopija (in se šele nato
     shrani), sicer je seznam tak, kot ga vrne strežnik. */
  const seznam = enakomerna ? vrstni : (ekipe.data ?? [])
  const spremenjenVrstniRed = enakomerna && seznam.map((e) => e.id).join(',') !== kljucStreznika
  const polovica = Math.ceil(seznam.length / 2)

  function premakni(indeks: number, zaKoliko: number) {
    const cilj = indeks + zaKoliko
    if (cilj < 0 || cilj >= vrstni.length) return
    const novi = [...vrstni]
    ;[novi[indeks], novi[cilj]] = [novi[cilj], novi[indeks]]
    nastaviVrstni(novi)
  }

  return (
    <div>
      <div className="naslovna-vrstica">
        <h2>
          Ekipe
          <Namig clanek="ekipe-kader" />
        </h2>
        <span className="sekcija__meta">{steviloEkip} od najmanj 2</span>
      </div>

      <div className="izbirnik liga__nacin-ekipe" role="group" aria-label="Vrsta ekipe">
        <button
          type="button"
          className={'izbirnik__gumb' + (nacin === 'klub' ? ' izbirnik__gumb--aktiven' : '')}
          aria-pressed={nacin === 'klub'}
          onClick={() => nastaviNacin('klub')}
        >
          Iz registra
        </button>
        <button
          type="button"
          className={'izbirnik__gumb' + (nacin === 'prosta' ? ' izbirnik__gumb--aktiven' : '')}
          aria-pressed={nacin === 'prosta'}
          onClick={() => nastaviNacin('prosta')}
        >
          Prosta ekipa
        </button>
      </div>

      <form
        className="obrazec__vrstica liga__dodaj-ekipo"
        onSubmit={(d) => {
          d.preventDefault()
          if (lahkoDodam && !dodaj.isPending) dodaj.mutate()
        }}
      >
        {nacin === 'klub' && (
          <IzbirnikKluba
            klubi={klubi.data ?? []}
            izbrano={idKlub ? Number(idKlub) : null}
            naSpremembo={(id) => nastaviKlub(id === null ? '' : String(id))}
          />
        )}
        <label className="obrazec__polje">
          <span>{nacin === 'klub' ? 'Ime ekipe (neobvezno)' : 'Ime ekipe'}</span>
          <input
            value={ime}
            maxLength={60}
            onChange={(d) => nastaviIme(d.target.value)}
            placeholder={nacin === 'klub' ? 'sicer klub in številka' : 'npr. Kuhinja'}
          />
        </label>
        <button className="gumb" type="submit" disabled={!lahkoDodam || dodaj.isPending}>
          + Dodaj ekipo
        </button>
      </form>
      {nacin === 'prosta' && (
        <p className="namig">
          Prosta ekipa nastopa samo v tej ligi in v register klubov ne pride. Kader ji sestaviš
          iz igralcev registra, enako kot klubski.
        </p>
      )}
      <SporociloNapake napaka={dodaj.error} />

      {enakomerna && seznam.length > 0 && (
        <p className="namig">
          Ekipe razvrsti po moči — najmočnejša na vrh. Žreb zveže prvo iz zgornje
          polovice s prvo iz spodnje, drugo z drugo in tako naprej; par nato v vsakem
          krogu igra proti istemu nasprotnemu paru (ena ekipa proti močnejši, druga
          proti šibkejši), sezono pa par konča z medsebojnim srečanjem.
        </p>
      )}

      {ekipe.data && ekipe.data.length === 0 && <p className="obvestilo">Ni še ekip.</p>}
      {seznam.length > 0 && (
        <ul className="liga__ekipe">
          {seznam.map((e, indeks) => (
            <Fragment key={e.id}>
              {enakomerna && indeks === polovica && seznam.length > 2 && (
                <li className="liga__polovica" aria-hidden="true"><span>spodnja polovica</span></li>
              )}
              <li className={'liga__ekipa' + (enakomerna ? ' liga__ekipa--jakost' : '')}>
                {/* Mesto in puščici sta eno: obe krmilita vrstni red, zato
                    stojita skupaj na levi in ne med dejanji ekipe — pri 375 px
                    se pet gumbov v eno vrsto ne zloži. */}
                {enakomerna && (
                  <span className="liga__mesto">
                    <span className="liga__mesto-st">{indeks + 1}.</span>
                    <button
                      className="gumb gumb--majhen"
                      disabled={indeks === 0}
                      title="Premakni navzgor"
                      aria-label={`Premakni ${e.prikazanoIme} navzgor`}
                      onClick={() => premakni(indeks, -1)}
                    >
                      ↑
                    </button>
                    <button
                      className="gumb gumb--majhen"
                      disabled={indeks === seznam.length - 1}
                      title="Premakni navzdol"
                      aria-label={`Premakni ${e.prikazanoIme} navzdol`}
                      onClick={() => premakni(indeks, 1)}
                    >
                      ↓
                    </button>
                  </span>
                )}
                <ImeEkipe ekipa={e} par={enakomerna ? parEkipe(seznam, indeks) : null} />
                <span className="liga__ekipa-gumbi">
                  <span className="sekcija__meta">{kaderTekst(e.steviloKadra)}</span>
                  <button className="gumb gumb--majhen" onClick={() => nastaviUrejanKader(e)}>Kader</button>
                  <button className="gumb gumb--majhen" onClick={() => nastaviPreimenovano(e)}>
                    Preimenuj
                  </button>
                  <button className="gumb gumb--majhen gumb--nevaren" onClick={() => odstrani.mutate(e.id)}>
                    Odstrani
                  </button>
                </span>
              </li>
            </Fragment>
          ))}
        </ul>
      )}
      <SporociloNapake napaka={odstrani.error} />

      {enakomerna && seznam.length > 1 && (
        <>
          <SporociloNapake napaka={shraniVrstniRed.error} />
          <div className="obrazec__gumbi">
            <button
              className="gumb"
              disabled={!spremenjenVrstniRed}
              onClick={() => nastaviVrstni(ekipe.data ?? [])}
            >
              Razveljavi
            </button>
            <button
              className="gumb gumb--glavni"
              disabled={!spremenjenVrstniRed || shraniVrstniRed.isPending}
              onClick={() => shraniVrstniRed.mutate()}
            >
              Shrani vrstni red
            </button>
          </div>
          <p className="namig">{namigOKolih(seznam.length, dvokrozno)}</p>
        </>
      )}

      <div className="liga__priprava-dejanja">
        <button
          className="gumb gumb--zreb"
          disabled={(ekipe.data?.length ?? 0) < 2 || razpored.isPending}
          onClick={() => razpored.mutate()}
        >
          Generiraj razpored
        </button>
        <Namig clanek="razpored" razdelek="zreb" />
        {/* Drugi način žreba in ne nastavitev prvega: pare je določil človek.
            Liga, ki se je doslej vodila na roke, ima razpored že razposlan
            igralcem in naključni žreb bi ga zavrgel. */}
        <button
          className="gumb"
          disabled={(ekipe.data?.length ?? 0) < 2}
          onClick={() => nastaviZrebOdprt(true)}
        >
          Vpiši razpored ročno
        </button>
        <Namig clanek="razpored" razdelek="rocno" />
        <button className="gumb gumb--majhen" onClick={onUrediPravila}>
          Uredi pravila
        </button>
      </div>
      <p className="namig">
        Žreb sestavi pare sam. Če je razpored že narejen na roke (in razposlan
        igralcem), ga vpiši — tako ostane tak, kot ga ljudje že imajo.
      </p>
      <SporociloNapake napaka={razpored.error} />

      {urejanKader && (
        <KaderOkno ekipa={urejanKader} onZapri={() => nastaviUrejanKader(null)} />
      )}

      {preimenovana && (
        <PreimenujEkipoOkno
          ekipa={preimenovana}
          preimenuj={ligeApi.preimenujEkipo}
          onZapri={() => nastaviPreimenovano(null)}
        />
      )}

      {zrebOdprt && (
        <RocniZrebOkno
          liga={liga}
          ekipe={seznam}
          onZapri={() => nastaviZrebOdprt(false)}
          onShranjeno={() => {
            odjemalec.invalidateQueries({ queryKey: ['srecanja', idLiga] })
            osveziLigo()
            odjemalec.invalidateQueries({ queryKey: ['lestvica', idLiga] })
            odjemalec.invalidateQueries({ queryKey: ['lige'] })
            odjemalec.invalidateQueries({ queryKey: ['domov-lige'] })
          }}
        />
      )}
    </div>
  )
}

function KaderOkno({ ekipa, onZapri }: { ekipa: EkipaDto; onZapri: () => void }) {
  return (
    <ModalnoOkno naslov={`Kader – ${ekipa.prikazanoIme}`} onZapri={onZapri}>
      <UrejanjeKadra idEkipa={ekipa.id} />
    </ModalnoOkno>
  )
}

/* Dodajanje in odstranjevanje igralcev kadra - isto v pripravi (okno ob ekipi)
   in med sezono (okno »Ekipe in kader«). Odstranitev igralca, ki je za ekipo že
   nastopil, strežnik zavrne in sporočilo se izpiše tu. */
function UrejanjeKadra({ idEkipa }: { idEkipa: number }) {
  const odjemalec = useQueryClient()
  const kader = useQuery({ queryKey: ['kader', idEkipa], queryFn: () => ligeApi.kader(idEkipa) })
  const igralci = useQuery({ queryKey: ['igralci'], queryFn: igralciApi.seznam })

  const osvezi = () => {
    odjemalec.invalidateQueries({ queryKey: ['kader', idEkipa] })
    /* Seznam ekip nosi velikost kadra, zato ga je treba osvežiti z njim;
       zapisnik srečanja pa ponudi kader za postavo in menjave. */
    odjemalec.invalidateQueries({ queryKey: ['ekipe'] })
    odjemalec.invalidateQueries({ queryKey: ['srecanje'] })
  }
  /* Izbira v polju igralca doda takoj - isto kot kader ekipnega dogodka. */
  const dodaj = useMutation({
    mutationFn: (idIgralec: number) => ligeApi.dodajVKader(idEkipa, { idIgralec, vrstniRed: null }),
    onSuccess: osvezi,
  })
  const odstrani = useMutation({
    mutationFn: (idKader: number) => ligeApi.odstraniIzKadra(idKader),
    onSuccess: osvezi,
  })

  const vKadru = new Set(kader.data?.map((k) => k.idIgralec))
  const naVoljo = igralci.data?.filter((i) => !vKadru.has(i.id)) ?? []

  return (
    <>
      <div className="liga__dodaj-ekipo">
        <IzbirnikIgralca
          oznaka="Dodaj igralca v kader"
          vidnaOznaka
          namig="Vpiši ime igralca"
          igralci={naVoljo}
          izkljuci=""
          naSpremembo={(id) => dodaj.mutate(id)}
        />
      </div>
      <SporociloNapake napaka={dodaj.error} />

      {kader.data && kader.data.length === 0 && <p className="obvestilo">Kader je prazen.</p>}
      {kader.data && kader.data.length > 0 && (
        <ul className="liga__ekipe">
          {kader.data.map((k) => (
            <li key={k.id} className="liga__ekipa">
              <span>{k.polnoIme}{k.rating != null && <span className="liga__rating"> {k.rating}</span>}</span>
              <button className="gumb gumb--majhen gumb--nevaren" onClick={() => odstrani.mutate(k.id)}>
                Odstrani
              </button>
            </li>
          ))}
        </ul>
      )}
      <SporociloNapake napaka={odstrani.error} />
    </>
  )
}

/* ---------- Sklanjanje ---------- */

function ekipTekst(n: number): string {
  if (n === 1) return 'ekipa'
  if (n === 2) return 'ekipi'
  if (n === 3 || n === 4) return 'ekipe'
  return 'ekip'
}

/* Kako se kolo igra, za pravila lige: en krog ali večer z več krogi, vsak ob
   svoji uri (»vsaka ekipa 2 srečanji · 18.30, 19.45«). */
function opisKola(ure: string[] | null): string {
  if (!ure) return 'vsaka ekipa 1 srečanje'
  const n = ure.length
  const oblika = n === 2 ? 'srečanji' : n <= 4 ? 'srečanja' : 'srečanj'
  return `vsaka ekipa ${n} ${oblika} · ${ure.map((u) => oblikujUro(u) || 'ura ni določena').join(', ')}`
}

/* Slovnično pravilna oblika besede "kolo" glede na število. */
function kolTekst(n: number): string {
  if (n === 1) return 'kolo'
  if (n === 2) return 'koli'
  if (n === 3 || n === 4) return 'kola'
  return 'kol'
}

/* Velikost kadra v vrstici ekipe; prazen kader je stanje in ne "0 igralcev". */
function kaderTekst(n: number): string {
  if (n === 0) return 'kader prazen'
  if (n === 1) return '1 igralec'
  if (n === 2) return '2 igralca'
  if (n === 3 || n === 4) return `${n} igralci`
  return `${n} igralcev`
}

function napredujeTekst(n: number): string {
  if (n === 1) return 'napreduje'
  if (n === 2) return 'napredujeta'
  return 'napredujejo'
}

function izpadeTekst(n: number): string {
  if (n === 1) return 'izpade'
  if (n === 2) return 'izpadeta'
  return 'izpadejo'
}
