/* Ligaški zapisnik na tablici med mizama (V91; predlog A »List«, lastnik 1. 1. 2027).
   Ekipi vpisujeta sami, kot na papir: vsaka tekma je vrstica, vsak niz okence. Koraki:
   postava domačih (skrita) → postava gostov → razkritje → zapisnik → pregled, ki ga
   potrdita obe ekipi → izid in naslednje srečanje.

   Postava (lastnik): posebej posamični igralci, posebej oba igralca za dvojice - nista
   nujno ista. Pri menjavi dvojic gre ven kateri koli iz para.

   Zaslon je na tablici ležeče ali pokončno in na telefonu; postavitev izbere poizvedba
   vsebnika »naprava« (slog.css, razredi .zp-*). */
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { opisNapake } from '../api/odjemalec'
import type {
  ClanNapraveDto, NapravaLigaDto, NapravaStanjeDto, StranEkipe, TekmaZapisnikaDto, VrstaKlica, ZadnjeSrecanjeDto,
  ZapisnikTabliceDto,
} from '../api/tipi'
import { napravaApi } from '../api/zahteve'
import {
  STRANI, brisi, konecNizaVeljaven, nizIzVnosa, prazenVnos, tipka, type Stran, type VnosListka,
} from '../pomozno/naprava'
import { uraIzpis, useZdaj } from '../pomozno/uraNaprave'
import { useZapisnik } from '../pomozno/useZapisnik'
import {
  dobljeneTekme, igralciTekme, izbrisiZadnjiNiz, izidTekme, jeOdloceno, jePoslanZapis, jeSamoIzid, jeZaklenjena, kaderStrani,
  manjkaTekem, niziTekme, odlocitevTekme, priimki, razkritaPostava, steteTekme, stranEkipe, vpisiNizTekme, vpisiSamoIzid,
  zamenjajIgralca, zmagovalecIgre, type ZapisSrecanja,
} from '../pomozno/zapisnik'
import { PovezavaZnacka } from './NapravaPovezava'

/* Izid ostane na zaslonu po potrditvi; »Naprej« ga zapre prej (načrt, razdelek 7). */
export const IZID_MS = 5 * 60_000

/* Prostih tipk v pasu je enajst: 1-9, 0 in briši. */
const STEVKE = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']

const BESEDA_KLICA: Record<VrstaKlica, string> = {
  IGRALEC: 'igralca ni na seznamu', PREDAJA: 'predaja ali igralca ni', DRUGO: 'drugo',
}

interface LastnostiZapisnika {
  zeton: string
  stanje: NapravaStanjeDto | null
  povezava: boolean
  zamik: number
  onStanje: (s: NapravaStanjeDto) => void
  onPovezava: (je: boolean) => void
  opozori: (sporocilo: string) => void
  onPriprava: () => void
}

/* Zaslon tablice v ligi: zapisnik ali čakanje. Način s sodniki ima svoje zaslone
   (NapravaStran); sem pride samo, dokler postave ni. */
export function ZapisnikNaprave(l: LastnostiZapisnika) {
  const z = useZapisnik(l)
  const liga = l.stanje?.liga ?? null
  const mizi = liga ? `${liga.miza1} + ${liga.miza2}` : z.zapis?.mizi ?? ''

  if (z.zavrnjen) return <ZavrnjenZapisnik x={z.zavrnjen} onZapri={() => z.pozabi(z.zavrnjen!.idSrecanja)} />
  if (liga && !liga.pise && liga.nacin === 'ZAPISNIK') {
    return (
      <Cakanje mizi={mizi} l={l} naslov={`Zapisnik pišete na tablici mize ${liga.piseMiza}.`}>
        <p>Ta tablica je rezerva. Če druga odpove, naj jo organizator odklopi in zapisnik se nadaljuje tu.</p>
      </Cakanje>
    )
  }
  if (!z.zapis) {
    return liga?.nacin === 'SODNIK' ? (
      <Cakanje mizi={mizi} l={l} naslov={`${l.stanje?.srecanje?.ekipa1} – ${l.stanje?.srecanje?.ekipa2}`}>
        <p>Postavi še nista vpisani. Vpiše ju organizator, nato se tu pokažejo tekme.</p>
      </Cakanje>
    ) : (
      <Cakanje mizi={mizi} l={l} naslov={liga?.zadnje ? 'Na teh mizah ni več srečanj.' : 'Na teh mizah še ni srečanja.'}>
        {liga?.zadnje
          ? <p>Zadnje: {liga.zadnje.ekipa1} {liga.zadnje.dobljene1} : {liga.zadnje.dobljene2} {liga.zadnje.ekipa2}</p>
          : <p>Ko ga organizator razporedi, se pokaže tukaj.</p>}
      </Cakanje>
    )
  }
  return <Zapisnik key={z.zapis.idSrecanja} x={z.zapis} z={z} l={l} />
}

