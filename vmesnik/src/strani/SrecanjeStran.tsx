/* Podroben pogled srecanja: postava (za administratorja, dokler ni rezultatov)
   in zapisnik - seznam posamicnih tekem z vnosom rezultatov.

   Srecanje je ligasko (redni del ali tekma koncnice) ali pa ekipna tekma
   turnirja - kje je, pove kontekst (tekmovanje, dogodek, "polfinale",
   "koncnica · finale · 1. tekma"). Uvozeno srecanje je samo za branje. */
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { ligeApi, srecanjaApi, turnirjiApi } from '../api/zahteve'
import type {
  IzidTekme,
  NizVnos,
  SrecanjeDto,
  SrecanjePodrobnoDto,
  SrecanjeVZivoDto,
  StranEkipe,
  TekmaSrecanjaDto,
  TekmaSrecanjaVZivoDto,
} from '../api/tipi'
import { OZNAKE_FORMAT, izidNizov, nizovZaZmago } from '../api/tipi'
import { useAvtentikacija } from '../avtentikacija/AvtentikacijaKontekst'
import { EkipaLigeOkno } from '../komponente/EkipaLigeOkno'
import { ModalnoOkno } from '../komponente/ModalnoOkno'
import { NapakaPoizvedbe } from '../komponente/NapakaPoizvedbe'
import { OpozoriloOsvezitve } from '../komponente/OpozoriloOsvezitve'
import { NiziTekmeOkno } from '../komponente/NiziTekmeOkno'
import { PostavaSrecanja } from '../komponente/PostavaSrecanja'
import { PotrditvenoOkno } from '../komponente/PotrditvenoOkno'
import { obTipki } from '../komponente/TekmaKartica'
import { SporociloNapake } from '../komponente/SporociloNapake'
import { Namig } from '../pomoc/Namig'
import { SpremembaRatinga } from '../komponente/SpremembaRatinga'
import { StevilskoPolje } from '../komponente/StevilskoPolje'
import {
  TockeNizov,
  dopolniDrugi,
  fokusiraj,
  preveriNize,
  useSkliciNizov,
  vrsticeZaIzid,
  type VrsticaNiza,
} from '../komponente/TockeNizov'
import { intervalOsvezevanja, jeVZivo, prikazStrani, uraOsvezitve } from '../pomozno/osvezevanje'
import { useNaslovStrani } from '../pomozno/naslovStrani'
import {
  jeVpisana, mizeSrecanja, nizniZapis, stanjeZTablice, useLigaVZivo, zTablice,
} from '../pomozno/srecanjeVZivo'
import { useTelefon } from '../pomozno/telefon'

