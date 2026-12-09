/* Naprava mize: zaslon »Listek« (predlog 3a, predaja design_handoff_naprava_listek,
   lastnik 8. 12. 2026). Zaslon je narejen po papirnatem sodniškem listku: vsak niz je
   vrstica, igralec 1 (A) levo, 2 (B) desno, kot stojita za mizo. Ves čas so vidni imena,
   klubi, točke vseh nizov, dobljeni nizi, time-outa in kartoni; med fazami tekme se
   menja samo desni stolpec (ura, tipkovnica, gumba).

   Sodnik sam natipka točke obeh igralcev v polji niza (pomozno/naprava.ts: tipka,
   brisi, naprej). »Konec N. niza« takoj zažene odmor in odpre vpis; potrjen niz zapre
   odmor. Že vpisan niz se popravi s tapom nanj. Kartoni se vklapljajo z dotikom, brez
   kazni v točkah (sodnik jih upošteva v izidu, ki ga natipka).

   Vpis, meni »Več«, predaja in čas konca so lokalno stanje zaslona: komponenta je
   ključena s tekmo, zato se ob novi tekmi začne znova. V potek (in na strežnik) gre
   vse drugo prek `spremeni`.

   Štetje točk (nacin TOCKE) ta zaslon ne riše: NapravaStran tedaj pokaže zaslon štetja. */
import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react'