/* ---------- srečanje ---------- */

type Zaslon = 'zapisnik' | 'pregled'
/* Kaj je odprto v pasu pod listom. */
type Pas = null | { vnos: VnosListka; id: number; napaka: string | null } | { samo: number }
  | { menjava: number; stran: Stran; ven: number }

function Zapisnik({ x, z, l }: { x: ZapisSrecanja; z: ReturnType<typeof useZapisnik>; l: LastnostiZapisnika }) {
  const s = x.zapisnik
  const st = x.stanje
  const [zaslon, nastaviZaslon] = useState<Zaslon>('zapisnik')
  const [pas, nastaviPas] = useState<Pas>(null)
  const [vpisuje, nastaviVpisuje] = useState<Stran | null>(s.postava1 ? null : 1)
  const [klicOdprt, nastaviKlicOdprt] = useState(false)
  const [caka, nastaviCaka] = useState(false)
  const [napaka, nastaviNapako] = useState<string | null>(null)

  /* Dejanje, ki potrebuje povezavo (postava, začetek, klic). */
  const izvedi = async (f: () => Promise<NapravaStanjeDto>): Promise<boolean> => {
    nastaviCaka(true)
    nastaviNapako(null)
    try {
      l.onStanje(await f())
      return true
    } catch (e) {
      nastaviNapako(opisNapake(e))
      return false
    } finally {
      nastaviCaka(false)
    }
  }
  const klici = (vrsta: VrstaKlica | null, stran: StranEkipe | null) => {
    nastaviKlicOdprt(false)
    void izvedi(() => napravaApi.klic(l.zeton, s.idSrecanja, vrsta, stran)).then((ok) => {
      if (!ok) l.opozori('Organizatorja ni bilo mogoče poklicati. Pojdite ponj.')
    })
  }
  const zacniZapisnik = () => izvedi(() => napravaApi.zacniZapisnik(l.zeton, s.idSrecanja))

  const okvir = (vsebina: ReactNode, brezIzida = false) => (
    <div className="zp">
      <Glava x={x} povezava={l.povezava} brezIzida={brezIzida} onKlic={() => nastaviKlicOdprt(true)}
        onPriprava={l.onPriprava} />
      {s.klic && (
        <div className="zp-klic" role="status">
          <span>Organizator je poklican: {BESEDA_KLICA[s.klic.vrsta]}.</span>
          <button type="button" onClick={() => klici(null, null)}>Prekliči</button>
        </div>
      )}
      {vsebina}
      {klicOdprt && <OknoKlica onKlic={(v) => klici(v, vpisuje && !s.zacet ? stranEkipe(vpisuje) : null)}
        onZapri={() => nastaviKlicOdprt(false)} />}
    </div>
  )

  /* ---------- pred začetkom ---------- */
  if (!s.zacet) {
    if (vpisuje !== null && (vpisuje === 1 ? !s.postava1 || !s.postava2 : !s.postava2)) {
      return okvir(
        <Postava key={vpisuje} s={s} stran={vpisuje} caka={caka} napaka={napaka} onNiNaSeznamu={() => klici('IGRALEC', stranEkipe(vpisuje))}
          onPotrdi={async (mesta, par) => {
            const stran = stranEkipe(vpisuje)
            const pozicije = vpisuje === 1 ? s.mesta1 : s.mesta2
            const ok = await izvedi(() => napravaApi.postavaEkipe(l.zeton, s.idSrecanja, stran,
              pozicije.map((pozicija, i) => ({ stran, pozicija, idIgralec: mesta[i], vDvojici: par?.includes(mesta[i]) ?? false })), par))
            if (!ok) return
            nastaviVpisuje(null)
            // gostje so zadnji: postavi se razkrijeta takoj
            if (vpisuje === 2) void zacniZapisnik()
          }} />, true)
    }
    if (!s.postava2) {
      return okvir(
        <div className="zp-zastor">
          <h2>{s.ekipa1}: postava je vpisana.<b>Na vrsti: {s.ekipa2}</b></h2>
          <p>Postava domačih je skrita. Pokaže se, ko bo vpisana tudi postava gostov.</p>
          <button type="button" className="np-gumb np-gumb--glavni np-gumb--velik" onClick={() => nastaviVpisuje(2)}>
            Vpiši postavo gostov
          </button>
          <button type="button" className="np-gumb np-gumb--na-crni" onClick={() => nastaviVpisuje(1)}>
            Domači: vpišite znova
          </button>
        </div>, true)
    }
    /* Postavo je vpisal organizator ali pa odgovor po postavi gostov ni prišel. */
    return okvir(
      s.tekme.length > 0
        ? <Razkritje s={s} napis="Začnite srečanje" caka={caka} napaka={napaka} onZacni={() => void zacniZapisnik()} />
        : (
          <div className="zp-zastor">
            <h2>Obe postavi sta vpisani.</h2>
            {napaka && <p className="zp-napaka" role="alert">{napaka}</p>}
            <button type="button" className="np-gumb np-gumb--glavni np-gumb--velik" disabled={caka} onClick={() => void zacniZapisnik()}>
              Pokažite postavi
            </button>
          </div>
        ))
  }
  if (!x.zacel && x.razlicica === 0 && !s.tekme.some((t) => t.uradna)) {
    return okvir(<Razkritje s={s} napis="Začnite srečanje" caka={false} napaka={null} onZacni={z.zacni} />)
  }

  /* ---------- zapisnik in pregled ---------- */
  const manjka = manjkaTekem(s, st)
  const potrjujeta = st.potrditev1 && st.potrditev2

  /* Nedokončan, a veljaven vpis se ob skoku na drugo okence ne izgubi. */
  const shraniOdprt = () => {
    if (!pas || !('vnos' in pas)) return
    const niz = nizIzVnosa(pas.vnos)
    if (niz && konecNizaVeljaven(niz)) z.spremeni((q) => vpisiNizTekme(q, pas.id, pas.vnos.i, niz, s.nizovZaZmago, Date.now()))
  }
  const odpriNiz = (t: TekmaZapisnikaDto, i: number) => {
    if (jeZaklenjena(s, t)) return
    shraniOdprt()
    nastaviZaslon('zapisnik')
    const nizi = niziTekme(s, st, t)
    const n = Math.min(i, nizi.length)
    const prej = nizi[n]
    nastaviPas({
      id: t.id, napaka: null,
      vnos: { ...prazenVnos(n), 1: prej ? String(prej.tocke1) : '', 2: prej ? String(prej.tocke2) : '', popravek: prej !== undefined },
    })
  }
  const vpisi = () => {
    if (!pas || !('vnos' in pas)) return
    const niz = nizIzVnosa(pas.vnos)
    if (!niz) return
    if (!konecNizaVeljaven(niz)) {
      nastaviPas({ ...pas, napaka: `${niz.tocke1} : ${niz.tocke2} ni mogoč izid niza.` })
      return
    }
    const novo = vpisiNizTekme(st, pas.id, pas.vnos.i, niz, s.nizovZaZmago, Date.now())
    z.spremeni(() => novo)
    const t = s.tekme.find((q) => q.id === pas.id)!
    nastaviPas(zmagovalecIgre(s, novo, t) ? null : { id: t.id, napaka: null, vnos: prazenVnos(niziTekme(s, novo, t).length) })
  }

  if (zaslon === 'pregled' && manjka === 0) {
    return okvir(
      <>
        <List s={s} st={st} vnos={null} onNiz={odpriNiz} />
        <div className="zp-dno">
          <p role="status">
            {potrjujeta
              ? l.povezava ? <><b>Zapisnik je potrjen.</b> Pošiljam ga organizatorju …</>
                : <><b>Zapisnik je potrjen in shranjen na tablici.</b> Pošlje se sam, ko bo povezava. Strani ne zapirajte.</>
              : 'Preglejta zapisnik. Izid velja, ko ga potrdita obe ekipi. Popravek: tapni niz.'}
          </p>
          {STRANI.map((e) => {
            const dana = e === 1 ? st.potrditev1 : st.potrditev2
            return (
              <button key={e} type="button" aria-pressed={dana} disabled={potrjujeta}
                className={`np-gumb ${dana ? 'zp-potrjeno' : 'np-gumb--glavni'}`}
                onClick={() => z.spremeni((q) => (e === 1 ? { ...q, potrditev1: !dana } : { ...q, potrditev2: !dana }))}>
                {dana ? `Potrjeno: ${e === 1 ? s.ekipa1 : s.ekipa2}` : e === 1 ? 'Domači potrjujemo' : 'Gostje potrjujemo'}
              </button>
            )
          })}
        </div>
      </>)
  }

  return okvir(
    <>
      <List s={s} st={st} vnos={pas && 'vnos' in pas ? pas : null} onNiz={odpriNiz}
        onPolje={() => pas && 'vnos' in pas && nastaviPas({ ...pas, vnos: { ...pas.vnos, polje: pas.vnos.polje === 1 ? 2 : 1, svez: true } })}
        onIgralec={(t, stran) => {
          shraniOdprt()
          nastaviPas({ menjava: t.id, stran, ven: 0 })
        }} />
      <PasPodListom s={s} st={st} pas={pas} manjka={manjka} onPas={nastaviPas} onVpisi={vpisi} onPregled={() => {
        nastaviPas(null)
        nastaviZaslon('pregled')
      }} spremeni={z.spremeni} onNiNaSeznamu={(stran) => klici('IGRALEC', stranEkipe(stran))} />
    </>)
}

