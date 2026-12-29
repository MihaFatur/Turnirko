/* Stran enega turnirja: osnovni podatki, seznam dogodkov (tekmovanj)
   in dodajanje novega dogodka. Turnir se lahko zakljuci sele, ko so
   zakljuceni vsi njegovi dogodki - to pravilo preverja zaledje.

   Glava (DESIGN.md 4f) ima pod imenom eno vrstico: glavno dejanje, ki se menja
   po fazi turnirja (pomozno/glavaTurnirja), in napredek. Vsa druga dejanja so v
   predalu »Uredi turnir« (PredalTurnirja). Gost vidi samo ime, stanje in
   napredek. Na telefonu je »Uredi turnir« v lepljivi glavi. */
import { ZdajNaMizah } from '../komponente/ZdajNaMizah'
import { useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'

import { dogodkiApi, stupaApi, turnirjiApi } from '../api/zahteve'
import type { DogodekDto } from '../api/tipi'
import {
  OZNAKE_RAVEN,
  OZNAKE_SISTEM_KRATKO,
  OZNAKE_SISTEM_MOBI,
  OZNAKE_SPOL_KATEGORIJA,
} from '../api/tipi'
import { useAvtentikacija } from '../avtentikacija/AvtentikacijaKontekst'
import { GlavaDejanja, GlavaZavihki, useNazaj } from '../komponente/GlavaTelefona'
import { DogodekObrazecOkno } from '../komponente/DogodekObrazecOkno'
import { TurnirObrazecOkno } from './TurnirjiStran'
import { LogotipOkno } from '../komponente/LogotipOkno'
import { LogotipTekmovanja } from '../komponente/LogotipTekmovanja'
import { OrganizatorjiOkno } from '../komponente/OrganizatorjiOkno'
import { PokroviteljiOkno } from '../komponente/PokroviteljiOkno'
import { PokroviteljiTrak } from '../komponente/PokroviteljiTrak'
import { PredalTurnirja } from '../komponente/PredalTurnirja'
import { useBranjeListkovNaVoljo } from '../pomozno/useBranjeListkov'
import { PotrditvenoOkno } from '../komponente/PotrditvenoOkno'
import { NapakaPoizvedbe } from '../komponente/NapakaPoizvedbe'
import { PrenosZrebaOkno } from '../komponente/PrenosZrebaOkno'
import { OpozoriloOsvezitve } from '../komponente/OpozoriloOsvezitve'
import { Napredek, PalicaMobi } from '../komponente/Napredek'
import { NastavitveZanimivosti } from '../komponente/NastavitveZanimivosti'
import { ZanimivostiTekmovanja } from '../komponente/ZanimivostiTekmovanja'
import { SporociloNapake } from '../komponente/SporociloNapake'
import { Namig } from '../pomoc/Namig'
import { StatusMobi, ZnackaStatusa, ZnackaVNaslovu } from '../komponente/Znacka'
import {
  oblikujObdobje,
  oblikujObdobjeKratko,
  sklonEkip,
  sklonNizov,
  sklonPrijav,
  sklonPrijavljenih,
  sklonSkupin,
  sklonTekmovanj,
} from '../pomozno/oblikovanje'
import { dejanjaGlaveTurnirja, type DejanjeTurnirja } from '../pomozno/glavaTurnirja'
import { intervalOsvezevanja, prikazStrani } from '../pomozno/osvezevanje'
import { useNaslovStrani } from '../pomozno/naslovStrani'
import { useTelefon } from '../pomozno/telefon'
import { zaporaZakljucka } from '../pomozno/zakljucekTurnirja'
import { PRAG_ZANIMIVOSTI } from '../pomozno/zanimivosti'
import { imaMrezoZaTisk, jeKandidatZaTiskMreze } from '../pomozno/zrebMreze'
import { imaZrebanoSkupine } from '../pomozno/zrebSkupin'

/* Zavihka strani turnirja. »Zanimivosti« so čez VSE dogodke skupaj — na ravni
   ene kategorije je tekem pogosto premalo, da bi kaj povedale. */
type PogledTurnirja = 'DOGODKI' | 'ZANIMIVOSTI'

export function TurnirStran() {
  const { id } = useParams()
  const idTurnirja = Number(id)
  /* Dodeljen dostop (V62) je vezan na id turnirja, zato ga smemUrejati dobi zraven. */
  const dostopTurnirja = { vrsta: 'turnir', id: idTurnirja } as const
  const odjemalec = useQueryClient()
  const { smemUrejati, jeAdmin } = useAvtentikacija()
  const jeTelefon = useTelefon()
  const branjeNaVoljo = useBranjeListkovNaVoljo()
  useNazaj('/turnirji', 'Turnirji')

  const turnir = useQuery({
    queryKey: ['turnir', idTurnirja],
    queryFn: () => turnirjiApi.najdi(idTurnirja),
  })
  /* Med turnirjem se seznam dogodkov osvežuje sam: statusi se med dnevom
     premikajo iz priprave v tek in v zaključek. */
  const dogodki = useQuery({
    queryKey: ['turnir', idTurnirja, 'dogodki'],
    queryFn: () => turnirjiApi.dogodki(idTurnirja),
    refetchInterval: intervalOsvezevanja(turnir.data?.status),
  })

  const [odprtObrazec, nastaviOdprtObrazec] = useState(false)
  const [urejanjeTurnirja, nastaviUrejanjeTurnirja] = useState(false)
  const [potrjujemZakljucek, nastaviPotrjujemZakljucek] = useState(false)
  const [logotipOdprt, nastaviLogotipOdprt] = useState(false)
  const [pokroviteljiOdprti, nastaviPokrovitelje] = useState(false)
  const [organizatorjiOdprti, nastaviOrganizatorje] = useState(false)
  const [prenosZreba, nastaviPrenosZreba] = useState(false)
  const [pogled, nastaviPogled] = useState<PogledTurnirja>('DOGODKI')
  const [predalOdprt, nastaviPredal] = useState(false)

  /* Zanimivosti se naložijo šele, ko gledalec odpre zavihek — poizvedba je
     nekaj skupinskih sestevkov čez vse tekme turnirja in vstopne strani ne
     sme obremeniti. Med turnirjem se osvežuje kot ostalo: to je razlog, da
     je zavihek viden že takrat. */
  const zanimivosti = useQuery({
    queryKey: ['turnir', idTurnirja, 'statistika'],
    queryFn: () => turnirjiApi.statistika(idTurnirja),
    enabled: pogled === 'ZANIMIVOSTI',
    refetchInterval: intervalOsvezevanja(turnir.data?.status),
  })

  const zakljucevanje = useMutation({
    mutationFn: () => turnirjiApi.zakljuci(idTurnirja),
    /* Tudi po zavrnitvi: sporočilo poimenuje kategorije, ki jih je med tem dodal kdo
       drug, in te morajo biti na seznamu, da jih je mogoče odpreti. */
    onSettled: () => {
      odjemalec.invalidateQueries({ queryKey: ['turnir', idTurnirja] })
      odjemalec.invalidateQueries({ queryKey: ['turnirji'] })
    },
  })

  /* Gumb za izločilni žreb: mreža pri skupinah nastane šele po njih, zato jo
     vprašamo za dogodke, ki bi jo lahko imeli. Odgovor je pod ključem strani
     dogodka (isti zapis), pri čistem izločilnem sistemu mreža obstaja od žreba.
     Naloži se samo za urejevalca - gost gumba ne vidi. */
  const smemUrejatiTurnir =
    !!turnir.data && smemUrejati(turnir.data.idLastnik, turnir.data.idKlubLastnik, dostopTurnirja)
    && turnir.data.vir == null && turnir.data.status !== 'ZAKLJUCEN'
  /* Koliko izidov še čaka na prepis v Stupo; samo na turnirju, vodenem ob Stupi (V85). */
  const prepisStupa = useQuery({
    queryKey: ['prepis-stupa', idTurnirja, 'povzetek'],
    queryFn: () => stupaApi.povzetekPrepisa(idTurnirja),
    // tudi po zaključku turnirja: prepis se zaključi pozneje
    enabled: !!turnir.data && turnir.data.vir == null
      && smemUrejati(turnir.data.idLastnik, turnir.data.idKlubLastnik, dostopTurnirja),
    refetchInterval: (p) => (p.state.data?.povezan ? 30_000 : false),
  })
  const kandidatiMreze = smemUrejatiTurnir
    ? (dogodki.data ?? []).filter(
        (d) => jeKandidatZaTiskMreze(d) && d.sistemTekmovanja !== 'IZLOCILNI',
      )
    : []
  const mrezeKandidatov = useQueries({
    queries: kandidatiMreze.map((dogodek) => ({
      queryKey: ['dogodek', dogodek.id],
      queryFn: () => dogodkiApi.mreza(dogodek.id),
    })),
  })

  useNaslovStrani(turnir.data?.ime)

  /* Neuspela OSVEŽITEV ne zamenja strani: podatki, ki so že na zaslonu,
     ostanejo, napako pove OpozoriloOsvezitve (pravilo: prikazStrani). */
  const prikaz = prikazStrani(turnir)
  if (prikaz === 'nalaganje') return <p className="obvestilo">Nalaganje …</p>
  if (prikaz === 'brez-povezave') return <p className="obvestilo">Ni povezave — počakaj na signal.</p>
  if (prikaz === 'napaka') return <NapakaPoizvedbe poizvedba={turnir} kaj="turnirja" />
  if (!turnir.data) return <p className="obvestilo">Tega turnirja ni (več).</p>
  const podatki = turnir.data!
  /* Organizator sme upravljati svoj (ali klubski) turnir, admin vse - razen
     uvoženega: vir resnice je zveza, strežnik mutacijo zavrne. */
  const smem = smemUrejati(podatki.idLastnik, podatki.idKlubLastnik, dostopTurnirja) && podatki.vir == null

  /* Gumb za zakljucek ponudimo sele, ko so vsi dogodki zakljuceni; dotlej predal
     pove, kateri ga držijo in kaj z njimi. */
  const zapora = zaporaZakljucka(dogodki.data)
  const vsiDogodkiZakljuceni = zapora.length === 0

  const seUreja = smem && podatki.status !== 'ZAKLJUCEN'
  /* Žreb skupin za vrata dvorane: ponujen, ko ima vsaj ena kategorija
     izžrebane skupine in teče. */
  const zaTiskSkupin = seUreja && (dogodki.data ?? []).some(imaZrebanoSkupine)
  /* Branje listkov s fotografije: ko vsaj ena kategorija teče (docs/pravila/branje-listkov.md). */
  const zaBranjeListkov =
    seUreja && branjeNaVoljo && (dogodki.data ?? []).some((d) => d.dejanskiStatus === 'V_TEKU')
  /* Uradni žreb tekmovanj NTZS nastane v Stupi (V85); prenos je samo adminov. */
  const zaPrenosZreba = seUreja && jeAdmin
  /* Žreb izločilnega dela: čisti izločilni dogodek v teku mrežo že ima, pri
     skupinah jo pokaže šele naložena mreža. */
  const zaTiskMreze =
    seUreja
    && ((dogodki.data ?? []).some(
      (d) => jeKandidatZaTiskMreze(d) && d.sistemTekmovanja === 'IZLOCILNI',
    )
      || mrezeKandidatov.some((m) => m.data !== undefined && imaMrezoZaTisk(m.data)))
  const kraj = [podatki.kraj?.ime, podatki.dvorana].filter(Boolean).join(', ')

  /* Zavihek se ponudi že med turnirjem — gledalec pride pogledat, kaj se je
     zgodilo danes, ne šele čez teden dni. */
  const imaZanimivosti = podatki.odigranihTekem >= PRAG_ZANIMIVOSTI

  const zavihki = imaZanimivosti && (
    <div className="izbirnik turnir__zavihki">
      <button
        type="button"
        className={'izbirnik__gumb' + (pogled === 'DOGODKI' ? ' izbirnik__gumb--aktiven' : '')}
        aria-pressed={pogled === 'DOGODKI'}
        onClick={() => nastaviPogled('DOGODKI')}
      >
        Kategorije
      </button>
      <button
        type="button"
        className={'izbirnik__gumb' + (pogled === 'ZANIMIVOSTI' ? ' izbirnik__gumb--aktiven' : '')}
        aria-pressed={pogled === 'ZANIMIVOSTI'}
        onClick={() => nastaviPogled('ZANIMIVOSTI')}
      >
        Zanimivosti
      </button>
    </div>
  )

  const zanimivostiVsebina = (
    <>
      {/* Kaj vidijo ostali - samo lastniku in adminu; gost ga ne dobi. */}
      {smemUrejati(podatki.idLastnik, podatki.idKlubLastnik, dostopTurnirja) && (
        <NastavitveZanimivosti vrsta="turnir" id={idTurnirja} />
      )}
      <NapakaPoizvedbe poizvedba={zanimivosti} kaj="zanimivosti" />
      {zanimivosti.isPending && <p className="obvestilo">Nalaganje …</p>}
      {zanimivosti.data && (
        <ZanimivostiTekmovanja podatki={zanimivosti.data} jeLiga={false} />
      )}
    </>
  )

  /* Pod dogodki in samo ob njih: zanimivosti so svoj pogled turnirja. */
  const zdajNaMizah = pogled === 'DOGODKI' && (
    <ZdajNaMizah idTurnirja={idTurnirja} vTeku={podatki.dejanskiStatus === 'V_TEKU'} />
  )

  /* Logotip je prikaz, ne pravilo: lastnik ga sme tudi po zaključku in pri
     uvoženem turnirju (kot skrite razdelke Zanimivosti). */
  const smemLogotip = smemUrejati(podatki.idLastnik, podatki.idKlubLastnik, dostopTurnirja)

  /* Predal se zapre PREJ, kot se odpre okno: ModalnoOkno si ob prvem izrisu
     zapomni, kam vrniti fokus. V istem izrisu bi si zapomnilo gumb v predalu, ki
     ga ni več, in fokus bi po zaprtju okna padel na začetek strani. */
  function izPredala(odpri: () => void) {
    flushSync(() => nastaviPredal(false))
    odpri()
  }

  const dejanja = dejanjaGlaveTurnirja({
    seUreja,
    dogodki: dogodki.data,
    vsiDogodkiZakljuceni,
  })

  function gumbDejanja(dejanje: DejanjeTurnirja, glavno: boolean) {
    const razred = 'gumb' + (glavno ? ' gumb--glavni' : '')
    switch (dejanje) {
      case 'NOV_DOGODEK':
        return (
          <button
            key={dejanje}
            type="button"
            className={razred}
            onClick={() => nastaviOdprtObrazec(true)}
          >
            + Nov dogodek
          </button>
        )
      case 'MIZE':
        return (
          <Link key={dejanje} to={`/turnirji/${idTurnirja}/mize`} className={razred}>
            Odpri mize
          </Link>
        )
      case 'ZAKLJUCI':
        return (
          <button
            key={dejanje}
            type="button"
            className={razred}
            disabled={zakljucevanje.isPending}
            onClick={() => nastaviPotrjujemZakljucek(true)}
          >
            Zaključi turnir
          </button>
        )
    }
  }

  /* Prepis v Stupo je v vrstici samo, dokler kaj čaka (tudi po zaključku
     turnirja); sicer je dosegljiv v predalu. */
  const cakaPrepis = prepisStupa.data?.povezan ? prepisStupa.data.preostalih : 0
  const imaNapredek = podatki.vsehTekem > 0
  /* »Uredi turnir« je na telefonu v lepljivi glavi, zato vrstice ne odpira. */
  const urediVVrstici = smemLogotip && !jeTelefon
  const imaDejanja = dejanja.glavno !== null || cakaPrepis > 0 || urediVVrstici

  /* Ista vrstica na obeh širinah; na telefonu jo v stolpec z napredkom na vrhu
     obrne CSS. */
  const vrstaGlave = (imaDejanja || imaNapredek) && (
    <div className="turnir-glava__vrsta">
      {imaDejanja && (
        <div className="turnir-glava__dejanja">
          {dejanja.glavno && gumbDejanja(dejanja.glavno, true)}
          {dejanja.druga.map((dejanje) => gumbDejanja(dejanje, false))}
          {cakaPrepis > 0 && (
            <Link to={`/turnirji/${idTurnirja}/prepis-stupa`} className="gumb">
              Prepis v Stupo ({cakaPrepis})
            </Link>
          )}
          {urediVVrstici && (
            <button
              type="button"
              className="povezava-gumb turnir-glava__uredi"
              aria-haspopup="dialog"
              onClick={() => nastaviPredal(true)}
            >
              Uredi turnir
            </button>
          )}
        </div>
      )}
      {imaNapredek && (
        <div className="turnir-glava__napredek">
          <div className="liga__napredek">
            <span className="kolofon__oznaka">Odigrane tekme</span>
            <span className="kolofon__vrednost">
              {podatki.odigranihTekem} / {podatki.vsehTekem}
            </span>
          </div>
          <span className="palica">
            <span
              className={
                'palica__polnilo' +
                (podatki.status === 'ZAKLJUCEN' ? ' palica__polnilo--koncan' : '')
              }
              style={{ width: `${Math.round((podatki.odigranihTekem / podatki.vsehTekem) * 100)}%` }}
            />
          </span>
        </div>
      )}
    </div>
  )

  /* Predal in okna so na obeh sirinah isti. */
  const okna = (
    <>
      {smemLogotip && predalOdprt && (
        <PredalTurnirja
          onZapri={() => nastaviPredal(false)}
          /* Po zrebu je turnir zaklenjen, zato gleda dejanski status, ne
             prikaznega (zreb pred datumom je »Priprava«). */
          osnovniPodatki={
            seUreja
              ? {
                  zaklenjeni: podatki.dejanskiStatus !== 'PRIPRAVA',
                  raven: OZNAKE_RAVEN[podatki.raven],
                  odpri: () => izPredala(() => nastaviUrejanjeTurnirja(true)),
                }
              : undefined
          }
          naLogotip={() => izPredala(() => nastaviLogotipOdprt(true))}
          naPokrovitelje={() => izPredala(() => nastaviPokrovitelje(true))}
          naOrganizatorje={
            jeAdmin ? () => izPredala(() => nastaviOrganizatorje(true)) : undefined
          }
          potZrebaSkupin={zaTiskSkupin ? `/turnirji/${idTurnirja}/zreb-skupin` : undefined}
          potIzlocilnegaZreba={zaTiskMreze ? `/turnirji/${idTurnirja}/zreb-mreze` : undefined}
          potBranjaListkov={
            zaBranjeListkov ? `/turnirji/${idTurnirja}/branje-listkov` : undefined
          }
          prepisStupa={
            prepisStupa.data?.povezan
              ? {
                  pot: `/turnirji/${idTurnirja}/prepis-stupa`,
                  preostalih: prepisStupa.data.preostalih,
                }
              : undefined
          }
          naPrenosZreba={
            zaPrenosZreba ? () => izPredala(() => nastaviPrenosZreba(true)) : undefined
          }
          zakljucek={
            seUreja
              ? {
                  zapora,
                  onemogocen: zakljucevanje.isPending,
                  odpri: () => izPredala(() => nastaviPotrjujemZakljucek(true)),
                }
              : undefined
          }
        />
      )}

      {logotipOdprt && (
        <LogotipOkno
          vrsta="turnir"
          id={idTurnirja}
          ime={podatki.ime}
          logotip={podatki.logotip}
          onZapri={() => nastaviLogotipOdprt(false)}
        />
      )}

      {pokroviteljiOdprti && (
        <PokroviteljiOkno
          vrsta="turnir"
          id={idTurnirja}
          ime={podatki.ime}
          onZapri={() => nastaviPokrovitelje(false)}
        />
      )}

      {zaPrenosZreba && prenosZreba && (
        <PrenosZrebaOkno
          idTurnirja={idTurnirja}
          ime={podatki.ime}
          onZapri={() => nastaviPrenosZreba(false)}
        />
      )}

      {jeAdmin && organizatorjiOdprti && (
        <OrganizatorjiOkno
          vrsta="turnir"
          id={idTurnirja}
          ime={podatki.ime}
          onZapri={() => nastaviOrganizatorje(false)}
        />
      )}

      {potrjujemZakljucek && (
        <PotrditvenoOkno
          naslov="Zaključek turnirja"
          sporocilo="Zaključenega turnirja ni mogoče znova odpreti. Zaključim turnir?"
          besedaPotrditve="Zaključi turnir"
          onPotrdi={() => zakljucevanje.mutate()}
          onZapri={() => nastaviPotrjujemZakljucek(false)}
        />
      )}

      {urejanjeTurnirja && (
        <TurnirObrazecOkno
          turnir={podatki}
          onZapri={() => nastaviUrejanjeTurnirja(false)}
          onShranjeno={() => {
            odjemalec.invalidateQueries({ queryKey: ['turnir', idTurnirja] })
            odjemalec.invalidateQueries({ queryKey: ['turnirji'] })
          }}
        />
      )}

      {odprtObrazec && (
        <DogodekObrazecOkno
          idTurnirja={idTurnirja}
          onZapri={() => nastaviOdprtObrazec(false)}
          onShranjeno={() =>
            odjemalec.invalidateQueries({ queryKey: ['turnir', idTurnirja, 'dogodki'] })
          }
        />
      )}
    </>
  )

  if (jeTelefon) {
    return (
      <section className="stran-mobi--tesna">
        <GlavaDejanja>
          {smemLogotip && (
            <button
              type="button"
              className="glava-telefon__gumb glava-telefon__gumb--preklop"
              aria-haspopup="dialog"
              onClick={() => nastaviPredal(true)}
            >
              Uredi turnir
            </button>
          )}
        </GlavaDejanja>

        {/* Zavihka gresta v lepljivo glavo: krmilo strani mora biti nad
            vsebino, ki jo krmili — pod naslovom in vrstico dejanj bi ga
            gledalec našel šele po drsenju. */}
        {imaZanimivosti && (
          <GlavaZavihki>
            <div className="podnavigacija podnavigacija--telefon podnavigacija--enakomerna">
              <button
                type="button"
                className={
                  'izbirnik__gumb' + (pogled === 'DOGODKI' ? ' izbirnik__gumb--aktiven' : '')
                }
                aria-pressed={pogled === 'DOGODKI'}
                onClick={() => nastaviPogled('DOGODKI')}
              >
                Kategorije
              </button>
              <button
                type="button"
                className={
                  'izbirnik__gumb' + (pogled === 'ZANIMIVOSTI' ? ' izbirnik__gumb--aktiven' : '')
                }
                aria-pressed={pogled === 'ZANIMIVOSTI'}
                onClick={() => nastaviPogled('ZANIMIVOSTI')}
              >
                Zanimivosti
              </button>
            </div>
          </GlavaZavihki>
        )}

        <div className="turnir-glava">
          <div>
            <div className="naslov-mobi__vrsta">
              <ZnackaVNaslovu status={podatki.status} caka={podatki.cakaNaRezultate} />
            </div>
            <div className="naslov-z-logotipom naslov-z-logotipom--telefon">
              <LogotipTekmovanja logotip={podatki.logotip} mesto="telefon" />
              <div>
                <h1 className="naslov-mobi naslov-mobi--podstran">{podatki.ime}</h1>
                <p className="naslov-mobi__meta">
                  {[oblikujObdobjeKratko(podatki.datumZacetka, podatki.datumKonca, true), kraj]
                    .filter(Boolean)
                    .join(' · ') || 'kraj in datum še nista določena'}
                </p>
              </div>
            </div>
            {podatki.opombe && !podatki.vir && <p className="opomba-bloka">{podatki.opombe}</p>}
          </div>
          {vrstaGlave}
        </div>

        <SporociloNapake napaka={zakljucevanje.error} />

        {pogled === 'ZANIMIVOSTI' && zanimivostiVsebina}

        {pogled === 'DOGODKI' && (
          <div>
            <div className="naslovna-mobi">
              <h2>
                Kategorije
                <Namig clanek="kategorija-nova" />
              </h2>
              {dogodki.data && dogodki.data.length > 0 && (
                <span className="naslovna-mobi__stevec">{dogodki.data.length}</span>
              )}
            </div>

            <NapakaPoizvedbe poizvedba={dogodki} kaj="dogodkov" />
            {dogodki.data && dogodki.data.length === 0 && (
              <p className="obvestilo">Turnir še nima dogodkov.</p>
            )}

            {dogodki.data && dogodki.data.length > 0 && (
              <div className="seznam-mobi seznam-mobi--odmik">
                {dogodki.data.map((dogodek) => (
                  <VrsticaKategorije key={dogodek.id} dogodek={dogodek} />
                ))}
              </div>
            )}
          </div>
        )}
        {zdajNaMizah}

        <PokroviteljiTrak vrsta="turnir" id={idTurnirja} />

        {okna}
      </section>
    )
  }

  return (
    <section>
      <OpozoriloOsvezitve poizvedba={turnir} />
      <Link to="/turnirji" className="povezava-nazaj">← Vsi turnirji</Link>

      <div className="turnir-glava">
        <div className="naslov-z-logotipom">
          <LogotipTekmovanja logotip={podatki.logotip} mesto="glava" />
          <div>
            <h1 className="naslov-strani naslov-strani--podstran">
              <span className="naslov-strani__glavni">{podatki.ime}</span>
            </h1>
            <div className="turnir-glava__meta">
              <ZnackaStatusa status={podatki.status} caka={podatki.cakaNaRezultate} />
              <p className="uvod">
                {[kraj, oblikujObdobje(podatki.datumZacetka, podatki.datumKonca)]
                  .filter(Boolean)
                  .join(' · ') || 'kraj in datum še nista določena'}
              </p>
            </div>
            {podatki.opombe && !podatki.vir && <p className="opomba-bloka">{podatki.opombe}</p>}
          </div>
        </div>
        {vrstaGlave}
      </div>

      {zavihki}

      <SporociloNapake napaka={zakljucevanje.error} />

      {pogled === 'ZANIMIVOSTI' && zanimivostiVsebina}

      <div hidden={pogled !== 'DOGODKI'}>
        <div className="naslovna-vrstica">
          <h2>
            Dogodki
            <Namig clanek="kategorija-nova" />
          </h2>
          {dogodki.data && dogodki.data.length > 0 && (
            <span className="sekcija__meta">
              {dogodki.data.length} {sklonTekmovanj(dogodki.data.length)}
            </span>
          )}
        </div>

        <NapakaPoizvedbe poizvedba={dogodki} kaj="dogodkov" />
        {dogodki.data && dogodki.data.length === 0 && (
          <p className="obvestilo">Turnir še nima dogodkov.</p>
        )}

        {dogodki.data && dogodki.data.length > 0 && (
          <>
            <div className="seznam-glava seznam-glava--dogodki">
              <span>Dogodek</span>
              <span>Sistem</span>
              <span>Prijave</span>
              <span>Napredek</span>
              <span className="seznam-glava__sredinjeno">Status</span>
            </div>
            <div className="kartice">
              {dogodki.data.map((dogodek) => (
                <Link
                  to={`/dogodki/${dogodek.id}`}
                  className={`kartica kartica--dogodek kartica--${dogodek.status}`}
                  key={dogodek.id}
                >
                  <span className="kartica__glava">
                    <span className="kartica__ime">{dogodek.ime}</span>
                    <span className="kartica__podrobnost">
                      {/* Posamično je pravilo, dvojice izjema - zato izpišemo
                          samo disciplino, ki jo je treba opaziti. */}
                      {dogodek.disciplina === 'DVOJICE' && 'Dvojice · '}
                      {dogodek.disciplina === 'EKIPNO' && 'Ekipno · '}
                      {OZNAKE_SPOL_KATEGORIJA[dogodek.spolKategorija]}
                      {dogodek.starostnaKategorija && ` · ${dogodek.starostnaKategorija}`}
                      {` · na ${dogodek.privzetoSteviloNizov} ${sklonNizov(dogodek.privzetoSteviloNizov)}`}
                    </span>
                  </span>
                  <span className="znacka znacka--sistem">
                    {OZNAKE_SISTEM_KRATKO[dogodek.sistemTekmovanja]}
                  </span>
                  <span className="vrstica__mono">{opisPrijav(dogodek)}</span>
                  <Napredek
                    odigranih={dogodek.odigranihTekem}
                    vseh={dogodek.vsehTekem}
                    koncan={dogodek.status === 'ZAKLJUCEN'}
                  />
                  <ZnackaStatusa status={dogodek.status} />
                </Link>
              ))}
            </div>
          </>
        )}
      </div>

      {zdajNaMizah}

      <PokroviteljiTrak vrsta="turnir" id={idTurnirja} />

      {okna}
    </section>
  )
}

/* Vrstica kategorije na telefonu (~72 px): ime in ena mono vrstica
   "sistem · prijave · odigranost". */
function VrsticaKategorije({ dogodek }: { dogodek: DogodekDto }) {
  const meta = [
    dogodek.disciplina === 'DVOJICE'
      ? 'Dvojice'
      : dogodek.disciplina === 'EKIPNO'
        ? `Ekipno · ${OZNAKE_SISTEM_MOBI[dogodek.sistemTekmovanja]}`
        : OZNAKE_SISTEM_MOBI[dogodek.sistemTekmovanja],
    opisPrijavKratko(dogodek),
    dogodek.vsehTekem > 0
      ? `${dogodek.odigranihTekem}/${dogodek.vsehTekem}`
      : 'žreb še ni izveden',
  ].join(' · ')

  return (
    <Link
      to={`/dogodki/${dogodek.id}`}
      className={`vrstica-mobi vrstica-mobi--brez-datuma vrstica-mobi--${dogodek.status}`}
    >
      <span className="vrstica-mobi__telo">
        <span className="vrstica-mobi__ime">{dogodek.ime}</span>
        <span className="vrstica-mobi__meta">{meta}</span>
        {dogodek.status === 'V_TEKU' && (
          <PalicaMobi odigranih={dogodek.odigranihTekem} vseh={dogodek.vsehTekem} />
        )}
      </span>
      <StatusMobi status={dogodek.status} />
    </Link>
  )
}

/* Stolpec "Prijave". Format TOP pove razrez (skupine so rangi po jakosti in
   povedo, koliko najboljših sploh igra), vsi drugi sistemi pa število ljudi. */
function opisPrijav(dogodek: DogodekDto): string {
  if (dogodek.steviloSkupin && dogodek.velikostSkupine) {
    return `${dogodek.steviloSkupin} ${sklonSkupin(dogodek.steviloSkupin)} po ${dogodek.velikostSkupine}`
  }
  /* Pri dvojicah je ena prijava PAR (ali igralec, ki soigralca še nima), zato
     bi »12 prijavljenih« pomenilo dvanajst ljudi, teh pa je do štiriindvajset.
     Nevtralna »prijava« je edina beseda, ki drži v obeh stanjih. */
  if (dogodek.disciplina === 'DVOJICE') {
    return `${dogodek.steviloPrijav} ${sklonPrijav(dogodek.steviloPrijav)}`
  }
  if (dogodek.disciplina === 'EKIPNO') {
    return `${dogodek.steviloPrijav} ${sklonEkip(dogodek.steviloPrijav)}`
  }
  return `${dogodek.steviloPrijav} ${sklonPrijavljenih(dogodek.steviloPrijav)}`
}

/* Isto v mono vrstici telefona: "12 prijav" namesto "12 prijavljenih". */
function opisPrijavKratko(dogodek: DogodekDto): string {
  if (dogodek.steviloSkupin && dogodek.velikostSkupine) {
    return `${dogodek.steviloSkupin} ${sklonSkupin(dogodek.steviloSkupin)} po ${dogodek.velikostSkupine}`
  }
  return `${dogodek.steviloPrijav} ${sklonPrijav(dogodek.steviloPrijav)}`
}
