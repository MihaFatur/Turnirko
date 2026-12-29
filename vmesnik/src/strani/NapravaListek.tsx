/* Naprava mize: zaslon »Listek« (predlog 3a, predaja design_handoff_naprava_listek,
   lastnik 8. 12. 2026). Zaslon je narejen po papirnatem sodniškem listku: vsak niz je
   vrstica, igralec 1 (A) levo, 2 (B) desno, kot stojita za mizo. Ves čas so vidni imena,
   klubi, točke vseh nizov, dobljeni nizi, time-outa in kartoni; med fazami tekme se
   menja samo »oder« ob listku (pokončno pod njim, ležeče desno).

   Sodnik sam natipka točke obeh igralcev v polji niza (pomozno/naprava.ts: tipka,
   brisi, naprej). »Konec N. niza« takoj zažene odmor in odpre vpis; potrjen niz zapre
   odmor. Že vpisan niz se popravi s tapom nanj. Kartoni se vklapljajo z dotikom, brez
   kazni v točkah (sodnik jih upošteva v izidu, ki ga natipka).

   Vpis, meni »Več«, predaja in čas konca so lokalno stanje zaslona: komponenta je
   ključena s tekmo, zato se ob novi tekmi začne znova. V potek (in na strežnik) gre
   vse drugo prek `spremeni`.

   Štetje točk (nacin TOCKE) ta zaslon ne riše: NapravaStran tedaj pokaže zaslon štetja.

   Pokončno (telefon in pokončna tablica, lastnik 13. 12. 2026) je pod listkom »oder«
   (ležeče je isti oder v desnem stolpcu, zgradba je ista, razlikuje se samo CSS), ki
   pokaže eno stvar faze na sredini: pred tekmo prvi servis z digitalnim žrebom, med
   ogrevanjem in time-outom veliko uro, med igro »N. niz se igra« s serviserjem niza, med
   vpisom tipkovnico 3 × 4, po koncu izid (predajo z besedo) in neobvezno potrditev
   obeh igralcev. Žreb in potrditvi sta lokalno stanje zaslona; servis gre v potek
   (servisPrvi), ker ga strežnik že hrani. Žreb je po ogrevanju, ob začetku 1. niza.

   Na koncu datoteke so deli, skupni s štetjem točk (NapravaStran): PrviServis z žrebom,
   IzbiraServisa, PotrditevIgralcev in KartoniIgralca (kartona ob imenu). */
import { Fragment, useEffect, useReducer, useRef, useState, type CSSProperties } from 'react'

import type { PotekDto, SrecanjeNapraveDto, TekmaNapraveDto } from '../api/tipi'
import { ostane, piskni, useOddajaPoPremoru, useTik } from '../pomozno/casovnikNaprave'
import {
  STRANI,
  brisi,
  cakaOdlocitev,
  dobljeni,
  druga,
  igralecPrisel,
  javiNiPrisel,
  javljenNiPrisel,
  konecNizaVeljaven,
  mmss,
  naDobljeneNize,
  naprej,
  nastaviRdeci,
  nastaviRumeni,
  nastaviServisNiza,
  nizIzVnosa,
  odpriOdmor,
  organizatorPrisel,
  pokliciOrganizatorja,
  prazenVnos,
  prekliciOrganizatorja,
  preklopiRdeci,
  priimek,
  rdeci,
  rumeni,
  seVednoNiPrisel,
  servisNiza,
  timeout,
  timeoutNiz,
  tipka,
  vpisiNiz,
  vzemiTimeout,
  zacni,
  zacniOgrevanje,
  zmagovalecTekme,
  type Kartoni,
  type Stran,
  type VnosListka,
} from '../pomozno/naprava'

export interface StanjePovezave {
  /* tablica: »Shranjeno«, »Pošiljam …«, »Brez povezave · shranjeno na napravi« */
  besedilo: string
  /* telefon: kratko, samo ko ni »Shranjeno« (nadomesti kategorijo) */
  kratko: string | null
  napaka: boolean
}

type Faza = 'pred' | 'ogrevanje' | 'igra' | 'timeout' | 'odmor' | 'konec'

const STEVKE = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

/* Digitalni žreb: imeni se izmenjujeta toliko časa, nato obstane izid. Ura animacije je
   performance.now(), ker harness posnetkov zamrzne Date.now(). */
const ZREB_MS = 1100
const ZREB_KORAK_MS = 90

/* Pošten met kovanca (1 = levi, 2 = desni igralec). */
const met = (): Stran => ((crypto.getRandomValues(new Uint8Array(1))[0] & 1) === 0 ? 1 : 2)

interface Gumb {
  besedilo: string
  klik: (() => void) | null
  napaka?: boolean
}