function Glava({ x, povezava, brezIzida, onKlic, onPriprava }: {
  x: ZapisSrecanja; povezava: boolean; brezIzida: boolean; onKlic: () => void; onPriprava: () => void
}) {
  const s = x.zapisnik
  const d = dobljeneTekme(s, x.stanje)
  return (
    <header className="zp-glava">
      <div className="zp-glava__levo" {...useDolgPritisk(onPriprava)}>
        <span className="zp-glava__mizi">{x.mizi.replaceAll(' ', '')}</span>
        <span className="np-oznaka">{s.liga}<br />{s.kolo}</span>
      </div>
      <div className="zp-glava__izid">
        <span className="zp-glava__ekipa">{s.ekipa1}</span>
        {brezIzida ? <span className="zp-glava__vez">–</span> : <strong>{d[1]} : {d[2]}</strong>}
        <span className="zp-glava__ekipa">{s.ekipa2}</span>
      </div>
      <div className="zp-glava__desno">
        <PovezavaZnacka povezava={povezava} neposlanih={jePoslanZapis(x) ? 0 : 1} kratko />
        <button type="button" className="np-gumb" onClick={onKlic}>Pokliči</button>
      </div>
    </header>
  )
}

/* Dolg pritisk na številko miz odpre Pripravo tablice (kot na zaslonu čakanja turnirja). */
function useDolgPritisk(ob: () => void) {
  const casovnik = useRef<number | null>(null)
  const ustavi = () => {
    if (casovnik.current !== null) window.clearTimeout(casovnik.current)
    casovnik.current = null
  }
  useEffect(() => ustavi, [])
  return {
    onPointerDown: () => {
      ustavi()
      casovnik.current = window.setTimeout(ob, 2000)
    },
    onPointerUp: ustavi,
    onPointerLeave: ustavi,
    onPointerCancel: ustavi,
  }
}