import type { PotekDto, SrecanjeNapraveDto, TekmaNapraveDto } from '../api/tipi'
import { ostane, piskni, useTik } from '../pomozno/casovnikNaprave'
import {
  STRANI,
  brisi,
  dobljeni,
  druga,
  konecNizaVeljaven,
  mmss,
  naprej,
  nastaviNacin,
  nastaviRdeci,
  nastaviRumeni,
  nizIzVnosa,
  odpriOdmor,
  prazenVnos,
  preklopiRdeci,
  priimek,
  rdeci,
  rumeni,
  timeout,
  timeoutNiz,
  tipka,
  vpisiNiz,
  vzemiTimeout,
  zacni,
  zacniOgrevanje,
  zmagovalecTekme,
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

const CRKA: Record<Stran, string> = { 1: 'A', 2: 'B' }
const STEVKE = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

interface Gumb {
  besedilo: string
  klik: (() => void) | null
  napaka?: boolean
}

export function Listek({ miza, t, p, srecanje, povezava, spremeni, koncaj }: {
  miza: number
  t: TekmaNapraveDto
  p: PotekDto
  srecanje: SrecanjeNapraveDto | null
  povezava: StanjePovezave
  spremeni: (f: (p: PotekDto) => PotekDto) => void
  koncaj: (vrsta: 'IGRANO' | 'PREDAJA', predal: Stran | null) => void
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
  const zm: Stran | null = predaja ? druga(predaja) : zmagovalecTekme(p.nizi, zaZmago)

  /* Ura tekme se ustavi ob koncu (odločen zadnji niz ali predaja) in teče naprej, če
     popravek ali »Ni predaje« tekmo vrne v igro. */
  const [konecOb, nastaviKonecOb] = useState<number | null>(() => (zm ? Date.now() : null))
  if (zm && konecOb === null) nastaviKonecOb(Date.now())
  if (!zm && konecOb !== null) nastaviKonecOb(null)

  useTik(c !== null || (p.zacetekOb !== null && !zm))
  const zdaj = Date.now()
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

  const lahkoPopravi = !np && (faza === 'igra' || faza === 'konec') && (!v || pop)
  const vIgri = !np && (faza === 'igra' || faza === 'timeout') && (!v || pop) && odigranih < nizov
  const tekoci = v ? v.i : vIgri ? odigranih : -1

  const vnosNiz = v ? nizIzVnosa(v) : null
  const veljaven = vnosNiz !== null && konecNizaVeljaven(vnosNiz)
  const zmPoVpisu = v && vnosNiz && veljaven ? zmagovalecTekme(vpisiNiz(p, v.i, vnosNiz, zaZmago).nizi, zaZmago) : null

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
        klik: () => nastaviVpis({ ...v, polje: x, svez: true }),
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
    : np ? `Ni prišel · ${priimek(t, np)}`
    : pop && v ? `Popravek ${v.i + 1}. niza`
    : faza === 'pred' ? 'Pred tekmo'
    : faza === 'igra' ? `${st}. niz v igri`
    : faza === 'konec' ? (predaja ? `Predaja · ${priimek(t, predaja)}` : 'Konec tekme')
    : ''
  const ura = c ? { cas: mmss(preostanek), delez: `${((100 * preostanek) / c.trajanje).toFixed(1)}%` } : null

  const izidVnosa = v ? `${v[1]} : ${v[2]} ni veljaven izid` : ''
  const neveljaven = (niz: number): Gumb =>
    vnosNiz ? { besedilo: izidVnosa, klik: null, napaka: true } : { besedilo: `Vpiši izid ${niz}. niza`, klik: null }
  let glavni: Gumb
  let drugotni: Gumb | null = null
  if (np) {
    glavni = { besedilo: 'Igralec je prišel', klik: () => spremeni((x) => ({ ...x, niPrisel: null })) }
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
    glavni = { besedilo: 'Podpiši in oddaj', klik: () => koncaj(predaja ? 'PREDAJA' : 'IGRANO', predaja) }
    drugotni = predaja
      ? { besedilo: 'Ni predaje', klik: () => nastaviPredajo(null) }
      : { besedilo: 'Popravi', klik: () => odpriPopravek(odigranih - 1, 1) }
  }

  const lahkoVec = faza !== 'konec' && !np
  const tipkaj = v ? (n: string) => nastaviVpis(tipka(v, n)) : null
  const tipkovnicaRazred = `np-l__tipke${v ? ' np-l__tipke--aktivne' : ''}`

  /* ---------- glava ---------- */

  const delKratko = t.del.split(' · ')[0]
  const kategorija = srecanje
    ? (
      <>
        <span className="np-l__kat-srecanje">
          {srecanje.ekipa1} <strong>{srecanje.dobljene1} : {srecanje.dobljene2}</strong> {srecanje.ekipa2}
        </span>
        <span className="np-l__samo-tablica">{` · ${t.del}`}</span>
      </>
    )
    : (
      <>
        <span className="np-l__samo-tablica">{`${t.kategorija} · ${t.del}`}</span>
        <span className="np-l__samo-telefon">{`${t.kategorija} · ${delKratko}`}</span>
      </>
    )
  const casTekme = p.zacetekOb !== null ? mmss(Math.floor(((konecOb ?? zdaj) - p.zacetekOb) / 1000)) : '0:00'

  const ime = (s: Stran) => {
    const i = s === 1 ? t.igralec1 : t.igralec2
    return (
      <div className={`np-l__igralec np-l__igralec--${s}`}>
        <span className="np-l__oz np-l__klub">{i.klub ? `${CRKA[s]} · ${i.klub}` : CRKA[s]}</span>
        <span className="np-l__ime">
          {i.ime && <span className="np-l__ime-ime">{i.ime}</span>}{i.ime && ' '}{i.priimek.toUpperCase()}
        </span>
        {zm === s && <span className="np-l__zmagovalec">Zmagovalec</span>}
      </div>
    )
  }

  const nizi = (s: Stran) => (
    <div className={`np-l__nizi${zm === s ? ' np-l__nizi--zmaga' : zm ? ' np-l__nizi--poraz' : ''}`}>{d[s]}</div>
  )

  const kazni = (s: Stran) => {
    const tece = c !== null && c.vrsta === (s === 1 ? 'TIMEOUT_1' : 'TIMEOUT_2')
    const vzet = timeout(p, s)
    const naVoljo = !vzet && faza === 'igra' && !v && !np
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

  return (
    <div className="np-l" style={{ '--np-nizov': nizov } as CSSProperties}>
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
            return (
              <Fragment key={i}>
                <button type="button" className={`np-l__tocke ${a.razred}`} disabled={!a.klik} onClick={a.klik ?? undefined}
                  aria-label={`${i + 1}. niz, ${priimek(t, 1)}`}>{a.besedilo}</button>
                <div className={`np-l__niz${i === tekoci ? ' np-l__niz--tece' : ''}`}>
                  <span className="np-l__samo-tablica">{`${i + 1}. niz`}</span>
                  <span className="np-l__samo-telefon">{i + 1}</span>
                </div>
                <button type="button" className={`np-l__tocke ${b.razred}`} disabled={!b.klik} onClick={b.klik ?? undefined}
                  aria-label={`${i + 1}. niz, ${priimek(t, 2)}`}>{b.besedilo}</button>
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

        {/* tablica: ura, tipkovnica (vedno vidna) in gumba v stolpcu */}
        <div className="np-l__desno">
          <div className="np-l__ura">
            <span className="np-l__oz">{oznaka}</span>
            {ura && c && (
              <div className="np-l__ura-tek">
                <span className={`np-l__ura-cas${razredUre}`}>{ura.cas}</span>
                <div className="np-l__trak"><div className={`np-l__trak-polnilo${razredUre}`} style={{ width: ura.delez }} /></div>
                {pripis}
              </div>
            )}
          </div>
          <div className={tipkovnicaRazred}>
            {STEVKE.map(stevka)}
            {tipkaBrisi}
            {stevka('0')}
            {tipkaNaprej}
          </div>
          <div className="np-l__gumbi">
            {gumbDrugotni}
            {gumbGlavni}
          </div>
        </div>

        {/* telefon: vrstica z oznako in uro, tipkovnica samo med vpisom, gumba v vrsti */}
        <div className="np-l__dejanje">
          <div className="np-l__dejanje-vrh">
            <div className="np-l__dejanje-oznake">
              <span className="np-l__oz">{oznaka}</span>
              {pripis}
            </div>
            {ura && <span className={`np-l__dejanje-cas${razredUre}`}>{ura.cas}</span>}
          </div>
          {ura && <div className="np-l__trak"><div className={`np-l__trak-polnilo${razredUre}`} style={{ width: ura.delez }} /></div>}
          {v && (
            <div className={`${tipkovnicaRazred} np-l__tipke--telefon`}>
              {[...STEVKE, '0'].map(stevka)}
              {tipkaBrisi}
              {tipkaNaprej}
            </div>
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
                    {CRKA[s]} · {priimek(t, s)}
                  </button>
                ))}
              </div>
            </div>
            <div className="np-l__meni-sklop">
              <span className="np-l__oz">Igralec ni prišel · kdo</span>
              <div className="np-l__meni-izbira">
                {STRANI.map((s) => (
                  <button key={s} type="button" className="np-l__meni-gumb" onClick={() => {
                    spremeni((x) => ({ ...x, niPrisel: s, casovnik: null }))
                    nastaviVpis(null)
                    nastaviMeni(false)
                  }}>
                    {CRKA[s]} · {priimek(t, s)}
                  </button>
                ))}
              </div>
            </div>
            <div className="np-l__meni-sklop">
              <span className="np-l__oz">Način vpisa</span>
              <div className="np-l__meni-izbira">
                {(['NIZ', 'TOCKE'] as const).map((n) => (
                  <button key={n} type="button" aria-pressed={p.nacin === n}
                    className={`np-l__meni-gumb${p.nacin === n ? ' np-l__meni-gumb--izbran' : ''}`}
                    onClick={() => {
                      spremeni((x) => nastaviNacin(x, n))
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