export function SrecanjeStran() {
  const { id } = useParams()
  const idSrecanje = Number(id)
  const { jeAdmin, jeOrganizator, smemUrejati } = useAvtentikacija()
  /* Okno ekipe se odpre s klikom na ime ekipe v semaforu. Vezano je na srečanje,
     na katerem je bilo odprto: klik na srečanje v oknu zamenja stran, okno pa
     tedaj ne velja več in se zapre samo od sebe. */
  const [oknoEkipe, nastaviOknoEkipe] = useState<{ srecanje: number; ekipa: number } | null>(null)
  const odprtaEkipa = oknoEkipe?.srecanje === idSrecanje ? oknoEkipe.ekipa : null
  /* Med srečanjem se zapisnik osvežuje sam (gl. DogodekStran). */
  const podrobno = useQuery({
    queryKey: ['srecanje', idSrecanje],
    queryFn: () => srecanjaApi.podrobno(idSrecanje),
    refetchInterval: (poizvedba) => intervalOsvezevanja(poizvedba.state.data?.srecanje.status),
  })

  /* Za urejanje potrebujemo lastnistvo lige oz. turnirja srecanja; poizvedbo
     sprozimo le za morebitne urejevalce in ne pri uvozenem srecanju. */
  const idLiga = podrobno.data?.srecanje.idLiga
  const idTurnir = podrobno.data?.srecanje.idTurnir
  const uvozeno = podrobno.data?.kontekst.vir != null
  const liga = useQuery({
    queryKey: ['liga', idLiga],
    queryFn: () => ligeApi.najdi(idLiga!),
    enabled: idLiga != null && !uvozeno && (jeAdmin || jeOrganizator),
  })
  const turnir = useQuery({
    queryKey: ['turnir', idTurnir],
    queryFn: () => turnirjiApi.najdi(idTurnir!),
    enabled: idTurnir != null && !uvozeno && jeOrganizator && !jeAdmin,
  })

  /* Kar je vpisano na tablicah (V91), dokler srečanje teče: zapisnik ekip postane uraden
     šele s potrditvijo. */
  const zivoLige = useLigaVZivo(
    idLiga,
    podrobno.data?.srecanje.status === 'POTEKA' && podrobno.data.srecanje.idDogodek == null,
  )

  /* Okno ekipe potrebuje ligo in vsa njena srečanja, kakor stran lige. Naložita se
     šele, ko se okno odpre; ključa sta enaka, zato sta pri prihodu s strani lige
     že v predpomnilniku. */
  const ligaOkna = useQuery({
    queryKey: ['liga', idLiga],
    queryFn: () => ligeApi.najdi(idLiga!),
    enabled: idLiga != null && odprtaEkipa != null,
  })
  const srecanjaOkna = useQuery({
    queryKey: ['srecanja', idLiga],
    queryFn: () => ligeApi.srecanja(idLiga!),
    enabled: idLiga != null && odprtaEkipa != null,
    refetchInterval: intervalOsvezevanja(ligaOkna.data?.status),
  })

  /* Končano srečanje nosi izid že v naslovu - tako se tudi deli po večeru. */
  const zaNaslov = podrobno.data?.srecanje
  useNaslovStrani(
    zaNaslov == null
      ? null
      : zaNaslov.status === 'KONCANO'
        ? `${zaNaslov.domaci} ${zaNaslov.dobljeneDomaci} : ${zaNaslov.dobljeneGost} ${zaNaslov.gost}`
        : `${zaNaslov.domaci} – ${zaNaslov.gost}`,
  )

  /* Neuspela OSVEŽITEV ne zamenja strani: podatki, ki so že na zaslonu,
     ostanejo, napako pove OpozoriloOsvezitve (pravilo: prikazStrani). */
  const prikaz = prikazStrani(podrobno)
  if (prikaz === 'nalaganje') return <p className="obvestilo">Nalaganje …</p>
  if (prikaz === 'brez-povezave') return <p className="obvestilo">Ni povezave — počakaj na signal.</p>
  if (prikaz === 'napaka') return <NapakaPoizvedbe poizvedba={podrobno} kaj="srečanja" />
  if (!podrobno.data) return <p className="obvestilo">Tega srečanja ni (več).</p>

  const p = podrobno.data
  const s = p.srecanje
  const k = p.kontekst
  /* Organizator sme upravljati srecanja svoje (ali klubske) lige oz. turnirja,
     admin vse - razen uvozenih: vir resnice je zveza. */
  const lastnik = liga.data ?? turnir.data
  const smem = k.vir == null
    && (jeAdmin || (!!lastnik && smemUrejati(lastnik.idLastnik, lastnik.idKlubLastnik,
      liga.data ? { vrsta: 'liga', id: liga.data.id } : { vrsta: 'turnir', id: lastnik.id })))
  const opis = k.opis ?? `${s.kolo}. kolo`
  const imaRezultate = p.tekme.some((t) => t.status === 'KONCANA')
  const zivo = zivoLige.find((z) => z.idSrecanja === s.id) ?? null
  /* Dokler ekipi pišeta zapisnik na tablici, ga organizator tu ne ureja (strežnik bi vpis
     zavrnil): najprej ga prevzame na strani ligaškega večera. */
  const naTablici = zivo !== null && !zivo.uradno
  const ureja = smem && !naTablici
  const lahkoUrejaPostavo = ureja && s.status !== 'KONCANO' && !imaRezultate
  /* Razveljaviti se da zapisnik ligaškega srečanja oz. ekipne tekme turnirja,
     ki ga ima. Končana tekma končnice ne (po njej je serija tekla); srečanje
     rednega dela po sestavi končnice oz. kvalifikacij in ekipno tekmo, po kateri
     je turnir že tekel naprej, zavrne strežnik s pojasnilom. */
  const lahkoRazveljavi = ureja
    && s.status !== 'RAZPORED'
    && !s.prenesen
    && !(s.idSerija != null && s.status === 'KONCANO')
  /* Zapisnik za tisk je smiseln, dokler srečanje ni končano: pred postavo se
     natisne prazen obrazec (imeni ekip sta vpisani, postavo in igralce tekem
     vpiše ekipa sama), po njej pa dokler kaka tekma še čaka. */
  const imaZaTiskanje = s.status !== 'KONCANO'
    && (p.tekme.length === 0 || p.tekme.some((t) => t.status === 'CAKA'))

  /* Koncano srecanje brez posamicnih tekem ima izid: poraz brez borbe (5 : 0)
     in prenesen izid finalne skupine ekipnega DP (tekme so v predtekmovanju). */
  const odigrano = p.tekme.length > 0 || s.status === 'KONCANO'
  const dobljeneDomaci = zivo?.dobljene1 ?? s.dobljeneDomaci
  const dobljeneGost = zivo?.dobljene2 ?? s.dobljeneGost
  const domVodi = odigrano && dobljeneDomaci > dobljeneGost
  const gostVodi = odigrano && dobljeneGost > dobljeneDomaci
  const { datum, ura } = razbijCas(s.predvidenZacetek)
  /* Ime ekipe odpre okno ekipe le pri ligaškem srečanju; ekipna tekma turnirja
     nima lige in lestvice, zato ostane samo besedilo. */
  const ligaskoSrecanje = s.idLiga != null && s.idDogodek == null
  const lahkoBrezBoja = ureja && ligaskoSrecanje && zivo === null && s.status !== 'KONCANO' && !imaRezultate
  const odpriEkipo = (idEkipa: number) => nastaviOknoEkipe({ srecanje: idSrecanje, ekipa: idEkipa })

  return (
    <section className="srecanje">
      <OpozoriloOsvezitve poizvedba={podrobno} />
      <div>
        {s.idDogodek != null ? (
          <Link to={`/dogodki/${s.idDogodek}`} className="povezava-nazaj">← {k.dogodek ?? 'Dogodek'}</Link>
        ) : (
          <Link to={`/lige/${s.idLiga}`} className="povezava-nazaj">← {k.tekmovanje || 'Liga'}</Link>
        )}
        <p className="uvod uvod--tesno">
          {[k.tekmovanje, k.sezona, k.dogodek].filter(Boolean).join(' · ')}
        </p>

        {/* Maketa nad semaforjem nima naslova, dokument pa mora imeti ime -
            sicer bralnik zaslona strani ne zna poimenovati. */}
        <h1 className="samo-za-bralnik">
          {s.domaci} proti {s.gost}, {opis}
        </h1>

        {/* Semafor med dvema debelima crtama: doma levo, gostje desno. */}
        <div className="srecanje__glava">
          <div className="srecanje__ekipa srecanje__ekipa--desno">
            <span className="srecanje__stran-oznaka">Domači</span>
            <ImeEkipe
              ime={s.domaci}
              onKlik={ligaskoSrecanje ? () => odpriEkipo(s.idEkipaDomaci) : null}
            />
          </div>
          <div>
            <div className="srecanje__izid">
              {odigrano ? (
                <>
                  <span className={domVodi ? 'srecanje__izid-vodi' : undefined}>
                    {dobljeneDomaci}
                  </span>
                  <span className="srecanje__izid-locilo"> : </span>
                  <span className={gostVodi ? 'srecanje__izid-vodi' : undefined}>
                    {dobljeneGost}
                  </span>
                </>
              ) : (
                'vs'
              )}
            </div>
            <p className="srecanje__meta">
              {opis} · {statusOznaka(s.status)}
              {datum && (
                <>
                  <br />
                  {datum}
                  {ura && ` · ${ura}`}
                </>
              )}
              {jeVZivo(s.status) && (
                <>
                  <br />
                  Osveženo ob {uraOsvezitve(podrobno.dataUpdatedAt)}
                </>
              )}
            </p>
          </div>
          <div className="srecanje__ekipa">
            <span className="srecanje__stran-oznaka">Gostje</span>
            <ImeEkipe
              ime={s.gost}
              onKlik={ligaskoSrecanje ? () => odpriEkipo(s.idEkipaGost) : null}
            />
          </div>
        </div>

        {zivo && naTablici && (
          <p className="obvestilo" role="status">
            Ekipi zapisnik pišeta na tablici{zivo.miza1 === null ? '' : ` med mizama ${mizeSrecanja(zivo)!.replace('+', 'in')}`}.
            Izid velja, ko ga potrdita obe.
            {smem && (
              <>
                {' '}Za ročni vpis zapisnik prevzemi na strani{' '}
                <Link to={`/veceri/${zivo.idVecer}`}>Ligaški večer</Link>.
              </>
            )}
          </p>
        )}

        {smem && imaZaTiskanje && (
          <div className="srecanje__dejanja">
            <Link to={`/srecanja/${idSrecanje}/listki`} className="gumb">
              Zapisnik za tisk
            </Link>
            <Namig clanek="zapisnik-tisk" />
          </div>
        )}
      </div>

      {p.tekme.length === 0 ? (
        <p className="obvestilo">
          {s.status !== 'KONCANO'
            ? `Postava še ni določena. ${smem ? 'Določi jo spodaj.' : 'Čaka na organizatorja.'}`
            : s.prenesen
              ? 'Izid je prenesen iz predtekmovanja: ekipi sta ta dvoboj odigrali v predtekmovalni skupini, kjer so zapisane tudi posamične tekme. Tu šteje samo v lestvico finalne skupine.'
              : s.brezBoja
                ? 'Srečanje je zapisano brez posamičnih tekem (brez boja).'
                : 'Srečanje je zapisano brez posamičnih tekem.'}
        </p>
      ) : (
        <Zapisnik podrobno={p} jeAdmin={ureja} zivo={zivo} />
      )}

      {lahkoUrejaPostavo && <PostavaSrecanja podrobno={p} />}

      {lahkoBrezBoja && <BrezBoja srecanje={s} />}

      {lahkoRazveljavi && <RazveljavitevZapisnika srecanje={s} />}

      {odprtaEkipa != null && ligaOkna.data && srecanjaOkna.data && (
        <EkipaLigeOkno
          liga={ligaOkna.data}
          idEkipa={odprtaEkipa}
          srecanja={srecanjaOkna.data}
          onZapri={() => nastaviOknoEkipe(null)}
        />
      )}
    </section>
  )
}