/* ---------- list ---------- */

function Imena({ igralci, poraz = false }: { igralci: ClanNapraveDto[]; poraz?: boolean }) {
  return (
    <span className={`zp-ime${poraz ? ' zp-ime--poraz' : ''}`}>
      {igralci.length === 1
        ? <><i>{igralci[0].ime} </i><b>{igralci[0].priimek}</b></>
        : igralci.map((i, k) => <span key={i.id}>{k > 0 && <u> / </u>}<b>{i.priimek}</b></span>)}
    </span>
  )
}

/* Vse tekme srečanja kot na papirju: vrstica na tekmo, okence na niz. */
function List({ s, st, vnos, onNiz, onPolje, onIgralec }: {
  s: ZapisnikTabliceDto
  st: ZapisSrecanja['stanje']
  vnos: { vnos: VnosListka; id: number } | null
  onNiz: (t: TekmaZapisnikaDto, i: number) => void
  onPolje?: () => void
  onIgralec?: (t: TekmaZapisnikaDto, stran: Stran) => void
}) {
  const aktivna = useRef<HTMLDivElement>(null)
  useEffect(() => {
    aktivna.current?.scrollIntoView({ block: 'nearest' })
  }, [vnos?.id])
  const nizov = Array.from({ length: s.steviloNizov }, (_, i) => i)
  const stete = steteTekme(s, st)
  const odloceno = jeOdloceno(s, st)
  return (
    <div className={`zp-list${s.tekme.length > 6 ? ' zp-list--gosto' : ''}`} style={{ '--nizov': s.steviloNizov } as React.CSSProperties}>
      <div className="zp-list__vrstica zp-list__vrstica--glava">
        <span className="zp-list__mesto" />
        <span><span className="zp-lezece">Domači</span><span className="zp-pokonci">Igralca</span></span>
        <span className="zp-lezece">Gostje</span>
        {nizov.map((i) => <span key={i} className="zp-sredina">{i + 1}<span className="zp-lezece">. niz</span></span>)}
        <span className="zp-sredina">Nizi</span>
        <span className="zp-sredina zp-lezece">Stanje</span>
      </div>
      {s.tekme.map((t) => {
        const zm = zmagovalecIgre(s, st, t)
        const ak = vnos?.id === t.id
        const zaklenjena = jeZaklenjena(s, t)
        const nizi = niziTekme(s, st, t)
        const d = izidTekme(s, st, t)
        const samo = zm !== null && nizi.length === 0
        const odlocitev = odlocitevTekme(s, t.id)
        const neSteje = odloceno && !stete.has(t.id)
        const stanje = dobljeneTekme(s, st, t.zaporedje)
        return (
          <div key={t.id} ref={ak ? aktivna : undefined}
            className={'zp-list__vrstica' + (ak ? ' zp-list__vrstica--aktivna' : '') + (neSteje ? ' zp-list__vrstica--ne' : '')}>
            <span className="zp-list__mesto">{t.dvojice ? 'Par' : t.oznaka}</span>
            {STRANI.map((stran) => (
              <button key={stran} type="button" className={`zp-igralec zp-igralec--${stran}`}
                disabled={!onIgralec || zaklenjena} onClick={() => onIgralec?.(t, stran)}
                aria-label={onIgralec && !zaklenjena ? `${priimki(igralciTekme(s, st, t, stran))}, menjava` : undefined}>
                <Imena igralci={igralciTekme(s, st, t, stran)} poraz={zm !== null && zm !== stran} />
              </button>
            ))}
            {nizov.map((i) => {
              if (ak && vnos.vnos.i === i) {
                const v = vnos.vnos
                return (
                  <button key={i} type="button" className="zp-niz zp-niz--vpis" onClick={onPolje} aria-label={`Vpis ${i + 1}. niza, na drugo polje`}>
                    <span className={v.polje === 1 ? 'zp-niz__kazalec' : ''}>{v[1] || ' '}</span>
                    <span className="zp-niz__dvopicje">:</span>
                    <span className={v.polje === 2 ? 'zp-niz__kazalec' : ''}>{v[2] || ' '}</span>
                  </button>
                )
              }
              const n = nizi[i]
              if (n) {
                const Ena = n.tocke1 > n.tocke2 ? 'b' : 'span'
                const Dva = n.tocke2 > n.tocke1 ? 'b' : 'span'
                return (
                  <button key={i} type="button" className="zp-niz" disabled={zaklenjena} onClick={() => onNiz(t, i)}
                    aria-label={`${i + 1}. niz ${n.tocke1} : ${n.tocke2}${zaklenjena ? '' : ', popravi'}`}>
                    <Ena>{n.tocke1}</Ena><span className="zp-niz__dvopicje">:</span><Dva>{n.tocke2}</Dva>
                  </button>
                )
              }
              if (zm !== null && !(samo && !zaklenjena)) return <span key={i} className="zp-niz zp-niz--zaprt" />
              const naslednji = !samo && !neSteje && nizi.length > 0 && i === nizi.length
              return (
                <button key={i} type="button" className={`zp-niz${naslednji ? ' zp-niz--naslednji' : ''}`}
                  disabled={zaklenjena || neSteje} onClick={() => onNiz(t, i)}
                  aria-label={samo ? 'Vpiši točke nizov' : `Vpiši ${Math.min(i, nizi.length) + 1}. niz`}>
                  {samo && i < d[1] + d[2] ? '–' : ''}
                </button>
              )
            })}
            <span className="zp-rezultat">
              {d[1] + d[2] > 0 && (
                <>
                  <span className={zm === 2 ? 'zp-rezultat__poraz' : ''}>{d[1]}</span>
                  <span className="zp-niz__dvopicje">:</span>
                  <span className={zm === 1 ? 'zp-rezultat__poraz' : ''}>{d[2]}</span>
                </>
              )}
              {odlocitev && <small>{odlocitev.vrsta === 'PREDAJA' ? 'predaja' : 'b. boja'}</small>}
            </span>
            <span className="zp-stanje zp-lezece">
              {neSteje ? 'se ne igra' : zm !== null ? `${stanje[1]} : ${stanje[2]}` : ''}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/* ---------- pas pod listom ---------- */

const besedaTekem = (n: number) =>
  n === 1 ? 'Manjka 1 tekma' : n === 2 ? 'Manjkata 2 tekmi' : n < 5 ? `Manjkajo ${n} tekme` : `Manjka ${n} tekem`

function PasPodListom({ s, st, pas, manjka, onPas, onVpisi, onPregled, spremeni, onNiNaSeznamu }: {
  s: ZapisnikTabliceDto
  st: ZapisSrecanja['stanje']
  pas: Pas
  manjka: number
  onPas: (p: Pas) => void
  onVpisi: () => void
  onPregled: () => void
  spremeni: ReturnType<typeof useZapisnik>['spremeni']
  onNiNaSeznamu: (stran: Stran) => void
}) {
  const zapri = <button type="button" className="np-gumb np-gumb--tiho" onClick={() => onPas(null)}>Zapri</button>
  if (!pas) {
    return (
      <div className={`zp-pas${manjka ? ' zp-pas--mir' : ''}`}>
        <div className="zp-pas__vrh">
          <span>{manjka ? 'Tapni okence niza za vpis, ime igralca za menjavo.' : 'Vse tekme so vpisane.'}</span>
          {manjka
            ? <b className="zp-pas__desno">{besedaTekem(manjka)}</b>
            : <button type="button" className="np-gumb np-gumb--glavni zp-pas__desno" onClick={onPregled}>Pregled in potrditev</button>}
        </div>
      </div>
    )
  }
  const t = s.tekme.find((q) => q.id === ('vnos' in pas ? pas.id : 'samo' in pas ? pas.samo : pas.menjava))
  if (!t) return null
  const ime = t.dvojice ? 'Dvojice' : t.oznaka

  if ('samo' in pas) {
    const n = s.nizovZaZmago
    const izidi = [...Array.from({ length: n }, (_, k) => [n, k]), ...Array.from({ length: n }, (_, k) => [n - 1 - k, n])]
    return (
      <div className="zp-pas">
        <div className="zp-pas__vrh"><span><b>{ime}:</b> samo izid v nizih, brez točk</span><span className="zp-pas__desno">{zapri}</span></div>
        <div className="zp-izbire">
          {izidi.map(([a, b]) => (
            <button key={`${a}:${b}`} type="button" className="np-gumb" onClick={() => {
              spremeni((q) => vpisiSamoIzid(q, t.id, a, b, Date.now()))
              onPas(null)
            }}>{a} : {b}</button>
          ))}
        </div>
      </div>
    )
  }

  if ('menjava' in pas) {
    const igrata = igralciTekme(s, st, t, pas.stran)
    return (
      <div className="zp-pas">
        <div className="zp-pas__vrh">
          {t.dvojice ? (
            <>
              <span><b>Menjava, dvojice:</b> kdo gre ven?</span>
              <span className="zp-pas__ven">
                {igrata.map((i, k) => (
                  <button key={i.id} type="button" className="np-gumb" aria-pressed={pas.ven === k} onClick={() => onPas({ ...pas, ven: k })}>
                    {i.ime} {i.priimek}
                  </button>
                ))}
              </span>
            </>
          ) : <span><b>Menjava, {ime}:</b> kdo igra namesto {priimki(igrata)}?</span>}
          <span className="zp-pas__desno">{zapri}</span>
        </div>
        <div className="zp-izbire">
          {t.dvojice && <span className="zp-izbire__kaj">Namesto tega igra:</span>}
          {kaderStrani(s, pas.stran).filter((c) => !igrata.some((i) => i.id === c.id)).map((c) => (
            <button key={c.id} type="button" className="np-gumb" onClick={() => {
              spremeni((q) => zamenjajIgralca(s, q, t, pas.stran, t.dvojice ? pas.ven : 0, c.id))
              if (!t.dvojice) onPas(null)
            }}>{c.ime} {c.priimek}</button>
          ))}
          <button type="button" className="np-gumb np-gumb--tiho" onClick={() => onNiNaSeznamu(pas.stran)}>Ni na seznamu</button>
        </div>
      </div>
    )
  }

  const v = pas.vnos
  const nastavi = (vnos: VnosListka) => onPas({ ...pas, vnos, napaka: null })
  const zadnji = v.popravek && v.i === niziTekme(s, st, t).length - 1
  const samo = jeSamoIzid(st, t.id)
  return (
    <div className="zp-pas">
      <div className="zp-pas__vrh">
        {pas.napaka
          ? <span className="zp-napaka" role="alert">{pas.napaka}</span>
          : <span><b>{ime}, {v.i + 1}. niz</b><span className="zp-pas__igralca">: {priimki(igralciTekme(s, st, t, 1))} – {priimki(igralciTekme(s, st, t, 2))}</span></span>}
        <span className="zp-pas__desno">
          {(zadnji || samo) && (
            <button type="button" className="np-gumb np-gumb--tiho zp-izbrisi" onClick={() => {
              spremeni((q) => izbrisiZadnjiNiz(q, t.id))
              onPas(null)
            }}>{samo ? 'Izbriši izid' : 'Izbriši niz'}</button>
          )}
          {!v.popravek && <button type="button" className="np-gumb np-gumb--tiho" onClick={() => onPas({ samo: t.id })}>Samo izid</button>}
          {zapri}
        </span>
      </div>
      <div className="zp-tipke">
        {STEVKE.map((k) => <button key={k} type="button" onClick={() => nastavi(tipka(v, k))}>{k}</button>)}
        <button type="button" aria-label="Briši" onClick={() => nastavi(brisi(v))}>⌫</button>
        <button type="button" className="zp-tipke__vpisi" disabled={nizIzVnosa(v) === null} onClick={onVpisi}>Vpiši</button>
      </div>
    </div>
  )
}

/* ---------- postava ---------- */

/* Postava ene ekipe: najprej posamični igralci po mestih, nato oba igralca za dvojice.
   Igralec je lahko v obeh skupinah, v isti skupini samo enkrat. */
function Postava({ s, stran, caka, napaka, onPotrdi, onNiNaSeznamu }: {
  s: ZapisnikTabliceDto
  stran: Stran
  caka: boolean
  napaka: string | null
  onPotrdi: (mesta: number[], par: number[] | null) => void
  onNiNaSeznamu: () => void
}) {
  const pozicije = stran === 1 ? s.mesta1 : s.mesta2
  const posamicnih = pozicije.length
  const vseh = posamicnih + (s.imaDvojice ? 2 : 0)
  const [izbrani, nastaviIzbrane] = useState<(number | null)[]>(() => Array<number | null>(vseh).fill(null))
  const [mesto, nastaviMesto] = useState<number | null>(0)
  const kader = kaderStrani(s, stran)
  const polna = izbrani.every((i) => i !== null)
  const vDvojicah = mesto !== null && mesto >= posamicnih
  const skupina = mesto === null ? [] : vDvojicah ? izbrani.slice(posamicnih) : izbrani.slice(0, posamicnih)
  const nasprotniki = stran === 1 ? 'Gostje' : 'Domači'

  const izberi = (id: number) => {
    if (mesto === null) return
    const novi = izbrani.map((x, i) => (i === mesto ? id : x))
    nastaviIzbrane(novi)
    const prazno = novi.findIndex((x) => x === null)
    nastaviMesto(prazno < 0 ? null : prazno)
  }
  const gumbMesta = (i: number, oznaka: string) => {
    const c = kader.find((k) => k.id === izbrani[i])
    return (
      <button key={i} type="button" className={`zp-mesto${mesto === i ? ' zp-mesto--zdaj' : ''}`} aria-pressed={mesto === i}
        onClick={() => nastaviMesto(i)}>
        <b>{oznaka}</b>
        {c ? <Imena igralci={[c]} /> : <span className="np-oznaka">{mesto === i ? 'Izberi igralca' : ''}</span>}
      </button>
    )
  }
  return (
    <div className="zp-postava">
      <section className="zp-postava__mesta">
        <h2><span>Postava</span>{stran === 1 ? s.ekipa1 : s.ekipa2}</h2>
        <span className="np-oznaka">Posamično</span>
        {pozicije.map((p, i) => gumbMesta(i, p))}
        {s.imaDvojice && (
          <>
            <span className="np-oznaka zp-postava__dvojice">Dvojice</span>
            {[0, 1].map((i) => gumbMesta(posamicnih + i, String(i + 1)))}
          </>
        )}
      </section>
      <section className="zp-postava__kader">
        <span className="np-oznaka">
          {mesto === null ? 'Postava je vpisana' : vDvojicah ? `Dvojice: ${mesto - posamicnih + 1}. igralec` : `Kdo igra na mestu ${pozicije[mesto]}?`}
        </span>
        <div className="zp-kader">
          {kader.map((c) => (
            <button key={c.id} type="button" className="np-gumb" disabled={mesto === null || skupina.includes(c.id)} onClick={() => izberi(c.id)}>
              <Imena igralci={[c]} />
            </button>
          ))}
        </div>
        <button type="button" className="np-gumb np-gumb--tiho" onClick={onNiNaSeznamu}>Igralca ni na seznamu</button>
        <p className="np-drobno">{nasprotniki} naj medtem ne gledajo na zaslon.</p>
      </section>
      <div className="zp-postava__konec">
        {napaka && <p className="zp-napaka" role="alert">{napaka}</p>}
        <button type="button" className="np-gumb np-gumb--glavni" disabled={!polna || caka}
          onClick={() => onPotrdi(izbrani.slice(0, posamicnih) as number[], s.imaDvojice ? (izbrani.slice(posamicnih) as number[]) : null)}>
          {stran === 1 ? 'Zakrij postavo' : 'Vpiši in pokaži obe postavi'}
        </button>
      </div>
    </div>
  )
}

function Razkritje({ s, napis, caka, napaka, onZacni }: {
  s: ZapisnikTabliceDto; napis: string; caka: boolean; napaka: string | null; onZacni: () => void
}) {
  return (
    <>
      <div className="zp-razkritje">
        {STRANI.map((e) => (
          <section key={e}>
            <h2>{e === 1 ? s.ekipa1 : s.ekipa2}</h2>
            {razkritaPostava(s, e).map((m) => (
              <div key={m.mesto ?? 'par'} className="zp-razkritje__vrstica">
                {m.mesto ? <b>{m.mesto}</b> : <span className="np-oznaka">Dvojice</span>}
                <Imena igralci={m.igralci} />
              </div>
            ))}
          </section>
        ))}
      </div>
      <div className="zp-dno zp-dno--ena">
        {napaka && <p className="zp-napaka" role="alert">{napaka}</p>}
        <p>{s.tekme[0]?.dvojice ? 'Najprej so na vrsti dvojice, potem igrata obe mizi hkrati.' : 'Igrata obe mizi hkrati.'} Tekme vpisujte v poljubnem vrstnem redu.</p>
        <button type="button" className="np-gumb np-gumb--glavni" disabled={caka} onClick={onZacni}>{napis}</button>
      </div>
    </>
  )
}

/* ---------- klic, izid, čakanje ---------- */

function OknoKlica({ onKlic, onZapri }: { onKlic: (v: VrstaKlica) => void; onZapri: () => void }) {
  return (
    <div className="np-plast">
      <div className="np-plast__okno" role="dialog" aria-label="Pokliči organizatorja">
        <p className="np-plast__naslov">Pokliči organizatorja</p>
        <p className="np-plast__besedilo">Obvestilo dobi takoj. Druge tekme lahko medtem vpisujete naprej.</p>
        <button type="button" className="np-gumb" onClick={() => onKlic('IGRALEC')}>Igralca ni na seznamu</button>
        <button type="button" className="np-gumb" onClick={() => onKlic('PREDAJA')}>Predaja ali igralca ni</button>
        <button type="button" className="np-gumb" onClick={() => onKlic('DRUGO')}>Drugo</button>
        <button type="button" className="np-gumb np-gumb--tiho" onClick={onZapri}>Nazaj v zapisnik</button>
      </div>
    </div>
  )
}

/* Izid po potrditvi ostane na zaslonu 5 minut, da ga ekipi vidita; nato ali na gumb
   pride naslednje srečanje teh miz. */
export function IzidSrecanja({ liga, zadnje: z, zamik, onNaprej }: {
  liga: NapravaLigaDto; zadnje: ZadnjeSrecanjeDto; zamik: number; onNaprej: () => void
}) {
  const ostane = Math.max(1, Math.ceil((z.koncanoObMs + IZID_MS - useZdaj(zamik)) / 60_000))
  const zap = liga.zapisnik
  /* na vrsti je že naslednje srečanje: pri zapisniku je v zapisniku, pri sodnikih v napovedi */
  const naslednje = zap ? { ekipa1: zap.ekipa1, ekipa2: zap.ekipa2 } : liga.nacin !== null ? { ekipa1: '', ekipa2: '' } : null
  return (
    <div className="zp-izid">
      <section className="zp-izid__levo">
        <span className="np-oznaka">{z.prevzeto ? 'Zapisnik nadaljuje organizator' : 'Končni izid'}</span>
        <div className="zp-izid__stevec">
          <span className={z.dobljene1 < z.dobljene2 ? 'zp-izid__poraz' : ''}>{z.dobljene1}</span>
          <span className="zp-izid__poraz"> : </span>
          <span className={z.dobljene2 < z.dobljene1 ? 'zp-izid__poraz' : ''}>{z.dobljene2}</span>
        </div>
        <h2>{z.ekipa1} <span>–</span> {z.ekipa2}</h2>
        {!z.prevzeto && <p className="zp-izid__potrjeno"><b>Vpisano ob {uraIzpis(z.koncanoObMs)}.</b> Popravi lahko samo organizator.</p>}
      </section>
      <section className="zp-izid__desno">
        {naslednje ? (
          <>
            <span className="np-oznaka">Naslednje na teh mizah</span>
            {naslednje.ekipa1 && <h3>{naslednje.ekipa1} –<br />{naslednje.ekipa2}</h3>}
            <p>Odpre se samo čez <b>{ostane} min</b>.</p>
            <button type="button" className="np-gumb np-gumb--glavni" onClick={onNaprej}>Odpri zdaj</button>
          </>
        ) : (
          <>
            <h3>Na teh mizah ni več srečanj.</h3>
            <p>Tablico pusti na mizi, organizator jo pobere.</p>
          </>
        )}
      </section>
    </div>
  )
}

function Cakanje({ mizi, naslov, l, children }: { mizi: string; naslov: string; l: LastnostiZapisnika; children: ReactNode }) {
  return (
    <div className="zp-izid">
      <section className="zp-izid__levo" {...useDolgPritisk(l.onPriprava)}>
        <span className="np-oznaka">{l.stanje?.imeTurnirja ?? 'Ligaški večer'} · mizi</span>
        <div className="zp-izid__stevec zp-izid__stevec--mizi">{mizi}</div>
        <PovezavaZnacka povezava={l.povezava} neposlanih={0} />
      </section>
      <section className="zp-izid__desno">
        <h3>{naslov}</h3>
        {children}
        {!l.povezava && <p className="np-caka__opozorilo">Ni povezave s strežnikom. Preveri Wi-Fi ali mobilne podatke.</p>}
        <button type="button" className="np-gumb np-gumb--tiho" onClick={l.onPriprava}>Priprava tablice</button>
      </section>
    </div>
  )
}

/* Strežnik vpisa ni sprejel in srečanje ni več na vrsti (npr. prevzel ga je organizator):
   izidi ostanejo na zaslonu, da jih organizator prepiše. */
function ZavrnjenZapisnik({ x, onZapri }: { x: ZapisSrecanja; onZapri: () => void }) {
  return (
    <div className="zp">
      <div className="zp-klic" role="alert">
        <span>{x.zavrnjeno} Zadnji vpisi niso na strežniku: pokaži jih organizatorju.</span>
      </div>
      <List s={x.zapisnik} st={x.stanje} vnos={null} onNiz={() => {}} />
      <div className="zp-dno zp-dno--ena">
        <p>{x.zapisnik.ekipa1} – {x.zapisnik.ekipa2}, mizi {x.mizi}</p>
        <button type="button" className="np-gumb" onClick={onZapri}>Organizator je prepisal, zapri</button>
      </div>
    </div>
  )
}