export function Listek({ miza, t, p, srecanje, povezava, spremeni, koncaj, onNacin }: {
  miza: number
  t: TekmaNapraveDto
  p: PotekDto
  srecanje: SrecanjeNapraveDto | null
  povezava: StanjePovezave
  spremeni: (f: (p: PotekDto) => PotekDto) => void
  koncaj: (vrsta: 'IGRANO' | 'PREDAJA', predal: Stran | null) => void
  /* izbira načina vpisa v meniju Več (tablica si jo zapomni za naslednje tekme) */
  onNacin: (n: PotekDto['nacin']) => void
}) {
  const [vpis, nastaviVpis] = useState<VnosListka | null>(null)
  const [meni, nastaviMeni] = useState(false)
  const [predaja, nastaviPredajo] = useState<Stran | null>(null)

  const zaZmago = t.nizovZaZmago
  const nizov = t.steviloNizov
  const odigranih = p.nizi.length
  const st = odigranih + 1
  const c = p.casovnik
  const np = p.niPrisel
  /* »Ni prišel« (V84): posamična tekma gre skozi ponovni klic in odločitev organizatorja;
     tekma srečanja ostane pri enem javljanju (organizator jo uredi v zapisniku srečanja). */
  const npKoraki = np !== null && !t.idIgre
  const npOdlocitev = npKoraki && cakaOdlocitev(p, t.ponovniKlici ?? 0)
  /* Sodnik čaka organizatorja (lastnik 22. 12. 2026): listek med tem miruje, začeti vpis
     niza (v) in časovnik ostaneta za po klicu. */
  const org = np === null ? p.organizatorOb ?? null : null
  const caka = np !== null || org !== null
  const zm: Stran | null = predaja ? druga(predaja) : zmagovalecTekme(p.nizi, zaZmago)

  /* Ura tekme se ustavi ob koncu (odločen zadnji niz ali predaja) in teče naprej, če
     popravek ali »Ni predaje« tekmo vrne v igro. */
  const [konecOb, nastaviKonecOb] = useState<number | null>(() => (zm ? Date.now() : null))
  if (zm && konecOb === null) nastaviKonecOb(Date.now())
  if (!zm && konecOb !== null) nastaviKonecOb(null)

  /* Sekunde štejejo od tistega, na kar sodnik gleda: časovnik, čakanje, sicer ura tekme. */
  useTik(c !== null || (p.zacetekOb !== null && !zm) || (np !== null && p.niPriselOb != null) || org !== null,
    c?.zacetekOb ?? (np !== null ? p.niPriselOb : null) ?? org ?? p.zacetekOb ?? 0)
  const zdaj = Date.now()
  /* koliko časa sodnik že čaka na igralca (od zadnjega javljanja) */
  const cakaS = np && p.niPriselOb != null ? Math.max(0, Math.floor((zdaj - p.niPriselOb) / 1000)) : null
  const preostanek = ostane(c, zdaj)
  const potekel = c !== null && preostanek <= 0

  /* Ob izteku časovnika zvok in vibracija, enkrat na časovnik. */
  const piskal = useRef<number | null>(null)
  useEffect(() => {
    if (potekel && c && piskal.current !== c.zacetekOb) {
      piskal.current = c.zacetekOb
      piskni()
    }
  }, [potekel, c])

  /* Odmor teče samo med vpisom niza: če ga ni v lokalnem stanju (stran znova odprta med
     odmorom), je vpis prazen. */
  const v: VnosListka | null = vpis
    ?? (c?.vrsta === 'ODMOR' && !zm && !np && odigranih < nizov ? prazenVnos(odigranih) : null)
  const pop = v?.popravek === true

  const faza: Faza = zm ? 'konec'
    : c?.vrsta === 'OGREVANJE' ? 'ogrevanje'
    : p.zacetekOb === null && odigranih === 0 ? 'pred'
    : c && c.vrsta !== 'ODMOR' ? 'timeout'
    : v && !pop ? 'odmor'
    : 'igra'

  const lahkoPopravi = !caka && (faza === 'igra' || faza === 'konec') && (!v || pop)
  const vIgri = !caka && (faza === 'igra' || faza === 'timeout') && (!v || pop) && odigranih < nizov
  const tekoci = v ? v.i : vIgri ? odigranih : -1

  const vnosNiz = v ? nizIzVnosa(v) : null
  const veljaven = vnosNiz !== null && konecNizaVeljaven(vnosNiz)
  const zmPoVpisu = v && vnosNiz && veljaven ? zmagovalecTekme(vpisiNiz(p, v.i, vnosNiz, zaZmago).nizi, zaZmago) : null

  /* Servis: oznaka pri nizih do tistega, ki se igra (ali vpisuje); naprej je ne kažemo. */
  const zadnjiNizServisa = v ? Math.max(v.i, odigranih) : zm ? odigranih - 1 : odigranih
  const izberiServis = (niz: number, s: Stran) => spremeni((x) => nastaviServisNiza(x, niz, s))

  /* Potrditev igralcev velja samo za izid, ki sta ga videla: ob vsaki spremembi izida
     (popravek, »Ni predaje«) se izbriše (PotrditevIgralcev). */
  const lahkoOdda = useOddajaPoPremoru(faza === 'konec' && !v)
  const izid = zm ? `${zm}/${predaja ?? 0}/${p.nizi.map((n) => `${n.tocke1}:${n.tocke2}`).join(',')}` : ''

  /* ---------- dejanja ---------- */

  const koncajNiz = (polje: Stran = 1) => {
    spremeni((x) => odpriOdmor(x, Date.now()))
    nastaviVpis(prazenVnos(odigranih, polje))
  }
  const odpriPopravek = (i: number, polje: Stran) => {
    const n = p.nizi[i]
    nastaviVpis({ i, 1: String(n.tocke1), 2: String(n.tocke2), polje, svez: true, popravek: true })
  }
  const potrdi = () => {
    if (!v || !vnosNiz || !veljaven) return
    spremeni((x) => vpisiNiz(x, v.i, vnosNiz, zaZmago))
    nastaviVpis(null)
  }
  const zapriCasovnik = () => spremeni((x) => (x.casovnik ? { ...x, casovnik: null } : x))

  /* ---------- listek ---------- */

  const celica = (i: number, x: Stran) => {
    const n = p.nizi[i]
    if (v && v.i === i) {
      return {
        besedilo: v[x],
        razred: `np-l__tocke--vpis${v.polje === x ? ' np-l__tocke--aktivno' : ''}`,
        klik: caka ? null : () => nastaviVpis({ ...v, polje: x, svez: true }),
      }
    }
    if (n) {
      const dobil = (x === 1 ? n.tocke1 > n.tocke2 : n.tocke2 > n.tocke1)
      return {
        besedilo: String(x === 1 ? n.tocke1 : n.tocke2),
        razred: dobil ? 'np-l__tocke--dobljen' : 'np-l__tocke--izgubljen',
        klik: lahkoPopravi ? () => odpriPopravek(i, x) : null,
      }
    }
    if (i === odigranih && vIgri) {
      return { besedilo: '', razred: 'np-l__tocke--v-igri', klik: faza === 'igra' && !v ? () => koncajNiz(x) : null }
    }
    return { besedilo: '', razred: '', klik: null }
  }

  const d = dobljeni(p.nizi)

  /* ---------- ura in gumbi desnega stolpca ---------- */

  const oznaka = c
    ? c.vrsta === 'OGREVANJE' ? 'Ogrevanje'
      : c.vrsta === 'ODMOR' ? 'Odmor'
      : `Time-out · ${priimek(t, c.vrsta === 'TIMEOUT_1' ? 1 : 2)}`
    : np ? (npOdlocitev ? 'Organizator odloča' : `Ni prišel · ${priimek(t, np)}`)
    : pop && v ? `Popravek ${v.i + 1}. niza`
    : faza === 'pred' ? 'Pred tekmo'
    : faza === 'igra' ? `${st}. niz v igri`
    : faza === 'konec' ? (predaja ? `Predaja · ${priimek(t, predaja)}` : 'Konec tekme')
    : ''
  const npBesedilo = !np ? ''
    : povezava.napaka ? 'Ni povezave: organizator tega še ne vidi. Pojdi ponj.'
    : !npKoraki ? 'Organizator je obveščen. Počakaj na njegovo odločitev.'
    : npOdlocitev ? `${priimek(t, np)} ni prišel niti po klicu. Počakaj na odločitev organizatorja.`
    : javljenNiPrisel(p) > 1 ? 'Organizator ga je poklical še enkrat. Počakaj, da pride.'
    : 'Organizator ga pokliče še enkrat. Počakaj, da pride.'
  const ura = c ? { cas: mmss(preostanek), delez: `${((100 * preostanek) / c.trajanje).toFixed(1)}%` } : null

  const izidVnosa = v ? `${v[1]} : ${v[2]} ni veljaven izid` : ''
  const neveljaven = (niz: number): Gumb =>
    vnosNiz ? { besedilo: izidVnosa, klik: null, napaka: true } : { besedilo: `Vpiši izid ${niz}. niza`, klik: null }
  let glavni: Gumb
  let drugotni: Gumb | null = null
  if (np) {
    glavni = {
      besedilo: !npKoraki ? 'Igralec je prišel' : `${priimek(t, np)} je ${npOdlocitev ? 'vendarle ' : ''}prišel`,
      klik: () => spremeni(igralecPrisel),
    }
    if (npKoraki && !npOdlocitev) {
      drugotni = { besedilo: 'Še vedno ni prišel', klik: () => spremeni((x) => seVednoNiPrisel(x, Date.now())) }
    }
  } else if (org !== null) {
    glavni = { besedilo: 'Organizator je prišel', klik: () => spremeni(organizatorPrisel) }
    drugotni = { besedilo: 'Prekliči klic', klik: () => spremeni(prekliciOrganizatorja) }
  } else if (faza === 'pred') {
    glavni = { besedilo: 'Začni 1. niz', klik: () => spremeni((x) => zacni(x, Date.now())) }
    drugotni = { besedilo: 'Ogrevanje · 2:00', klik: () => spremeni((x) => zacniOgrevanje(x, Date.now())) }
  } else if (faza === 'ogrevanje') {
    glavni = { besedilo: 'Začni 1. niz', klik: zapriCasovnik }
  } else if (pop && v) {
    glavni = veljaven ? { besedilo: 'Shrani popravek', klik: potrdi } : neveljaven(v.i + 1)
    drugotni = { besedilo: 'Prekliči', klik: () => nastaviVpis(null) }
  } else if (faza === 'igra') {
    glavni = { besedilo: `Konec ${st}. niza`, klik: () => koncajNiz() }
  } else if (faza === 'timeout') {
    glavni = { besedilo: `Nadaljuj ${st}. niz`, klik: zapriCasovnik }
  } else if (faza === 'odmor') {
    glavni = veljaven
      ? { besedilo: zmPoVpisu ? 'Vpiši in končaj tekmo' : `Vpiši in začni ${st + 1}. niz`, klik: potrdi }
      : neveljaven(st)
    drugotni = {
      besedilo: 'Nazaj v niz',
      klik: () => {
        zapriCasovnik()
        nastaviVpis(null)
      },
    }
  } else {
    glavni = {
      besedilo: 'Podpiši in oddaj',
      klik: lahkoOdda ? () => koncaj(predaja ? 'PREDAJA' : 'IGRANO', predaja) : null,
    }
    drugotni = predaja
      ? { besedilo: 'Ni predaje', klik: () => nastaviPredajo(null) }
      : { besedilo: 'Popravi', klik: () => odpriPopravek(odigranih - 1, 1) }
  }

  const lahkoVec = faza !== 'konec' && !caka
  const tipkaj = v ? (n: string) => nastaviVpis(tipka(v, n)) : null
  const tipkovnicaRazred = `np-l__tipke${v ? ' np-l__tipke--aktivne' : ''}`

  /* ---------- glava ---------- */

  /* Pokončno sta v glavi dve vrsti: kategorija z delom (skupina in kolo ali krog izločanja)
     in število nizov; pri srečanju izid srečanja, pod njim del in nizi. */
  const nizovZaZmago = naDobljeneNize(zaZmago)
  const izidSrecanja = srecanje && (
    <span className="np-l__kat-srecanje">
      {srecanje.ekipa1} <strong>{srecanje.dobljene1} : {srecanje.dobljene2}</strong> {srecanje.ekipa2}
    </span>
  )
  const kategorija = (
    <>
      <span className="np-l__samo-tablica">
        {srecanje ? <>{izidSrecanja}{` · ${t.del}`}</> : `${t.kategorija} · ${t.del}`}
      </span>
      <span className="np-l__samo-telefon np-l__kat-vrstice">
        <span className="np-l__kat-vrsta">{srecanje ? izidSrecanja : `${t.kategorija} · ${t.del}`}</span>
        <span className="np-l__kat-vrsta np-l__kat-nizi">{srecanje ? `${t.del} · ${nizovZaZmago}` : nizovZaZmago}</span>
      </span>
    </>
  )
  const casTekme = p.zacetekOb !== null ? mmss(Math.floor(((konecOb ?? zdaj) - p.zacetekOb) / 1000)) : '0:00'

  const ime = (s: Stran) => {
    const i = s === 1 ? t.igralec1 : t.igralec2
    return (
      <div className={`np-l__igralec np-l__igralec--${s}`}>
        <span className="np-l__ime">
          {i.ime && <span className="np-l__ime-ime">{i.ime}</span>}{i.ime && ' '}{i.priimek.toUpperCase()}
          <KartoniIgralca p={p} s={s} />
        </span>
        {i.klub && <span className="np-l__oz np-l__klub">{i.klub}</span>}
        {zm === s && <span className="np-l__zmagovalec">Zmagovalec</span>}
      </div>
    )
  }

  const nizi = (s: Stran) => (
    <div className={`np-l__nizi${zm === s ? ' np-l__nizi--zmaga' : zm ? ' np-l__nizi--poraz' : ''}`}>
      {d[s]}
      {predaja === s && <span className="np-l__predal">Predaja</span>}
    </div>
  )

  const kazni = (s: Stran) => {
    const tece = c !== null && c.vrsta === (s === 1 ? 'TIMEOUT_1' : 'TIMEOUT_2')
    const vzet = timeout(p, s)
    const naVoljo = !vzet && faza === 'igra' && !v && !caka
    const niz = timeoutNiz(p, s)
    const r = rdeci(p, s)
    const karton = (barva: 'rumen' | 'rdec', dan: boolean, opis: string, klik: () => void, n?: 1 | 2) => (
      <button type="button" className={`np-l__karton np-l__karton--${barva}${dan ? ' np-l__karton--dan' : ''}`}
        aria-pressed={dan} aria-label={`${opis}: ${priimek(t, s)}`} onClick={klik}>
        <span className="np-l__karton-barva" />
        {n && <span className="np-l__karton-st">+{n}</span>}
      </button>
    )
    return (
      <div className="np-l__kazni">
        <button type="button" disabled={!naVoljo}
          className={`np-l__t${tece ? ' np-l__t--tece' : vzet ? ' np-l__t--porabljen' : naVoljo ? ' np-l__t--na-voljo' : ''}`}
          aria-label={`Time-out: ${priimek(t, s)}`}
          onClick={() => spremeni((x) => vzemiTimeout(x, s, Date.now()))}>
          <span className="np-l__t-crka">{tece && ura ? ura.cas : 'T'}</span>
          <span className="np-l__t-pod">{tece ? 'teče' : vzet ? (niz ? `${niz}. niz` : '—') : '1:00'}</span>
        </button>
        {karton('rumen', rumeni(p, s), 'Rumeni karton', () => spremeni((x) => nastaviRumeni(x, s, !rumeni(x, s))))}
        {karton('rdec', r >= 1, 'Rdeči karton +1', () => spremeni((x) => nastaviRdeci(x, s, preklopiRdeci(rdeci(x, s), 1))), 1)}
        {karton('rdec', r >= 2, 'Rdeči karton +2', () => spremeni((x) => nastaviRdeci(x, s, preklopiRdeci(rdeci(x, s), 2))), 2)}
      </div>
    )
  }

  const gumbGlavni = (
    <button type="button" disabled={!glavni.klik}
      className={`np-l__gumb np-l__gumb--glavni${glavni.napaka ? ' np-l__gumb--napaka' : ''}`}
      onClick={glavni.klik ?? undefined}>
      {glavni.besedilo}
    </button>
  )
  const gumbDrugotni = drugotni && (
    <button type="button" className="np-l__gumb" onClick={drugotni.klik ?? undefined}>{drugotni.besedilo}</button>
  )
  const pripis = <span className="np-l__pripis">{potekel ? 'Čas je potekel' : ''}</span>
  const razredUre = potekel ? ' np-l__potekel' : ''
  const tipkaBrisi = (
    <button type="button" className="np-l__tipka np-l__tipka--brisi" title="Briši" disabled={!v}
      onClick={() => v && nastaviVpis(brisi(v))}>⌫</button>
  )
  const tipkaNaprej = (
    <button type="button" className="np-l__tipka np-l__tipka--naprej" title="Na drugo polje" disabled={!v}
      onClick={() => v && nastaviVpis(naprej(v))}>→</button>
  )
  const stevka = (n: string) => (
    <button key={n} type="button" className="np-l__tipka" disabled={!tipkaj} onClick={() => tipkaj?.(n)}>{n}</button>
  )

  /* ---------- pokončno: oder pod listkom ---------- */

  const izbiraServisa = (niz: number) => (
    <IzbiraServisa t={t} izbran={servisNiza(p, niz)} izberi={(s) => izberiServis(niz, s)} />
  )

  const velikaUra = ura && c && (
    <div className="np-l__velika-ura">
      <span className="np-l__oder-oz">{oznaka}</span>
      <span className={`np-l__velika-ura-cas${razredUre}`}>{ura.cas}</span>
      <div className="np-l__trak np-l__trak--velik">
        <div className={`np-l__trak-polnilo${razredUre}`} style={{ width: ura.delez }} />
      </div>
      {pripis}
    </div>
  )

  const svNiza = servisNiza(p, odigranih)
  const vIgriOder = (
    <div className="np-l__v-igri">
      <span className="np-l__v-igri-naslov">{st}. niz se igra</span>
      {svNiza ? (
        <div className="np-l__servis-vrsta">
          <span className="np-l__servis-oznaka">
            <span className="np-l__servis-gumb-znak" />
            Servis začne <strong>{priimek(t, svNiza)}</strong>
          </span>
          <button type="button" className="np-l__mali-gumb" onClick={() => izberiServis(odigranih, druga(svNiza))}>
            Zamenjaj
          </button>
        </div>
      ) : (
        <>
          <span className="np-l__oder-oz">Kdo začne {st}. niz s servisom?</span>
          {izbiraServisa(odigranih)}
        </>
      )}
    </div>
  )

  /* Konec: izid z besedo (predaja ni le tiho končana tekma) in neobvezna potrditev
     obeh igralcev; sodnik sme oddati tudi brez nje. */
  const konecOder = zm && (
    <div className="np-l__konec">
      <span className={`np-l__oder-oz${predaja ? ' np-l__oder-oz--predaja' : ''}`}>
        {predaja ? 'Predaja' : 'Konec tekme'}
      </span>
      <span className="np-l__konec-naslov">
        {predaja ? `${priimek(t, predaja)} preda tekmo` : `Zmaga ${priimek(t, zm)}`}
      </span>
      <span className="np-l__konec-pod">
        {predaja
          ? `Zmaga ${priimek(t, zm)} · v nizih ob predaji ${d[1]} : ${d[2]}`
          : `Izid v nizih ${d[1]} : ${d[2]}`}
      </span>
      <PotrditevIgralcev t={t} izid={izid} />
    </div>
  )

  /* Žreb za servis je PO ogrevanju (lastnik 13. 12. 2026: igralca se najprej ogrejeta):
     pred tekmo je samo napotek, prvi servis z žrebom se pokaže, ko se 1. niz začne. */
  const predOder = (
    <div className="np-l__pred">
      <span className="np-l__oder-oz">Pred tekmo</span>
      <span className="np-l__pred-besedilo">Najprej ogrevanje, nato žreb za prvi servis.</span>
    </div>
  )

  const oder = org !== null ? <UraOrganizatorja ob={org} brezPovezave={povezava.napaka} />
    : faza === 'pred' ? predOder
    : faza === 'ogrevanje' || faza === 'timeout' ? velikaUra
    : faza === 'konec' ? konecOder
    : faza === 'igra' && !p.servisPrvi && odigranih === 0
      ? <PrviServis t={t} izbran={null} izberi={(s) => izberiServis(0, s)} />
    : faza === 'igra' ? vIgriOder
    : null

  return (
    <div className={`np-l${v && !caka ? ' np-l--vpis' : ''}`} style={{ '--np-nizov': nizov } as CSSProperties}>
      <header className={`np-l__glava${povezava.kratko ? ' np-l__glava--opozorilo' : ''}`}>
        <div className="np-l__miza">
          <span className="np-l__oz">Miza</span>
          <span className="np-l__miza-st">{miza}</span>
        </div>
        <span className="np-l__oz np-l__kat">{kategorija}</span>
        <span className={`np-l__oz np-l__stanje${povezava.napaka ? ' np-l__stanje--ne' : ''}`} role="status">
          {povezava.besedilo}
        </span>
        {povezava.kratko && (
          <span className={`np-l__stanje-tel${povezava.napaka ? ' np-l__stanje--ne' : ''}`}>{povezava.kratko}</span>
        )}
        <div className="np-l__cas-tekme">
          <span className="np-l__oz">Čas tekme</span>
          <span className={`np-l__cas${p.zacetekOb === null ? ' np-l__cas--stoji' : ''}`}>{casTekme}</span>
        </div>
        <button type="button" className="np-l__vec" disabled={!lahkoVec} onClick={() => nastaviMeni(true)}>Več</button>
      </header>

      <div className="np-l__telo">
        <div className="np-l__list">
          {ime(1)}
          <div className="np-l__crta" />
          {ime(2)}

          {Array.from({ length: nizov }, (_, i) => {
            const a = celica(i, 1)
            const b = celica(i, 2)
            const sv = i <= zadnjiNizServisa ? servisNiza(p, i) : null
            const znak = (s: Stran) => sv === s && <span className={`np-l__servis np-l__servis--${s}`} />
            const opis = (s: Stran) => `${i + 1}. niz, ${priimek(t, s)}${sv === s ? ', prvi servis' : ''}`
            return (
              <Fragment key={i}>
                <button type="button" className={`np-l__tocke ${a.razred}`} disabled={!a.klik} onClick={a.klik ?? undefined}
                  aria-label={opis(1)}>{a.besedilo}{znak(1)}</button>
                <div className={`np-l__niz${i === tekoci ? ' np-l__niz--tece' : ''}`}>
                  <span className="np-l__samo-tablica">{`${i + 1}. niz`}</span>
                  <span className="np-l__samo-telefon">{i + 1}</span>
                </div>
                <button type="button" className={`np-l__tocke ${b.razred}`} disabled={!b.klik} onClick={b.klik ?? undefined}
                  aria-label={opis(2)}>{b.besedilo}{znak(2)}</button>
              </Fragment>
            )
          })}

          {nizi(1)}
          <div className="np-l__nizi-oznaka">Nizi</div>
          {nizi(2)}

          {kazni(1)}
          <div className="np-l__kazni-sredina">
            <span>Time-out</span>
            <span>Kartoni</span>
          </div>
          {kazni(2)}
        </div>

        {/* Pokončno pod listkom, ležeče desno od njega (lastnik 13. 12. 2026: ležeče je
            pokončna, razdeljena na dva stolpca; prejšnji stalni desni stolpec s tipkovnico je
            šel pod rob zaslona). Med vpisom in pri »ni prišel« vrstica z oznako in uro (vpis
            še s servisom niza in tipkovnico 3 × 4), sicer oder faze na sredini; gumba spodaj
            v vrsti. */}
        <div className="np-l__dejanje">
          {np || (v && org === null) ? (
            <>
              <div className="np-l__dejanje-vrh">
                <div className="np-l__dejanje-oznake">
                  <span className="np-l__oz">{oznaka}</span>
                  {np ? <span className="np-l__caka">{npBesedilo}</span> : pripis}
                </div>
                {ura && <span className={`np-l__dejanje-cas${razredUre}`}>{ura.cas}</span>}
                {np && cakaS !== null && <span className="np-l__dejanje-cas np-l__ura-cas--caka">{mmss(cakaS)}</span>}
              </div>
              {ura && <div className="np-l__trak"><div className={`np-l__trak-polnilo${razredUre}`} style={{ width: ura.delez }} /></div>}
              {v && (
                <div className="np-l__servis-vpis">
                  <span className="np-l__oz">Servis {v.i + 1}. niza</span>
                  {izbiraServisa(v.i)}
                </div>
              )}
              {v && (
                <div className={`${tipkovnicaRazred} np-l__tipke--telefon`}>
                  {STEVKE.map(stevka)}
                  {tipkaBrisi}
                  {stevka('0')}
                  {tipkaNaprej}
                </div>
              )}
            </>
          ) : (
            <div className="np-l__oder">{oder}</div>
          )}
          <div className="np-l__gumbi">
            {gumbDrugotni}
            {gumbGlavni}
          </div>
        </div>
      </div>

      {meni && (
        <div className="np-l__meni" onClick={() => nastaviMeni(false)}>
          <div className="np-l__meni-okno" role="dialog" aria-modal="true" aria-label="Več"
            onClick={(e) => e.stopPropagation()}>
            <div className="np-l__meni-sklop">
              <span className="np-l__oz">Predaja · kdo odstopi</span>
              <div className="np-l__meni-izbira">
                {STRANI.map((s) => (
                  <button key={s} type="button" className="np-l__meni-gumb" onClick={() => {
                    nastaviPredajo(s)
                    nastaviVpis(null)
                    nastaviMeni(false)
                    zapriCasovnik()
                  }}>
                    {priimek(t, s)}
                  </button>
                ))}
              </div>
            </div>
            <div className="np-l__meni-sklop">
              <span className="np-l__oz">Igralec ni prišel · kdo</span>
              <div className="np-l__meni-izbira">
                {STRANI.map((s) => (
                  <button key={s} type="button" className="np-l__meni-gumb" onClick={() => {
                    spremeni((x) => javiNiPrisel(x, s, Date.now()))
                    nastaviVpis(null)
                    nastaviMeni(false)
                  }}>
                    {priimek(t, s)}
                  </button>
                ))}
              </div>
            </div>
            <div className="np-l__meni-sklop">
              <span className="np-l__oz">Pomoč</span>
              <button type="button" className="np-l__meni-gumb" onClick={() => {
                spremeni((x) => pokliciOrganizatorja(x, Date.now()))
                nastaviMeni(false)
              }}>
                Pokliči organizatorja
              </button>
            </div>
            <div className="np-l__meni-sklop">
              <span className="np-l__oz">Način vpisa</span>
              <div className="np-l__meni-izbira">
                {(['NIZ', 'TOCKE'] as const).map((n) => (
                  <button key={n} type="button" aria-pressed={p.nacin === n}
                    className={`np-l__meni-gumb${p.nacin === n ? ' np-l__meni-gumb--izbran' : ''}`}
                    onClick={() => {
                      onNacin(n)
                      nastaviMeni(false)
                    }}>
                    {n === 'NIZ' ? 'Vpis niza' : 'Štetje točk'}
                  </button>
                ))}
              </div>
            </div>
            <button type="button" className="np-l__meni-preklici" onClick={() => nastaviMeni(false)}>Prekliči</button>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------- deli, skupni s štetjem točk ---------- */

/* Zaslon »Čakam na organizatorja« (lastnik 22. 12. 2026): velika ura šteje, koliko časa
   sodnik že čaka. Brez povezave klic čaka na napravi, zato mora sodnik izvedeti, da ga
   organizator še ne vidi. */
export function UraOrganizatorja({ ob, brezPovezave }: { ob: number; brezPovezave: boolean }) {
  useTik(true, ob)
  return (
    <div className="np-l__velika-ura" role="timer">
      <span className="np-l__oder-oz">Čakam na organizatorja</span>
      <span className="np-l__velika-ura-cas">{mmss(Math.max(0, Math.floor((Date.now() - ob) / 1000)))}</span>
      <span className={`np-l__klic-opis${brezPovezave ? ' np-l__klic-opis--ne' : ''}`}>
        {brezPovezave
          ? 'Ni povezave: organizator klica še ne vidi. Pojdi ponj.'
          : 'Organizator je dobil klic. Počakaj pri mizi.'}
      </span>
    </div>
  )
}

/* Gumba za izbiro serviserja; modri kvadratek je isti kot oznaka servisa na listku. */
export function IzbiraServisa({ t, izbran, izberi }: {
  t: TekmaNapraveDto
  izbran: Stran | null
  izberi: (s: Stran) => void
}) {
  return (
    <div className="np-l__servis-izbira">
      {STRANI.map((s) => (
        <button key={s} type="button" aria-pressed={izbran === s}
          className={`np-l__servis-gumb${izbran === s ? ' np-l__servis-gumb--izbran' : ''}`}
          onClick={() => izberi(s)}>
          <span className="np-l__servis-gumb-znak" />
          {priimek(t, s)}
        </button>
      ))}
    </div>
  )
}

/* Prvi servis z digitalnim žrebom. Po ITTF 2.13.1 žreb ne določi serviserja, ampak kdo
   izbira (servis, sprejem ali stran mize); sodnik nato tapne, kdo servira. Žreb je
   lokalno stanje: v potek gre samo izbrani serviser. Med vrtenjem se imeni izmenjujeta
   (ura je performance.now(), ker harness posnetkov zamrzne Date.now()). */
export function PrviServis({ t, izbran, izberi }: {
  t: TekmaNapraveDto
  izbran: Stran | null
  izberi: (s: Stran) => void
}) {
  const [zreb, nastaviZreb] = useState<{ izid: Stran; ob: number } | null>(null)
  const [, tik] = useReducer((x: number) => x + 1, 0)
  useEffect(() => {
    if (!zreb) return
    const id = window.setInterval(() => {
      tik()
      if (performance.now() - zreb.ob >= ZREB_MS) window.clearInterval(id)
    }, ZREB_KORAK_MS)
    return () => window.clearInterval(id)
  }, [zreb])
  const tece = zreb !== null && performance.now() - zreb.ob < ZREB_MS
  const ime: Stran | null = !zreb ? null
    : tece ? (Math.floor((performance.now() - zreb.ob) / ZREB_KORAK_MS) % 2 === 0 ? 1 : 2)
    : zreb.izid
  return (
    <div className="np-l__prvi-servis">
      {zreb && (
        <div className={`np-l__zreb${tece ? ' np-l__zreb--tece' : ''}`} role="status">
          <span className="np-l__oz">{tece ? 'Žreb …' : 'Žreb · izbira ima'}</span>
          <span className="np-l__zreb-ime">{ime && priimek(t, ime)}</span>
          <span className="np-l__zreb-opis">{tece ? '\u00a0' : 'servis, sprejem ali stran mize'}</span>
        </div>
      )}
      <span className="np-l__oder-oz">{zreb && !tece ? 'Kdo servira prvi?' : 'Prvi servis'}</span>
      <IzbiraServisa t={t} izbran={izbran} izberi={izberi} />
      {!zreb && (
        <button type="button" className="np-l__zreb-gumb" onClick={() => nastaviZreb({ izid: met(), ob: performance.now() })}>
          Digitalni žreb
        </button>
      )}
    </div>
  )
}

/* Neobvezna potrditev izida obeh igralcev (lastnik 13. 12. 2026): lokalno stanje, na
   strežnik ne gre. Velja samo za izid, ki sta ga videla (izid je ključ). */
export function PotrditevIgralcev({ t, izid }: { t: TekmaNapraveDto; izid: string }) {
  const [potrditve, nastaviPotrditve] = useState<{ izid: string; 1: boolean; 2: boolean } | null>(null)
  const potrdil = (s: Stran) => potrditve !== null && potrditve.izid === izid && potrditve[s]
  const preklopi = (s: Stran) => {
    const zdaj = { 1: potrdil(1), 2: potrdil(2) }
    nastaviPotrditve({ izid, ...zdaj, [s]: !zdaj[s] })
  }
  return (
    <div className="np-l__potrditev">
      <span className="np-l__oz">Igralca potrdita izid · neobvezno</span>
      <div className="np-l__potrditev-gumbi">
        {STRANI.map((s) => (
          <button key={s} type="button" aria-pressed={potrdil(s)}
            className={`np-l__potrdi${potrdil(s) ? ' np-l__potrdi--da' : ''}`} onClick={() => preklopi(s)}>
            <span className="np-l__potrdi-besedilo">{potrdil(s) ? '✓ Potrjeno' : 'Potrjujem'}</span>
            <span className="np-l__potrdi-ime">{priimek(t, s)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/* Kartona ob imenu igralca, ki ju je prejel (lastnik 13. 12. 2026): rumeni enkrat, rdeči
   po en za vsakega (nad tri s številom). */
export function KartoniIgralca({ p, s }: { p: Kartoni; s: Stran }) {
  const ru = rumeni(p, s)
  const r = rdeci(p, s)
  if (!ru && r === 0) return null
  const opis = [ru && 'rumeni karton', r > 0 && `rdeči karton${r > 1 ? ` ×${r}` : ''}`].filter(Boolean).join(', ')
  return (
    <span className="np-kartoni" role="img" aria-label={opis} title={opis}>
      {ru && <span className="np-kartoni__karton np-kartoni__karton--rumen" />}
      {r > 0 && r <= 3 && Array.from({ length: r }, (_, i) => (
        <span key={i} className="np-kartoni__karton np-kartoni__karton--rdec" />
      ))}
      {r > 3 && <span className="np-kartoni__karton np-kartoni__karton--rdec">{r}</span>}
    </span>
  )
}