/* Ime ekipe v semaforu. Kjer ima klik smisel (ligaško srečanje), je gumb, ki
   odpre okno ekipe - kot ime ekipe na lestvici; sicer je samo besedilo. */
function ImeEkipe({ ime, onKlik }: { ime: string; onKlik: (() => void) | null }) {
  if (!onKlik) return <span className="srecanje__ekipa-ime">{ime}</span>
  return (
    <button
      type="button"
      className="srecanje__ekipa-ime srecanje__ekipa-ime--gumb"
      aria-haspopup="dialog"
      onClick={onKlik}
    >
      {ime}
    </button>
  )
}

/* Ena ekipa ni prišla (V91): izid brez posamičnih tekem. Ponujen je, dokler ni vpisanega
   nobenega rezultata; pozneje je treba zapisnik najprej razveljaviti. */
function BrezBoja({ srecanje: s }: { srecanje: SrecanjeDto }) {
  const odjemalec = useQueryClient()
  const [odprto, nastaviOdprto] = useState(false)
  const [manjka, nastaviManjka] = useState<StranEkipe | null>(null)
  const zapri = () => {
    nastaviOdprto(false)
    nastaviManjka(null)
  }
  const vpisi = useMutation({
    mutationFn: (zmagovalec: StranEkipe) => srecanjaApi.brezBoja(s.id, zmagovalec),
    onSuccess: (podrobno) => {
      odjemalec.setQueryData(['srecanje', s.id], podrobno)
      odjemalec.invalidateQueries()
      zapri()
    },
  })
  const ime = (stran: StranEkipe) => (stran === 'DOMACI' ? s.domaci : s.gost)
  return (
    <div className="srecanje__razveljavitev">
      <p className="namig">Ene ekipe ni bilo na srečanje?</p>
      <button type="button" className="gumb gumb--majhen" onClick={() => nastaviOdprto(true)}>
        Vpiši brez boja
      </button>
      {odprto && (
        <ModalnoOkno naslov="Srečanje brez boja" onZapri={zapri}>
          <p>Katere ekipe ni bilo?</p>
          <div className="izbirnik">
            {(['DOMACI', 'GOST'] as const).map((stran) => (
              <button key={stran} type="button" aria-pressed={manjka === stran}
                className={'izbirnik__gumb' + (manjka === stran ? ' izbirnik__gumb--aktiven' : '')}
                onClick={() => nastaviManjka(stran)}>
                {ime(stran)}
              </button>
            ))}
          </div>
          {manjka && (
            <p>
              Srečanje dobi <b>{ime(manjka === 'DOMACI' ? 'GOST' : 'DOMACI')}</b> brez boja. Posamičnih tekem ni,
              zato se rating ne spremeni.
            </p>
          )}
          <SporociloNapake napaka={vpisi.error} />
          <div className="obrazec__gumbi">
            <button type="button" className="gumb" onClick={zapri}>Prekliči</button>
            <button type="button" className="gumb gumb--glavni" disabled={manjka === null || vpisi.isPending}
              onClick={() => manjka && vpisi.mutate(manjka === 'DOMACI' ? 'GOST' : 'DOMACI')}>
              Vpiši brez boja
            </button>
          </div>
        </ModalnoOkno>
      )}
    </div>
  )
}

/* Razveljavitev zapisnika vrne srečanje v razpored, kot da ga nihče ni vpisal.
   Edina pot, kadar so v postavi napačni igralci: postave po prvem izidu ni
   mogoče spremeniti, popravek pa zamenja le izid. Strežnik preračuna rating,
   zato lahko traja nekaj sekund — gumb med tem pove, da dela. */
function RazveljavitevZapisnika({ srecanje }: { srecanje: SrecanjeDto }) {
  const odjemalec = useQueryClient()
  const [potrjujem, nastaviPotrjujem] = useState(false)
  const razveljavi = useMutation({
    mutationFn: () => srecanjaApi.razveljaviZapisnik(srecanje.id),
    onSuccess: (podrobno) => {
      odjemalec.setQueryData(['srecanje', srecanje.id], podrobno)
      /* Rating se je preračunal od dneva srečanja (lestvica, profili,
         kartice), lestvice lige pa srečanja ne štejejo več — isto kot po
         popravku rezultata. */
      odjemalec.invalidateQueries()
    },
  })

  return (
    <div className="srecanje__razveljavitev">
      <p className="namig">
        Napačni igralci ali napačno srečanje? Zapisnik razveljavi in ga vnesi znova.
      </p>
      <button
        type="button"
        className="gumb gumb--majhen gumb--nevaren"
        disabled={razveljavi.isPending}
        onClick={() => nastaviPotrjujem(true)}
      >
        {razveljavi.isPending ? 'Razveljavljam …' : 'Razveljavi zapisnik'}
      </button>
      <Namig clanek="razveljavitev-zapisnika" />
      {razveljavi.error && <SporociloNapake napaka={razveljavi.error} />}
      {potrjujem && (
        <PotrditvenoOkno
          naslov="Razveljavi zapisnik"
          sporocilo={
            'Izbrišejo se postava, vsi vpisani izidi in točke po nizih tega srečanja, '
            + 'rating igralcev pa se preračuna, kot da srečanja ni bilo. Srečanje bo spet '
            + 'čakalo na vnos — postavo in izide nato vpišeš znova.'
            + (srecanje.idDogodek != null
              ? ' Turnir se vrne v stanje pred to tekmo: zmagovalec odide iz naslednje '
                + 'tekme, mesta v skupini in kar je iz njih nastalo (finalne skupine, '
                + 'izločilni del) se zbrišejo, zaključen dogodek spet teče. Če je naslednja '
                + 'tekma že začeta, najprej razveljavi njen zapisnik.'
              : '')
          }
          besedaPotrditve="Razveljavi zapisnik"
          onPotrdi={() => razveljavi.mutate()}
          onZapri={() => nastaviPotrjujem(false)}
        />
      )}
    </div>
  )
}

function statusOznaka(status: string): string {
  return status === 'KONCANO' ? 'končano' : status === 'POTEKA' ? 'poteka' : 'razpored'
}

/* Iz ISO datuma-casa loci datum (dd. mm. llll) in uro (hh.mm); brez casa vrne
   prazna niza, da se vrstica ne izpise. Ura 00:00 pomeni »ura ni dolocena«
   (turnirsko srecanje pozna samo dan, organizator uro lahko izpusti), zato
   odpade - kot v oblikujTermin. */
function razbijCas(iso: string | null): { datum: string; ura: string } {
  if (!iso) return { datum: '', ura: '' }
  const [d, t] = iso.split('T')
  const deli = d.split('-')
  const datum = deli.length === 3 ? `${Number(deli[2])}. ${Number(deli[1])}. ${deli[0]}` : ''
  const ura = t && t.slice(0, 5) !== '00:00' ? t.slice(0, 5).replace(':', '.') : ''
  return { datum, ura }
}

function Zapisnik({ podrobno, jeAdmin, zivo }: {
  podrobno: SrecanjePodrobnoDto
  jeAdmin: boolean
  /* zapis s tablice, dokler srečanje teče (V91) */
  zivo: SrecanjeVZivoDto | null
}) {
  const [urejana, nastaviUrejano] = useState<TekmaSrecanjaDto | null>(null)
  /* Končana tekma, katere rezultat organizator popravlja (napačen vpis ali
     napaka v papirnatem zapisniku, ki se pokaže šele čez nekaj dni). */
  const [popravljana, nastaviPopravljano] = useState<TekmaSrecanjaDto | null>(null)
  const [menjava, nastaviMenjavo] = useState<TekmaSrecanjaDto | null>(null)
  const [tekmaZNizi, nastaviTekmoZNizi] = useState<TekmaSrecanjaDto | null>(null)
  const jeTelefon = useTelefon()
  const s = podrobno.srecanje
  const koncano = s.status === 'KONCANO'

  return (
    <div>
      <div className="naslovna-vrstica">
        <h2>Zapisnik</h2>
        <span className="sekcija__meta">
          {OZNAKE_FORMAT[podrobno.format]} · najboljši od {podrobno.tekme[0]?.steviloNizov ?? 5} nizov
        </span>
      </div>

      {jeTelefon ? (
        <ZapisnikMobi
          tekme={podrobno.tekme}
          jeAdmin={jeAdmin}
          koncano={koncano}
          zivo={zivo}
          onNizi={nastaviTekmoZNizi}
          onPopravi={nastaviPopravljano}
          onVnesi={nastaviUrejano}
        />
      ) : (
        <div className="tabela-ovoj">
          <table className="tabela srecanje__tabela">
            <caption className="samo-za-bralnik">Zapisnik srečanja: posamične tekme po vrstnem redu</caption>
            <thead>
              <tr>
                <th scope="col" className="srecanje__oznaka-glava">Par</th>
                <th scope="col" className="srecanje__stran-glava">Domači</th>
                <th scope="col" className="srecanje__izid-glava">Izid</th>
                <th scope="col">Gost</th>
                <th scope="col" className="tabela__dejanja">Stanje</th>
              </tr>
            </thead>
            <tbody>
              {podrobno.tekme.map((t) => {
                const konec = t.status === 'KONCANA'
                const z = zTablice(t, zivo)
                const vpisana = jeVpisana(z)
                const zmagovalec = vpisana ? z.zmagovalec : t.zmagovalecStran
                const domZmaga = zmagovalec === 'DOMACI'
                const gostZmaga = zmagovalec === 'GOST'
                /* Točke so izpisane že pod izidom; klik jih odpre v istem oknu kot
                   na turnirju, kjer se berejo po nizih v stolpcih. */
                const zNizi = konec && t.nizi.length > 0
                return (
                  <tr
                    key={t.id}
                    className={
                      t.status === 'NEODIGRANA'
                        ? 'srecanje__vrsta--neodigrana'
                        : zNizi
                          ? 'srecanje__vrsta--klikljiva'
                          : undefined
                    }
                    onClick={zNizi ? () => nastaviTekmoZNizi(t) : undefined}
                    onKeyDown={zNizi ? (d) => obTipki(d, () => nastaviTekmoZNizi(t)) : undefined}
                    tabIndex={zNizi ? 0 : undefined}
                    title={zNizi ? 'Pokaži točke po nizih' : undefined}
                  >
                    <td className="srecanje__oznaka">{t.oznaka}</td>
                    <td
                      className={
                        'srecanje__stran-celica' +
                        (domZmaga ? ' srecanje__zmaga' : gostZmaga ? ' srecanje__poraz' : '')
                      }
                    >
                      {imeVZivo(z, 'DOMACI') ?? imeStrani(t, 'DOMACI')}
                      <SpremembaRatinga vrednost={t.spremembaRatingaDomaci} />
                      {t.menjavaDomaci && <OznakaMenjave />}
                    </td>
                    <td className="srecanje__izid-tekme">
                      {konec ? (
                        <>
                          {izidNizov(t.dobljeniNiziDomaci, t.dobljeniNiziGost, t.izidTip)}
                          {/* Točke po nizih so neobvezne — izpišejo se le, kadar
                              jih je organizator vpisal. */}
                          {t.nizi.length > 0 && (
                            <span className="srecanje__nizi">
                              {t.nizi.map((n) => `${n.tocke1}:${n.tocke2}`).join(', ')}
                            </span>
                          )}
                        </>
                      ) : vpisana ? (
                        <>
                          {izidNizov(z.nizi1, z.nizi2, z.izid)}
                          {nizniZapis(z).length > 0 && (
                            <span className="srecanje__nizi">{nizniZapis(z).join(', ')}</span>
                          )}
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td
                      className={
                        gostZmaga ? 'srecanje__zmaga' : domZmaga ? 'srecanje__poraz' : undefined
                      }
                    >
                      {imeVZivo(z, 'GOST') ?? imeStrani(t, 'GOST')}
                      <SpremembaRatinga vrednost={t.spremembaRatingaGost} />
                      {t.menjavaGost && <OznakaMenjave />}
                    </td>
                    <td className="tabela__dejanja">
                      {konec ? (
                        jeAdmin ? (
                          /* Ustavi klik vrstice: ta odpre točke po nizih, gumb pa
                             popravek — obojega naenkrat ni mogoče hoteti. */
                          <button
                            className="gumb gumb--majhen"
                            aria-label={`Popravi rezultat – ${t.oznaka}`}
                            onClick={(d) => {
                              d.stopPropagation()
                              nastaviPopravljano(t)
                            }}
                          >
                            Popravi
                          </button>
                        ) : (
                          <span className="srecanje__stanje">Končana</span>
                        )
                      ) : vpisana && (z.stanje === 'KONCANA' || !jeAdmin) ? (
                        <span className="srecanje__stanje srecanje__stanje--caka">{stanjeZTablice(z)}</span>
                      ) : jeAdmin && !koncano && t.status === 'CAKA' ? (
                        <div>
                          <button
                            className="gumb gumb--majhen srecanje__gumb-menjave"
                            aria-label={`Menjava igralcev – ${t.oznaka}`}
                            disabled={vpisana}
                            onClick={() => nastaviMenjavo(t)}
                          >
                            {vpisana ? stanjeZTablice(z) : 'Menjava'}
                          </button>
                          <button className="gumb gumb--majhen" onClick={() => nastaviUrejano(t)}>
                            Vnesi
                          </button>
                        </div>
                      ) : (
                        <span className="srecanje__stanje srecanje__stanje--caka">Čaka</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Številka ob imenu (»−113«) je brez pojasnila videti kot napaka -
          posebej prvi dan novinca, ko se rating izračuna znova iz vseh izidov. */}
      {podrobno.tekme.some(
        (t) => t.spremembaRatingaDomaci !== null || t.spremembaRatingaGost !== null,
      ) && (
        <p className="namig srecanje__razlaga-ratinga">
          Številka ob imenu je sprememba Turnirko ratinga ob tej tekmi.{' '}
          <Link to="/o-ratingu">Kako nastane →</Link>
        </p>
      )}

      {urejana && (
        <RezultatOkno
          tekma={urejana}
          srecanje={s}
          onZapri={() => nastaviUrejano(null)}
          onMenjava={() => {
            nastaviUrejano(null)
            nastaviMenjavo(urejana)
          }}
        />
      )}
      {popravljana && (
        <RezultatOkno
          tekma={popravljana}
          srecanje={s}
          popravek
          onZapri={() => nastaviPopravljano(null)}
          onMenjava={() => nastaviPopravljano(null)}
        />
      )}
      {menjava && (
        <MenjavaOkno tekma={menjava} podrobno={podrobno} onZapri={() => nastaviMenjavo(null)} />
      )}
      {tekmaZNizi && (
        <NiziTekmeOkno
          nadnaslov={`${s.domaci} : ${s.gost} · ${tekmaZNizi.oznaka}`}
          strani={[
            {
              imena: [tekmaZNizi.domaci, tekmaZNizi.domaci2].filter((ime): ime is string => !!ime),
              dobljeniNizi: tekmaZNizi.dobljeniNiziDomaci,
              zmagovalec: tekmaZNizi.zmagovalecStran === 'DOMACI',
            },
            {
              imena: [tekmaZNizi.gost, tekmaZNizi.gost2].filter((ime): ime is string => !!ime),
              dobljeniNizi: tekmaZNizi.dobljeniNiziGost,
              zmagovalec: tekmaZNizi.zmagovalecStran === 'GOST',
            },
          ]}
          nizi={tekmaZNizi.nizi}
          izidTip={tekmaZNizi.izidTip}
          onZapri={() => nastaviTekmoZNizi(null)}
        />
      )}
    </div>
  )
}

/* Oznaka tekme (»A-Y«) je mesto v začetni postavi. Kadar na njem igra kdo
   drug, to pove oznaka pod imenom — sicer bi zapisnik trdil, da je C igral
   kot A. */
function OznakaMenjave() {
  return <span className="srecanje__menjava">menjava</span>
}

/* Kratka oznaka izida, ki ni navadno odigrana tekma - stoji ob nizih. */
const OZNAKA_POSEBNEGA_IZIDA: Partial<Record<IzidTekme, string>> = {
  BREZ_BOJA: 'b. b.',
  PREDAJA: 'predaja',
  DISKVALIFIKACIJA: 'diskv.',
}

/* Zapisnik na telefonu. Tabela petih stolpcev je bila pri 375 px široka
   500 px: stolpec gostov je ležal izven zaslona, imena so se lomila v štiri
   vrstice (»Aleš / Friedl / / Miloš / Grum«), nizi so bili odrezani. Tu je
   tekma vrstica s črto (kot na papirju), v njej pa domači in gost vsak v svoji
   vrsti: ime čez vso širino, ob njem sprememba ratinga in dobljeni nizi. Par
   dvojic ima vsakega igralca v svoji vrstici, zato se ime ne prelomi sredi
   besede. Točke po nizih so pod njima, z vidika domačih (kot na listku). */
function ZapisnikMobi({
  tekme,
  jeAdmin,
  koncano,
  zivo,
  onNizi,
  onPopravi,
  onVnesi,
}: {
  tekme: TekmaSrecanjaDto[]
  jeAdmin: boolean
  koncano: boolean
  zivo: SrecanjeVZivoDto | null
  onNizi: (t: TekmaSrecanjaDto) => void
  onPopravi: (t: TekmaSrecanjaDto) => void
  onVnesi: (t: TekmaSrecanjaDto) => void
}) {
  return (
    <ol className="zapisnik-mobi" aria-label="Zapisnik srečanja: posamične tekme po vrstnem redu">
      {tekme.map((t) => {
        const konec = t.status === 'KONCANA'
        const zNizi = konec && t.nizi.length > 0
        const posebno = konec && t.izidTip ? OZNAKA_POSEBNEGA_IZIDA[t.izidTip] : undefined
        /* Samo zmagovalec brez nizov (uvožena tekma) - 0 : 0 bi se bral kot izid. */
        const brezNizov = konec && t.dobljeniNiziDomaci === 0 && t.dobljeniNiziGost === 0
        const z = zTablice(t, zivo)
        const vpisana = jeVpisana(z)
        const zmagovalec = vpisana ? z.zmagovalec : t.zmagovalecStran
        const posebnoZTablice = vpisana && z.izid ? OZNAKA_POSEBNEGA_IZIDA[z.izid] : undefined
        return (
          <li
            key={t.id}
            className={
              'zapisnik-mobi__tekma' +
              (t.status === 'NEODIGRANA' ? ' zapisnik-mobi__tekma--neodigrana' : '') +
              (zNizi ? ' zapisnik-mobi__tekma--klikljiva' : '')
            }
            onClick={zNizi ? () => onNizi(t) : undefined}
            onKeyDown={zNizi ? (d) => obTipki(d, () => onNizi(t)) : undefined}
            tabIndex={zNizi ? 0 : undefined}
            role={zNizi ? 'button' : undefined}
            title={zNizi ? 'Pokaži točke po nizih' : undefined}
          >
            <div className="zapisnik-mobi__glava">
              <span className="zapisnik-mobi__oznaka">{t.oznaka}</span>
              <StanjeTekmeMobi
                tekma={t}
                jeAdmin={jeAdmin}
                koncano={koncano}
                zTablice={vpisana ? z : null}
                onPopravi={onPopravi}
                onVnesi={onVnesi}
              />
            </div>
            <StranZapisnikaMobi
              imena={z?.ime1 ? z.ime1.split(' / ') : [t.domaci, t.domaci2]}
              sprememba={t.spremembaRatingaDomaci}
              menjava={t.menjavaDomaci}
              nizi={vpisana ? z.nizi1 : konec && !brezNizov ? t.dobljeniNiziDomaci : null}
              zmaga={zmagovalec === 'DOMACI'}
              poraz={zmagovalec === 'GOST'}
            />
            <StranZapisnikaMobi
              imena={z?.ime2 ? z.ime2.split(' / ') : [t.gost, t.gost2]}
              sprememba={t.spremembaRatingaGost}
              menjava={t.menjavaGost}
              nizi={vpisana ? z.nizi2 : konec && !brezNizov ? t.dobljeniNiziGost : null}
              zmaga={zmagovalec === 'GOST'}
              poraz={zmagovalec === 'DOMACI'}
            />
            {vpisana && (nizniZapis(z).length > 0 || posebnoZTablice) && (
              <p className="zapisnik-mobi__tocke">
                {[nizniZapis(z).join(' · '), posebnoZTablice].filter(Boolean).join(' · ')}
              </p>
            )}
            {(t.nizi.length > 0 || posebno || brezNizov) && (
              <p className="zapisnik-mobi__tocke">
                {[
                  t.nizi.map((n) => `${n.tocke1}:${n.tocke2}`).join(' · '),
                  posebno,
                  brezNizov && !posebno ? 'zapisan samo zmagovalec' : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
          </li>
        )
      })}
    </ol>
  )
}

function StranZapisnikaMobi({
  imena,
  sprememba,
  menjava,
  nizi,
  zmaga,
  poraz,
}: {
  imena: (string | null)[]
  sprememba: number | null
  menjava: boolean
  nizi: number | null
  zmaga: boolean
  poraz: boolean
}) {
  const vidna = imena.filter((ime): ime is string => !!ime)
  return (
    <div
      className={
        'zapisnik-mobi__stran' +
        (zmaga ? ' zapisnik-mobi__stran--zmaga' : '') +
        (poraz ? ' zapisnik-mobi__stran--poraz' : '')
      }
    >
      <span className="zapisnik-mobi__imena">
        {vidna.length === 0 && <span className="zapisnik-mobi__ime">—</span>}
        {vidna.map((ime) => (
          <span key={ime} className="zapisnik-mobi__ime">
            {ime}
          </span>
        ))}
        {menjava && <OznakaMenjave />}
      </span>
      <SpremembaRatinga vrednost={sprememba} />
      <span className="zapisnik-mobi__nizi">{nizi ?? ''}</span>
    </div>
  )
}

/* Desno v vrstici tekme: organizatorju gumb (vnos ali popravek), gledalcu
   stanje - a samo, kadar kaj pove: pri končani tekmi to povedo nizi. */
function StanjeTekmeMobi({
  tekma,
  jeAdmin,
  koncano,
  zTablice,
  onPopravi,
  onVnesi,
}: {
  tekma: TekmaSrecanjaDto
  jeAdmin: boolean
  koncano: boolean
  zTablice: TekmaSrecanjaVZivoDto | null
  onPopravi: (t: TekmaSrecanjaDto) => void
  onVnesi: (t: TekmaSrecanjaDto) => void
}) {
  if (tekma.status === 'KONCANA') {
    if (!jeAdmin) return null
    return (
      <button
        className="gumb gumb--majhen"
        aria-label={`Popravi rezultat – ${tekma.oznaka}`}
        onClick={(d) => {
          /* Klik vrstice odpre točke po nizih - obojega naenkrat ni mogoče hoteti. */
          d.stopPropagation()
          onPopravi(tekma)
        }}
      >
        Popravi
      </button>
    )
  }
  if (zTablice && (zTablice.stanje === 'KONCANA' || !jeAdmin)) {
    return <span className="srecanje__stanje srecanje__stanje--caka">{stanjeZTablice(zTablice)}</span>
  }
  if (jeAdmin && !koncano && tekma.status === 'CAKA') {
    return (
      <button className="gumb gumb--majhen" onClick={() => onVnesi(tekma)}>
        Vnesi
      </button>
    )
  }
  return (
    <span className="srecanje__stanje srecanje__stanje--caka">
      {tekma.status === 'NEODIGRANA' ? 'Ni bila igrana' : 'Čaka'}
    </span>
  )
}

/* Menjava velja za to eno tekmo in ne »od tu naprej«: v ligi se igralci med
   srečanjem menjajo prosto (po A-X in B-Y lahko sledita C-Y in A-Z), zato
   organizator prepiše zapisnik s papirja tekmo za tekmo. Ponujen je kader
   ekipe; kdor na srečanje pride na novo, gre najprej v kader. */
function MenjavaOkno({
  tekma,
  podrobno,
  onZapri,
}: {
  tekma: TekmaSrecanjaDto
  podrobno: SrecanjePodrobnoDto
  onZapri: () => void
}) {
  const odjemalec = useQueryClient()
  const s = podrobno.srecanje
  const dvojice = tekma.tip === 'DVOJICE'
  const vNiz = (id: number | null) => (id == null ? '' : String(id))
  const [domaci, nastaviDomaci] = useState(vNiz(tekma.idDomaci))
  const [domaci2, nastaviDomaci2] = useState(vNiz(tekma.idDomaci2))
  const [gost, nastaviGost] = useState(vNiz(tekma.idGost))
  const [gost2, nastaviGost2] = useState(vNiz(tekma.idGost2))

  const shrani = useMutation({
    mutationFn: () =>
      srecanjaApi.zamenjajIgralce(tekma.id, {
        idDomaci: Number(domaci),
        idDomaci2: dvojice ? Number(domaci2) : null,
        idGost: Number(gost),
        idGost2: dvojice ? Number(gost2) : null,
      }),
    onSuccess: (novo) => {
      odjemalec.setQueryData(['srecanje', s.id], novo)
      onZapri()
    },
  })

  const izbrani = dvojice ? [domaci, domaci2, gost, gost2] : [domaci, gost]
  const vsiIzbrani = izbrani.every((id) => id !== '')
  const parRazlicen = !dvojice || (domaci !== domaci2 && gost !== gost2)
  const spremenjeno =
    domaci !== vNiz(tekma.idDomaci) || gost !== vNiz(tekma.idGost)
    || (dvojice && (domaci2 !== vNiz(tekma.idDomaci2) || gost2 !== vNiz(tekma.idGost2)))
  /* Kje se kader dopolni: pri ligi okno »Ekipe in kader«, pri ekipnem
     dogodku stran dogodka. */
  const potDoKadra = s.idDogodek != null ? `/dogodki/${s.idDogodek}` : `/lige/${s.idLiga}`

  return (
    <ModalnoOkno naslov={`Menjava – ${tekma.oznaka}`} onZapri={onZapri}>
      <form
        className="obrazec"
        onSubmit={(d) => {
          d.preventDefault()
          if (vsiIzbrani && parRazlicen && spremenjeno && !shrani.isPending) shrani.mutate()
        }}
      >
        <div className="obrazec__vrstica">
          <IzbiraIgralca oznaka={dvojice ? `${s.domaci} – 1. igralec` : s.domaci}
            kader={podrobno.kaderDomaci} vrednost={domaci} naSpremembo={nastaviDomaci} />
          {dvojice && (
            <IzbiraIgralca oznaka={`${s.domaci} – 2. igralec`}
              kader={podrobno.kaderDomaci} vrednost={domaci2} naSpremembo={nastaviDomaci2} />
          )}
        </div>
        <div className="obrazec__vrstica">
          <IzbiraIgralca oznaka={dvojice ? `${s.gost} – 1. igralec` : s.gost}
            kader={podrobno.kaderGost} vrednost={gost} naSpremembo={nastaviGost} />
          {dvojice && (
            <IzbiraIgralca oznaka={`${s.gost} – 2. igralec`}
              kader={podrobno.kaderGost} vrednost={gost2} naSpremembo={nastaviGost2} />
          )}
        </div>
        {!parRazlicen && <div className="napaka">Par sestavljata dva različna igralca.</div>}

        <p className="namig">
          Menjava velja samo za to tekmo; oznaka {tekma.oznaka} ostane mesto v začetni postavi.
          Igralca ni na seznamu? Najprej ga dodaj v <Link to={potDoKadra}>kader ekipe</Link>.
        </p>
        <SporociloNapake napaka={shrani.error} />
        <div className="obrazec__gumbi">
          <button type="button" className="gumb" onClick={onZapri}>Prekliči</button>
          <button
            type="submit"
            className="gumb gumb--glavni"
            disabled={!vsiIzbrani || !parRazlicen || !spremenjeno || shrani.isPending}
          >
            Shrani menjavo
          </button>
        </div>
      </form>
    </ModalnoOkno>
  )
}

function IzbiraIgralca({
  oznaka,
  kader,
  vrednost,
  naSpremembo,
}: {
  oznaka: string
  kader: { idIgralec: number; polnoIme: string }[]
  vrednost: string
  naSpremembo: (vrednost: string) => void
}) {
  return (
    <label className="obrazec__polje">
      <span>{oznaka}</span>
      <select value={vrednost} onChange={(d) => naSpremembo(d.target.value)}>
        <option value="">— igralec —</option>
        {kader.map((k) => (
          <option key={k.idIgralec} value={k.idIgralec}>{k.polnoIme}</option>
        ))}
      </select>
    </label>
  )
}

/* Ime s tablice, dokler tekma ni uradna: pozna tudi menjavo, ki je v zapisniku še ni. */
const imeVZivo = (z: TekmaSrecanjaVZivoDto | null, stran: StranEkipe) =>
  (stran === 'DOMACI' ? z?.ime1 : z?.ime2) ?? null

function imeStrani(t: TekmaSrecanjaDto, stran: StranEkipe): string {
  if (stran === 'DOMACI') {
    return [t.domaci, t.domaci2].filter(Boolean).join(' / ') || '—'
  }
  return [t.gost, t.gost2].filter(Boolean).join(' / ') || '—'
}

/* Priimek(a) strani — za glave stolpcev pri vnosu, kjer za polno ime ni
   prostora, brez imena pa se ne vidi, čigav je stolpec. */
function priimekStrani(t: TekmaSrecanjaDto, stran: StranEkipe): string {
  if (stran === 'DOMACI') {
    return [t.priimekDomaci, t.priimekDomaci2].filter(Boolean).join(' / ') || 'Domači'
  }
  return [t.priimekGost, t.priimekGost2].filter(Boolean).join(' / ') || 'Gost'
}

function RezultatOkno({
  tekma,
  srecanje,
  onZapri,
  onMenjava,
  popravek = false,
}: {
  tekma: TekmaSrecanjaDto
  srecanje: SrecanjeDto
  onZapri: () => void
  /* Rezultat se vpisuje s papirja; če je tam drug igralec, je to trenutek, ko
     organizator razliko opazi. Na telefonu je to tudi edini vhod v menjavo. */
  onMenjava: () => void
  /* Popravek že shranjenega rezultata: ista polja, napolnjena s tem, kar je
     vpisano, in druga končna točka (SrecanjeStoritev.popraviRezultat). */
  popravek?: boolean
}) {
  const odjemalec = useQueryClient()
  const zaZmago = nizovZaZmago(tekma.steviloNizov)
  const [izid, nastaviIzid] = useState<'IGRANO' | Exclude<IzidTekme, 'IGRANO' | 'PROSTO'>>(
    popravek && tekma.izidTip && tekma.izidTip !== 'PROSTO' ? tekma.izidTip : 'IGRANO',
  )
  const [niziDomaci, nastaviNiziDomaci] = useState(
    popravek ? String(tekma.dobljeniNiziDomaci) : '',
  )
  const [niziGost, nastaviNiziGost] = useState(popravek ? String(tekma.dobljeniNiziGost) : '')
  const [zmagovalec, nastaviZmagovalca] = useState<StranEkipe>(
    popravek ? (tekma.zmagovalecStran ?? 'DOMACI') : 'DOMACI',
  )
  /* Točke po nizih so tudi v ligi privzeto vklopljene (enako kot pri turnirjih);
     odznačenje jih izključi. Pri popravku ostane stanje, kakršno je shranjeno. */
  const [vnasamTocke, nastaviVnasamTocke] = useState(popravek ? tekma.nizi.length > 0 : true)
  /* Pri popravku je izid že vpisan, zato se vrstice ne morejo pojaviti ob
     njegovem vnosu — pripravimo jih takoj (glej VnosRezultataOkno). */
  const [tockeNizov, nastaviTockeNizov] = useState<VrsticaNiza[]>(() =>
    popravek && (tekma.izidTip === 'IGRANO' || tekma.izidTip === null)
      ? vrsticeZaIzid(
          tekma.nizi.map((niz) => ({ tocke1: String(niz.tocke1), tocke2: String(niz.tocke2) })),
          tekma.dobljeniNiziDomaci + tekma.dobljeniNiziGost,
        )
      : [],
  )
  const [napakaVnosa, nastaviNapakoVnosa] = useState<string | null>(null)
  /* Sklici za premik s puščicami in samodejni fokus na točke (glej useSkliciNizov). */
  const sklici = useSkliciNizov()

  /* Koliko nizov je bilo odigranih — po tem se ravna število vrstic za točke;
     dokler izid ni v celoti vpisan, vrstic ni. */
  const odigranihNizov =
    niziDomaci !== '' && niziGost !== '' ? Number(niziDomaci) + Number(niziGost) : 0

  /* Enako kot pri vnosu rezultata (VnosRezultataOkno): drugi igralec dobi ostanek
     samodejno, po vpisu obeh nizov pa fokus skoči na točke. */
  function obSpremembiNizov(stran: 'domaci' | 'gost', vrednost: string) {
    const samodejni = dopolniDrugi(vrednost, stran === 'domaci' ? niziGost : niziDomaci, zaZmago)
    const dom = stran === 'domaci' ? vrednost : samodejni
    const gost = stran === 'gost' ? vrednost : samodejni
    nastaviNiziDomaci(dom)
    nastaviNiziGost(gost)
    const skupaj = dom !== '' && gost !== '' ? Number(dom) + Number(gost) : 0
    nastaviTockeNizov((prejsnje) => vrsticeZaIzid(prejsnje, skupaj))

    if (dom !== '' && gost !== '') {
      if (vnasamTocke) sklici.naFokusTock.current = true
    } else if (vrednost !== '') {
      const sosednje = stran === 'domaci' ? sklici.sklicDrugi.current : sklici.sklicPrvi.current
      if (sosednje) fokusiraj(sosednje)
    }
  }

  const shrani = useMutation({
    mutationFn: (nizi: NizVnos[] | null) => {
      const vnos = {
        izidTip: izid === 'IGRANO' ? null : izid,
        dobljeniNiziDomaci: izid === 'IGRANO' ? Number(niziDomaci) : null,
        dobljeniNiziGost: izid === 'IGRANO' ? Number(niziGost) : null,
        zmagovalecStran: izid === 'IGRANO' ? null : zmagovalec,
        nizi,
      }
      return popravek
        ? srecanjaApi.popraviRezultat(tekma.id, vnos)
        : srecanjaApi.vnesiRezultat(tekma.id, vnos)
    },
    onSuccess: () => {
      if (popravek) {
        /* Popravek preračuna rating vsem, ki so igrali od dneva tekme naprej
           (lestvica, profili, kartice), popravljen zmagovalec pa premakne še
           lestvice lige — isto kot po preračunu na strani Rating. */
        odjemalec.invalidateQueries()
      } else {
        odjemalec.invalidateQueries({ queryKey: ['srecanje', srecanje.id] })
        odjemalec.invalidateQueries({ queryKey: ['srecanja'] })
        odjemalec.invalidateQueries({ queryKey: ['lestvica'] })
      }
      onZapri()
    },
  })

  /* Kdo bi po tem vnosu tekmo dobil — null, dokler izid ni cel. Po njem
     popravek pove, da se zmagovalec obrne (strežnik to dovoli le v ligi in le,
     če potek srečanja ostane isti). */
  const noviZmagovalec: StranEkipe | null =
    izid !== 'IGRANO'
      ? zmagovalec
      : niziDomaci !== '' && niziGost !== '' && Number(niziDomaci) !== Number(niziGost)
        ? Number(niziDomaci) > Number(niziGost) ? 'DOMACI' : 'GOST'
        : null
  const obrnjen = popravek && noviZmagovalec != null && noviZmagovalec !== tekma.zmagovalecStran
  const ligasko = srecanje.idLiga != null
  const premik = noviZmagovalec === 'DOMACI' ? 1 : -1

  function obOddaji(e: FormEvent) {
    e.preventDefault()
    nastaviNapakoVnosa(null)

    if (izid !== 'IGRANO' || !vnasamTocke) {
      shrani.mutate(null)
      return
    }

    if (tockeNizov.some((niz) => niz.tocke1 === '' || niz.tocke2 === '')) {
      nastaviNapakoVnosa('Vnesi točke vseh nizov ali izklopi vnos točk.')
      return
    }
    const nizi = tockeNizov.map((niz) => ({
      tocke1: Number(niz.tocke1),
      tocke2: Number(niz.tocke2),
    }))
    const napaka = preveriNize(nizi, Number(niziDomaci), Number(niziGost), zaZmago)
    if (napaka) {
      nastaviNapakoVnosa(napaka)
      return
    }
    shrani.mutate(nizi)
  }

  return (
    <ModalnoOkno
      naslov={`${popravek ? 'Popravek' : 'Rezultat'} – ${tekma.oznaka}`}
      onZapri={onZapri}
    >
      <form className="obrazec" onSubmit={obOddaji}>
        <p className="srecanje__pari">
          <strong>{imeStrani(tekma, 'DOMACI')}</strong> proti <strong>{imeStrani(tekma, 'GOST')}</strong>
        </p>
        {popravek ? (
          <p className="namig">
            {ligasko
              ? 'Popravek sme spremeniti tudi zmagovalca, če s tem ostanejo odigrane iste tekme srečanja. '
              : 'Popravek sme spremeniti izid, ne pa zmagovalca — po njem je turnir tekel naprej. '}
            Turnirko rating se preračuna od dneva te tekme naprej, kar lahko traja nekaj
            trenutkov.
          </p>
        ) : (
          <div>
            <button type="button" className="gumb gumb--majhen" onClick={onMenjava}>
              Menjava igralcev
            </button>
            <Namig clanek="zapisnik-srecanja" razdelek="menjava" />
          </div>
        )}

        <label className="obrazec__polje">
          <span>Izid</span>
          <select value={izid} onChange={(d) => nastaviIzid(d.target.value as typeof izid)}>
            <option value="IGRANO">Odigrano</option>
            <option value="PREDAJA">Predaja</option>
            <option value="BREZ_BOJA">Brez boja (w.o.)</option>
            <option value="DISKVALIFIKACIJA">Diskvalifikacija</option>
          </select>
        </label>

        {izid === 'IGRANO' ? (
          <>
            {/* Nad poljema stoji priimek in ne »domači/gost«: s papirja se
                prepisuje ime, ne stran mize. */}
            <div className="obrazec__vrstica">
              <label className="obrazec__polje">
                <span>Dobljeni nizi — {priimekStrani(tekma, 'DOMACI')}</span>
                <StevilskoPolje ref={sklici.sklicPrvi} najvec={zaZmago} vrednost={niziDomaci}
                  naSpremembo={(v) => obSpremembiNizov('domaci', v)}
                  onKeyDown={(d) => sklici.obTipkiNizov(d, 0)} required />
              </label>
              <label className="obrazec__polje">
                <span>Dobljeni nizi — {priimekStrani(tekma, 'GOST')}</span>
                <StevilskoPolje ref={sklici.sklicDrugi} najvec={zaZmago} vrednost={niziGost}
                  naSpremembo={(v) => obSpremembiNizov('gost', v)}
                  onKeyDown={(d) => sklici.obTipkiNizov(d, 1)} required />
              </label>
            </div>

            <label className="obrazec__potrditev">
              <input
                type="checkbox"
                checked={vnasamTocke}
                onChange={(d) => nastaviVnasamTocke(d.target.checked)}
              />
              <span>Vnesi tudi točke po nizih</span>
            </label>

            {vnasamTocke && odigranihNizov > 0 && (
              <TockeNizov
                vrstice={tockeNizov}
                nastaviVrstice={nastaviTockeNizov}
                priimek1={priimekStrani(tekma, 'DOMACI')}
                priimek2={priimekStrani(tekma, 'GOST')}
                sklicPolj={sklici.sklicTock}
                naVrh={sklici.naVrh}
              />
            )}
          </>
        ) : (
          <label className="obrazec__polje">
            <span>Zmagovalec</span>
            <select value={zmagovalec} onChange={(d) => nastaviZmagovalca(d.target.value as StranEkipe)}>
              <option value="DOMACI">Domači ({imeStrani(tekma, 'DOMACI')})</option>
              <option value="GOST">Gost ({imeStrani(tekma, 'GOST')})</option>
            </select>
          </label>
        )}

        <p className="namig">Najboljši od {tekma.steviloNizov} nizov (za zmago {zaZmago}).</p>
        {obrnjen && ligasko && noviZmagovalec && (
          <p className="obvestilo obvestilo--opozorilo" role="status">
            Zmagovalec se obrne: tekmo dobi {imeStrani(tekma, noviZmagovalec)}. Izid srečanja
            bo {srecanje.dobljeneDomaci + premik} : {srecanje.dobljeneGost - premik}.
          </p>
        )}
        {napakaVnosa && <div className="napaka">{napakaVnosa}</div>}
        <SporociloNapake napaka={shrani.error} />
        <div className="obrazec__gumbi">
          <button type="button" className="gumb" onClick={onZapri}>Prekliči</button>
          <button type="submit" className="gumb gumb--glavni" disabled={shrani.isPending}>Shrani</button>
        </div>
      </form>
    </ModalnoOkno>
  )
}
