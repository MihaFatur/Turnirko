/* Naprava mize (digitalno vodenje, V81; docs/NACRT-DIGITALNO-VODENJE.md): tablica ali
   telefon sodnika ob mizi, brez prijave in brez navigacije aplikacije.

   /n/:koda  organizator pokaže QR s to potjo; naprava kodo zamenja za žeton in odide na
             /naprava (žeton ostane v localStorage naprave)
   /naprava  tekma, ki jo organizator pokliče na to mizo. Videz je predlog C »Koraki«
             (lastnik 29. 11. 2026): čez cel zaslon je vedno ena stvar - pred tekmo,
             niz se igra, kdo je dobil niz, točke poraženca, odmor, konec tekme. Gumbi za
             time-out in kartone so stalno v spodnji vrstici.

   Varnost podatkov: vsak dotik se NAJPREJ zapiše v localStorage (pomozno/naprava.ts),
   nato pošlje. Brez povezave tekma teče do konca, izid čaka na napravi in odide, ko je
   povezava nazaj; glava pove, koliko čaka. Žeton nikoli ne gre v naslov. */
import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import { NapakaStreznika, opisNapake } from '../api/odjemalec'
import type { NapravaStanjeDto, PotekDto, TekmaNapraveDto, VrstaCasovnika } from '../api/tipi'
import { napravaApi } from '../api/zahteve'
import { useBudenZaslon } from '../pomozno/budenZaslon'
import {
  STRANI,
  dajRdeci,
  dajRumeni,
  dobljeni,
  dodajNiz,
  dodajTocko,
  druga,
  jePoslana,
  kazenRdecega,
  kdoServira,
  konecNizaVeljaven,
  mmss,
  nastaviNacin,
  nizIzPorazenca,
  odstraniZadnjiNiz,
  odvzemiTocko,
  opisNaprave,
  prazenPotek,
  preberiNapravo,
  preberiTekme,
  priimek,
  rdeci,
  rumeni,
  sklonTock,
  timeout,
  vUroNaprave,
  vzemiTimeout,
  zacni,
  zacniOgrevanje,
  zapisiNapravo,
  zapisiTekme,
  zmagovalecTekme,
  type Stran,
  type TekmaNaNapravi,
  type ZapisNaprave,
} from '../pomozno/naprava'
import { useNaslovStrani } from '../pomozno/naslovStrani'

/* Naprava sprašuje strežnik na toliko (nova tekma na mizi, premik, preklic). */
const OSVEZEVANJE_MS = 3000

/* ---------- zvok ---------- */

let zvok: AudioContext | null = null

/* Brskalnik zvok dovoli šele po dotiku: kontekst nastane ob prvem dotiku strani. */
function odkleniZvok() {
  if (!zvok && typeof window.AudioContext === 'function') zvok = new window.AudioContext()
  if (zvok?.state === 'suspended') void zvok.resume()
}

function piskni(tonov = 1) {
  try {
    if (zvok) {
      for (let i = 0; i < tonov; i++) {
        const o = zvok.createOscillator()
        const g = zvok.createGain()
        o.frequency.value = i % 2 === 0 ? 880 : 660
        g.gain.value = 0.25
        o.connect(g).connect(zvok.destination)
        const z = zvok.currentTime + i * 0.45
        o.start(z)
        o.stop(z + 0.35)
      }
    }
  } catch {
    /* brez zvoka */
  }
  navigator.vibrate?.(tonov > 1 ? [200, 120, 200, 120, 200] : [200, 100, 200])
}

/* ---------- povezava naprave (/n/:koda) ---------- */

export function PoveziNapravoStran() {
  useNaslovStrani('Naprava mize')
  const { koda } = useParams()
  const navigiraj = useNavigate()
  const [napaka, nastaviNapako] = useState<string | null>(null)
  const poslano = useRef(false)

  useEffect(() => {
    if (!koda || poslano.current) return
    poslano.current = true
    napravaApi
      .povezi(koda, opisNaprave(navigator.userAgent))
      .then((p) => {
        zapisiNapravo({ zeton: p.zeton, miza: p.miza, imeTurnirja: p.imeTurnirja, veljaDo: p.veljaDo })
        navigiraj('/naprava', { replace: true })
      })
      .catch((e) => nastaviNapako(opisNapake(e)))
  }, [koda, navigiraj])

  return (
    <div className="np-okvir">
      <div className="np">
        <div className="np-caka">
          {napaka ? (
            <>
              <p className="np-caka__besedilo">Povezava ni uspela.</p>
              <p className="np-drobno">{napaka}</p>
              <button type="button" className="np-gumb" onClick={() => navigiraj('/naprava', { replace: true })}>
                Vpiši kodo na roke
              </button>
            </>
          ) : (
            <p className="np-caka__besedilo">Povezujem napravo z mizo …</p>
          )}
        </div>
      </div>
    </div>
  )
}

/* ---------- stran naprave (/naprava) ---------- */

type Vnos = null | { korak: 'zmagovalec' } | { korak: 'porazenec'; zmagovalec: Stran; vec: boolean }
type Posebno = null | 'meni' | { rdeci: Stran } | 'predaja' | 'niPrisel'

export function NapravaStran() {
  useNaslovStrani('Naprava mize')
  useBudenZaslon(true)

  const [zapis, nastaviZapis] = useState<ZapisNaprave | null>(() => preberiNapravo())
  const [nepovezana, nastaviNepovezana] = useState(false)
  const [stanje, nastaviStanje] = useState<NapravaStanjeDto | null>(null)
  const [povezava, nastaviPovezavo] = useState(true)
  /* Ob odprtju strani (tudi po izpadu baterije) je trenutna zadnja nedokončana tekma na
     napravi, dokler strežnik ne pove drugače. */
  const [idTrenutne, nastaviIdTrenutne] = useState<number | null>(() =>
    preberiTekme().filter((t) => t.zavrnjeno === null && !t.konec)
      .sort((a, b) => b.shranjenoOb - a.shranjenoOb)[0]?.tekma.id ?? null)
  const zamik = useRef(0)

  /* Tekme na napravi: ref je vir resnice (sinhrono ob vsakem dotiku), stanje samo
     sproži izris. */
  const tekme = useRef<TekmaNaNapravi[]>(preberiTekme())
  const [, izrisi] = useReducer((x: number) => x + 1, 0)

  const [vnos, nastaviVnos] = useState<Vnos>(null)
  const [posebno, nastaviPosebno] = useState<Posebno>(null)
  const [sporocilo, nastaviSporocilo] = useState<string | null>(null)
  const [predaja, nastaviPredajo] = useState<Stran | null>(null)

  const posiljam = useRef(false)
  const ponovitev = useRef<number | null>(null)
  const zamikPonovitve = useRef(2000)

  const shrani = useCallback((nove: TekmaNaNapravi[]) => {
    tekme.current = nove
    zapisiTekme(nove)
    izrisi()
  }, [])

  const posodobi = useCallback(
    (id: number, f: (t: TekmaNaNapravi) => TekmaNaNapravi) =>
      shrani(tekme.current.map((t) => (t.tekma.id === id ? f(t) : t))),
    [shrani],
  )

  /* Uskladi z odgovorom strežnika: nova tekma na mizi, prevzem stanja druge naprave,
     tekma, ki je mizo zapustila. */
  const uskladi = useCallback(
    (s: NapravaStanjeDto) => {
      zamik.current = s.casStreznika - Date.now()
      nastaviStanje(s)
      let nove = tekme.current
      const t = s.tekma
      // tekme, ki niso več na mizi in nimajo neposlanega (končane na pultu, premaknjene)
      nove = nove.map((x) =>
        x.tekma.id !== t?.id && !x.konec && x.zavrnjeno === null && x.poslana >= x.razlicica
          ? { ...x, zavrnjeno: '' }
          : x,
      )
      if (t) {
        const lokalna = nove.find((x) => x.tekma.id === t.id)
        if (!lokalna || lokalna.zavrnjeno !== null) {
          const potek = t.potek ? vUroNaprave(t.potek, zamik.current) : prazenPotek()
          nove = [
            ...nove.filter((x) => x.tekma.id !== t.id),
            { tekma: t, potek, razlicica: t.razlicica, poslana: t.razlicica, konec: null, zavrnjeno: null,
              shranjenoOb: Date.now() },
          ]
          if (!lokalna) piskni(2)
          nastaviVnos(null)
          nastaviPredajo(null)
          nastaviPosebno(null)
        } else if (t.razlicica > lokalna.razlicica && t.potek) {
          // druga naprava (zamenjava ob izpadu) je pisala novejše stanje
          const prevzeta = vUroNaprave(t.potek, zamik.current)
          nove = nove.map((x) => (x === lokalna ? { ...x, tekma: t, potek: prevzeta, razlicica: t.razlicica, poslana: t.razlicica } : x))
        } else {
          nove = nove.map((x) => (x === lokalna ? { ...x, tekma: t } : x))
        }
        nastaviIdTrenutne(t.id)
      } else {
        nastaviIdTrenutne(null)
      }
      shrani(nove)
    },
    [shrani],
  )

  /* Pošiljanje: ena zahteva naenkrat; najprej konci, nato poteki. Brez povezave se
     ponavlja s čakanjem do 15 s. */
  const posiljaj = useCallback(async () => {
    if (posiljam.current || !zapis) return
    posiljam.current = true
    try {
      for (;;) {
        const t = tekme.current.find((x) => x.zavrnjeno === null && !jePoslana(x))
        if (!t) break
        const razlicica = t.razlicica
        try {
          if (t.konec && !t.konec.poslan) {
            const odgovor = await napravaApi.konec(zapis.zeton, t.tekma.id, razlicica, t.potek, t.konec.vrsta, t.konec.predal)
            posodobi(t.tekma.id, (x) => ({ ...x, poslana: razlicica, konec: x.konec && { ...x.konec, poslan: true } }))
            uskladi(odgovor)
          } else {
            const odgovor = await napravaApi.potek(zapis.zeton, t.tekma.id, razlicica, t.potek)
            posodobi(t.tekma.id, (x) => ({ ...x, poslana: Math.max(x.poslana, Math.min(odgovor.razlicica, x.razlicica)) }))
          }
          nastaviPovezavo(true)
          zamikPonovitve.current = 2000
        } catch (e) {
          if (e instanceof NapakaStreznika && e.stanje === 404) {
            nastaviNepovezana(true)
            return
          }
          if (e instanceof NapakaStreznika && (e.stanje === 409 || e.stanje === 400)) {
            // strežnik stanja ne sprejme (tekma ni več na mizi, izklopljeno, izid že vpisan):
            // podatki ostanejo na napravi za organizatorja
            posodobi(t.tekma.id, (x) => ({ ...x, zavrnjeno: e.message }))
            continue
          }
          nastaviPovezavo(false)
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

  /* Sprašuje strežnik, kaj je na mizi. */
  useEffect(() => {
    if (!zapis || nepovezana) return
    let ziv = true
    let casovnik: number | null = null
    const vprasaj = async () => {
      try {
        const s = await napravaApi.stanje(zapis.zeton)
        if (!ziv) return
        nastaviPovezavo(true)
        uskladi(s)
        void posiljaj()
      } catch (e) {
        if (!ziv) return
        if (e instanceof NapakaStreznika && e.stanje === 404) {
          nastaviNepovezana(true)
          return
        }
        nastaviPovezavo(false)
      }
      if (ziv) casovnik = window.setTimeout(vprasaj, OSVEZEVANJE_MS)
    }
    void vprasaj()
    return () => {
      ziv = false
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

  const trenutna = tekme.current.find((t) => t.tekma.id === idTrenutne && t.zavrnjeno === null)
    /* izid, ki še ni poslan, ostane na zaslonu, dokler ne odide */
    ?? tekme.current.find((t) => t.zavrnjeno === null && t.konec && !t.konec.poslan)
    /* brez povezave ostane na zaslonu zadnja nedokončana tekma */
    ?? (!povezava ? tekme.current.find((t) => t.zavrnjeno === null && !t.konec) : undefined)
  const zavrnjena = tekme.current.find((t) => t.zavrnjeno)

  /* Sprememba poteka trenutne tekme: zapis na napravo, nato pošiljanje. */
  const spremeni = (f: (p: PotekDto) => PotekDto) => {
    if (!trenutna) return
    const potek = f(trenutna.potek)
    if (potek === trenutna.potek) return
    posodobi(trenutna.tekma.id, (x) => ({ ...x, potek, razlicica: x.razlicica + 1, shranjenoOb: Date.now() }))
    void posiljaj()
  }

  const koncaj = (vrsta: 'IGRANO' | 'PREDAJA', predal: Stran | null) => {
    if (!trenutna) return
    posodobi(trenutna.tekma.id, (x) => ({
      ...x,
      potek: { ...x.potek, casovnik: null },
      razlicica: x.razlicica + 1,
      konec: { vrsta, predal, poslan: false },
      shranjenoOb: Date.now(),
    }))
    nastaviPredajo(null)
    void posiljaj()
  }

  const poveziZKodo = async (koda: string) => {
    const p = await napravaApi.povezi(koda, opisNaprave(navigator.userAgent))
    const nov = { zeton: p.zeton, miza: p.miza, imeTurnirja: p.imeTurnirja, veljaDo: p.veljaDo }
    zapisiNapravo(nov)
    nastaviNepovezana(false)
    nastaviZapis(nov)
  }

  if (!zapis || nepovezana) {
    return <PovezavaZaslon nepovezana={nepovezana} zapis={zapis} neposlane={tekme.current.filter((t) => !jePoslana(t))}
      onPovezi={poveziZKodo} />
  }

  const neposlanih = tekme.current.filter((t) => !jePoslana(t)).reduce(
    (s, t) => s + Math.max(1, t.razlicica - t.poslana), 0)

  const glava = (
    <Glava miza={stanje?.miza ?? zapis.miza} tekma={trenutna?.tekma ?? null} povezava={povezava} neposlanih={neposlanih} />
  )

  let oder: ReactNode
  let vIgri = false
  if (zavrnjena) {
    oder = <ZavrnjenoZaslon t={zavrnjena} onZapri={() => posodobi(zavrnjena.tekma.id, (x) => ({ ...x, zavrnjeno: '' }))} />
  } else if (!trenutna) {
    oder = <CakaZaslon miza={stanje?.miza ?? zapis.miza} stanje={stanje} povezava={povezava} />
  } else if (trenutna.konec) {
    oder = <PosiljanjeZaslon t={trenutna} povezava={povezava} />
  } else {
    const t = trenutna.tekma
    const p = trenutna.potek
    vIgri = true
    if (p.niPrisel) {
      oder = <NiPriselZaslon t={t} stran={p.niPrisel} onPrisel={() => spremeni((x) => ({ ...x, niPrisel: null }))} />
      vIgri = false
    } else if (p.zacetekOb === null && p.nizi.length === 0) {
      oder = <PredTekmo t={t} p={p} spremeni={spremeni} />
      vIgri = false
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
            if (p.nacin === 'NIZ') nastaviVnos({ korak: 'zmagovalec' })
          }} />
      )
    } else if (p.casovnik) {
      oder = <KorakCasovnik t={t} p={p} onZapri={() => spremeni((x) => ({ ...x, casovnik: null }))} />
    } else {
      oder = (
        <KorakIgra t={t} p={p} vnos={vnos} nastaviVnos={nastaviVnos}
          onNiz={(niz) => {
            spremeni((x) => dodajNiz(x, niz, t.nizovZaZmago, Date.now()))
            nastaviVnos(null)
          }}
          spremeni={spremeni} />
      )
    }
  }

  const tr = trenutna
  return (
    <div className="np-okvir">
      <div className="np">
        {glava}
        <div className="np-c__oder">{oder}</div>
        {vIgri && tr && (
          <>
            <div className="np-c__trak">
              <span className="np-oznaka">Nizi</span>
              <span className="np-c__trak-izid">
                {priimek(tr.tekma, 1)} {dobljeni(tr.potek.nizi)[1]} : {dobljeni(tr.potek.nizi)[2]} {priimek(tr.tekma, 2)}
              </span>
              <span className="np-oznaka np-c__trak-nizi">
                {tr.potek.nizi.map((n) => `${n.tocke1}:${n.tocke2}`).join('  ·  ')}
              </span>
            </div>
            <footer className="np-c__noga">
              {STRANI.map((s) => (
                <div key={s} className="np-c__igralec">
                  <ImeIgralca t={tr.tekma} stran={s} velikost="malo" />
                  <DejanjaIgralca p={tr.potek} stran={s}
                    onTimeout={() => spremeni((x) => vzemiTimeout(x, s, Date.now()))}
                    onRumeni={() => {
                      spremeni((x) => dajRumeni(x, s))
                      nastaviSporocilo(`Rumeni karton (opomin): ${priimek(tr.tekma, s)}. Naslednji prekršek je rdeči karton.`)
                    }}
                    onRdeci={() => nastaviPosebno({ rdeci: s })} />
                </div>
              ))}
              <button type="button" className="np-gumb np-c__vec" onClick={() => nastaviPosebno('meni')}>
                Več
              </button>
            </footer>
          </>
        )}
        {sporocilo && (
          <div className="np-sporocilo" role="status">
            <span>{sporocilo}</span>
            <button type="button" className="np-gumb np-gumb--na-crni" onClick={() => nastaviSporocilo(null)}>
              V redu
            </button>
          </div>
        )}
        {posebno && tr && (
          <Plast t={tr.tekma} p={tr.potek} posebno={posebno} zapri={() => nastaviPosebno(null)}
            spremeni={spremeni}
            onRdeci={(s) => {
              const n = rdeci(tr.potek, s) + 1
              const kazen = kazenRdecega(n)
              spremeni((x) => dajRdeci(x, s))
              const nasprotnik = priimek(tr.tekma, druga(s))
              nastaviSporocilo(kazen === 0
                ? `${n}. rdeči karton: ${priimek(tr.tekma, s)}. Pokliči organizatorja (vrhovnega sodnika).`
                : tr.potek.nacin === 'TOCKE'
                  ? `Rdeči karton: ${priimek(tr.tekma, s)}. ${nasprotnik} dobi ${kazen} ${sklonTock(kazen)} (prišteto).`
                  : `Rdeči karton: ${priimek(tr.tekma, s)}. ${nasprotnik} dobi ${kazen} ${sklonTock(kazen)}. Upoštevaj ${kazen === 1 ? 'jo' : 'ju'} v izidu niza.`)
              nastaviPosebno(null)
            }}
            onPredaja={(s) => {
              nastaviPredajo(s)
              nastaviVnos(null)
              nastaviPosebno(null)
            }}
            onNiPrisel={(s) => {
              spremeni((x) => ({ ...x, niPrisel: s, casovnik: null }))
              nastaviPosebno(null)
            }}
            onPopravi={() => {
              const { potek } = odstraniZadnjiNiz(tr.potek)
              spremeni(() => potek)
              if (tr.potek.nacin === 'NIZ') nastaviVnos({ korak: 'zmagovalec' })
              nastaviPosebno(null)
            }} />
        )}
      </div>
    </div>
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

function Glava({ miza, tekma, povezava, neposlanih }: {
  miza: number; tekma: TekmaNapraveDto | null; povezava: boolean; neposlanih: number
}) {
  const stanje = !povezava
    ? { razred: ' np-povezava--ne', besedilo: neposlanih > 0 ? 'Brez povezave · shranjeno na napravi' : 'Brez povezave' }
    : neposlanih > 0
      ? { razred: ' np-povezava--posiljam', besedilo: 'Pošiljam …' }
      : { razred: '', besedilo: 'Shranjeno' }
  return (
    <header className="np-glava">
      <div className="np-glava__miza">
        <span className="np-oznaka">Miza</span>
        <span className="np-glava__stevilka">{miza}</span>
      </div>
      <div className="np-glava__tekma">
        {tekma ? (
          <>
            <span className="np-glava__kategorija">{tekma.kategorija}</span>
            <span className="np-oznaka">
              {tekma.del} · na {tekma.nizovZaZmago} dobljene nize
              {tekma.sodnik && <span className="np-glava__sodnik"> · sodi {tekma.sodnik}</span>}
            </span>
          </>
        ) : (
          <span className="np-glava__kategorija">Turnirko</span>
        )}
      </div>
      <span className={`np-povezava${stanje.razred}`} role="status">{stanje.besedilo}</span>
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
        disabled={rumeni(p, stran)} onClick={onRumeni}>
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

function IzbirnikNacina({ p, spremeni }: { p: PotekDto; spremeni: (f: (p: PotekDto) => PotekDto) => void }) {
  return (
    <div className="np-izbirnik" role="group" aria-label="Način vpisa">
      {(['NIZ', 'TOCKE'] as const).map((n) => (
        <button key={n} type="button"
          className={`np-izbirnik__gumb${p.nacin === n ? ' np-izbirnik__gumb--aktiven' : ''}`}
          aria-pressed={p.nacin === n} onClick={() => spremeni((x) => nastaviNacin(x, n))}>
          {n === 'NIZ' ? 'Vpis niza' : 'Štetje točk'}
        </button>
      ))}
    </div>
  )
}

function PredTekmo({ t, p, spremeni }: { t: TekmaNapraveDto; p: PotekDto; spremeni: (f: (p: PotekDto) => PotekDto) => void }) {
  return (
    <div className="np-pred">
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
        <IzbirnikNacina p={p} spremeni={spremeni} />
        {p.nacin === 'TOCKE' && (
          <div className="np-pred__servis">
            <span className="np-oznaka">Prvi servis (po žrebu)</span>
            <div className="np-izbirnik">
              {STRANI.map((s) => (
                <button key={s} type="button"
                  className={`np-izbirnik__gumb${p.servisPrvi === s ? ' np-izbirnik__gumb--aktiven' : ''}`}
                  aria-pressed={p.servisPrvi === s} onClick={() => spremeni((x) => ({ ...x, servisPrvi: s }))}>
                  {priimek(t, s)}
                </button>
              ))}
            </div>
          </div>
        )}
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

const OPIS_CASOVNIKA = (t: TekmaNapraveDto, v: VrstaCasovnika) =>
  v === 'OGREVANJE' ? 'Ogrevanje'
    : v === 'ODMOR' ? 'Odmor med nizoma'
    : `Time-out · ${priimek(t, v === 'TIMEOUT_1' ? 1 : 2)}`

function useOstane(c: PotekDto['casovnik']): number {
  const [, osvezi] = useReducer((x: number) => x + 1, 0)
  useEffect(() => {
    if (!c) return
    const id = window.setInterval(osvezi, 250)
    return () => window.clearInterval(id)
  }, [c])
  if (!c) return 0
  return Math.max(0, Math.ceil(c.trajanje - (Date.now() - c.zacetekOb) / 1000))
}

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
  return (
    <div className={`np-c__casovnik${potekel ? ' np-c__casovnik--potekel' : ''}`} role="timer">
      <span className="np-c__nad">{potekel ? 'Čas je potekel' : OPIS_CASOVNIKA(t, c.vrsta)}</span>
      <span className="np-c__cas">{mmss(ostane)}</span>
      <button type="button" className="np-gumb np-gumb--glavni np-gumb--velik" onClick={onZapri}>
        {c.vrsta === 'ODMOR' ? `Začni ${p.nizi.length + 1}. niz` : c.vrsta === 'OGREVANJE' ? 'Začni tekmo' : 'Nadaljuj igro'}
      </button>
    </div>
  )
}

function KorakIgra({ t, p, vnos, nastaviVnos, onNiz, spremeni }: {
  t: TekmaNapraveDto; p: PotekDto; vnos: Vnos; nastaviVnos: (v: Vnos) => void
  onNiz: (n: { tocke1: number; tocke2: number }) => void; spremeni: (f: (p: PotekDto) => PotekDto) => void
}) {
  const st = p.nizi.length + 1
  if (vnos) return <VnosNiza t={t} p={p} vnos={vnos} nastaviVnos={nastaviVnos} onNiz={onNiz} />
  if (p.nacin === 'TOCKE') {
    const servira = kdoServira(p)
    const tocke = p.tocke ?? { tocke1: 0, tocke2: 0 }
    const veljaven = konecNizaVeljaven(tocke)
    return (
      <div className="np-c__tocke">
        <span className="np-c__nad">{st}. niz</span>
        <div className="np-c__stevca">
          {STRANI.map((s) => (
            <div key={s} className={`np-c__stevec${servira === s ? ' np-c__stevec--servis' : ''}`}>
              <span className="np-c__kdo">
                <ImeIgralca t={t} stran={s} velikost="malo" />
                <span className="np-oznaka">{servira === s ? 'Servis' : ''}</span>
              </span>
              <button type="button" className="np-c__plus" aria-label={`Točka: ${priimek(t, s)}`}
                onClick={() => spremeni((x) => dodajTocko(x, s, Date.now()))}>
                {s === 1 ? tocke.tocke1 : tocke.tocke2}
              </button>
              <button type="button" className="np-gumb np-gumb--dejanje" onClick={() => spremeni((x) => odvzemiTocko(x, s))}>
                −1 točka
              </button>
            </div>
          ))}
        </div>
        <button type="button" className="np-gumb np-gumb--glavni np-gumb--velik" disabled={!veljaven}
          onClick={() => onNiz(tocke)}>
          {veljaven ? `Konec ${st}. niza · ${tocke.tocke1} : ${tocke.tocke2}` : `Konec ${st}. niza`}
        </button>
      </div>
    )
  }
  return (
    <div className="np-c__igra">
      <span className="np-c__nad">{st}. niz se igra</span>
      <p className="np-c__navodilo">Ko je niz končan, tapni spodaj in vpiši izid.</p>
      <button type="button" className="np-gumb np-gumb--glavni np-gumb--velik" onClick={() => nastaviVnos({ korak: 'zmagovalec' })}>
        Konec {st}. niza
      </button>
    </div>
  )
}

function VnosNiza({ t, p, vnos, nastaviVnos, onNiz }: {
  t: TekmaNapraveDto; p: PotekDto; vnos: Exclude<Vnos, null>; nastaviVnos: (v: Vnos) => void
  onNiz: (n: { tocke1: number; tocke2: number }) => void
}) {
  const st = p.nizi.length + 1
  if (vnos.korak === 'zmagovalec') {
    return (
      <div className="np-vnos np-vnos--oder">
        <p className="np-vnos__vprasanje">Kdo je dobil {st}. niz?</p>
        <div className="np-vnos__igralca">
          {STRANI.map((s) => (
            <button key={s} type="button" className="np-gumb np-vnos__igralec"
              onClick={() => nastaviVnos({ korak: 'porazenec', zmagovalec: s, vec: false })}>
              <ImeIgralca t={t} stran={s} />
            </button>
          ))}
        </div>
        <button type="button" className="np-gumb np-gumb--tiho" onClick={() => nastaviVnos(null)}>Prekliči</button>
      </div>
    )
  }
  const zm = vnos.zmagovalec
  const ponudba = vnos.vec ? [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
  return (
    <div className="np-vnos np-vnos--oder">
      <p className="np-vnos__vprasanje">Koliko točk je imel {priimek(t, druga(zm))}?</p>
      <p className="np-vnos__namig">{st}. niz je dobil {priimek(t, zm)}</p>
      <div className="np-vnos__tipke">
        {ponudba.map((tock) => {
          const n = nizIzPorazenca(zm, tock)
          return (
            <button key={tock} type="button" className="np-tipka" onClick={() => onNiz(n)}>
              <span className="np-tipka__st">{tock}</span>
              <span className="np-tipka__izid">{n.tocke1} : {n.tocke2}</span>
            </button>
          )
        })}
        <button type="button" className="np-tipka np-tipka--vec" onClick={() => nastaviVnos({ ...vnos, vec: !vnos.vec })}>
          {vnos.vec ? 'Do 11' : 'Več'}
        </button>
      </div>
      <button type="button" className="np-gumb np-gumb--tiho" onClick={() => nastaviVnos({ korak: 'zmagovalec' })}>
        ← Nazaj
      </button>
    </div>
  )
}

function PotrditevKonca({ t, p, predal, onPotrdi, onPopravi }: {
  t: TekmaNapraveDto; p: PotekDto; predal: Stran | null; onPotrdi: () => void; onPopravi: () => void
}) {
  const zm = predal ? druga(predal) : zmagovalecTekme(p.nizi, t.nizovZaZmago)
  const d = dobljeni(p.nizi)
  if (!zm) return null
  const z = zm === 1 ? t.igralec1 : t.igralec2
  return (
    <div className="np-konec">
      <p className="np-oznaka">{predal ? `Predaja · ${priimek(t, predal)} odstopi` : 'Konec tekme'}</p>
      <p className="np-konec__zmagal">Zmagal je</p>
      <p className="np-konec__zmagovalec">{z.ime ? `${z.ime} ` : ''}{z.priimek.toUpperCase()}</p>
      <div className="np-konec__izid">
        <span>{priimek(t, 1)}</span>
        <strong>{d[1]} : {d[2]}</strong>
        <span>{priimek(t, 2)}</span>
      </div>
      <p className="np-konec__nizi">{p.nizi.map((n) => `${n.tocke1}:${n.tocke2}`).join('  ·  ') || 'brez odigranih nizov'}</p>
      <p className="np-drobno">Izid bo takoj vpisan. Pozneje ga lahko popravi samo organizator.</p>
      <div className="np-konec__gumbi">
        <button type="button" className="np-gumb np-gumb--glavni np-gumb--velik" onClick={onPotrdi}>
          Potrdi konec tekme
        </button>
        <button type="button" className="np-gumb" onClick={onPopravi}>
          {predal ? 'Ni predaje, nadaljuj' : 'Popravi zadnji niz'}
        </button>
      </div>
    </div>
  )
}

function CakaZaslon({ miza, stanje, povezava }: { miza: number; stanje: NapravaStanjeDto | null; povezava: boolean }) {
  const z = stanje?.zadnja
  return (
    <div className="np-caka">
      <p className="np-oznaka">{stanje?.imeTurnirja ?? 'Miza'}</p>
      <p className="np-caka__miza">{miza}</p>
      <p className="np-caka__besedilo">Čakam na naslednjo tekmo.</p>
      <p className="np-drobno">
        Ko jo organizator pokliče na to mizo, se pokaže tukaj in naprava zapiska.
        {!povezava && ' Zdaj ni povezave s strežnikom; preveri Wi-Fi ali mobilne podatke.'}
      </p>
      {stanje?.opomba && <p className="np-caka__opozorilo">{stanje.opomba}</p>}
      {z && (
        <p className="np-caka__zadnja">
          Zadnja tekma: {z.igralec1} – {z.igralec2} {z.nizi1} : {z.nizi2} · vpisano
        </p>
      )}
      {document.fullscreenEnabled && !document.fullscreenElement && (
        <button type="button" className="np-gumb np-gumb--tiho np-caka__celozaslonsko"
          onClick={() => void document.documentElement.requestFullscreen().catch(() => undefined)}>
          Celozaslonski način
        </button>
      )}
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

function NiPriselZaslon({ t, stran, onPrisel }: { t: TekmaNapraveDto; stran: Stran; onPrisel: () => void }) {
  return (
    <div className="np-caka">
      <p className="np-oznaka">Igralec ni prišel</p>
      <p className="np-caka__besedilo">Organizator je obveščen.</p>
      <p className="np-drobno">
        {priimek(t, stran)} ni prišel k mizi. Organizator odloči, ali je tekma brez boja; do takrat počakaj.
      </p>
      <button type="button" className="np-gumb np-gumb--velik" onClick={onPrisel}>
        Igralec je prišel, nadaljuj
      </button>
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

function Plast({ t, p, posebno, zapri, spremeni, onRdeci, onPredaja, onNiPrisel, onPopravi }: {
  t: TekmaNapraveDto; p: PotekDto; posebno: Exclude<Posebno, null>; zapri: () => void
  spremeni: (f: (p: PotekDto) => PotekDto) => void
  onRdeci: (s: Stran) => void; onPredaja: (s: Stran) => void; onNiPrisel: (s: Stran) => void; onPopravi: () => void
}) {
  let vsebina: ReactNode
  if (posebno === 'meni') {
    const zadnji = p.nizi[p.nizi.length - 1]
    vsebina = (
      <>
        <p className="np-plast__naslov">Več</p>
        <div className="np-plast__sklop">
          <span className="np-oznaka">Način vpisa</span>
          <IzbirnikNacina p={p} spremeni={spremeni} />
        </div>
        {p.nizi.length === 0 && !(p.tocke && p.tocke.tocke1 + p.tocke.tocke2 > 0) && (
          <button type="button" className="np-gumb np-gumb--siroko" onClick={() => { spremeni((x) => zacniOgrevanje(x, Date.now())); zapri() }}>
            Ogrevanje · 2 min
          </button>
        )}
        <PlastIzbira naslov="Predaja – kdo odstopi?" t={t} onIzberi={onPredaja} />
        <PlastIzbira naslov="Igralec ni prišel – kdo?" t={t} onIzberi={onNiPrisel} />
        {zadnji && (
          <button type="button" className="np-gumb np-gumb--siroko" onClick={onPopravi}>
            Popravi zadnji niz ({zadnji.tocke1} : {zadnji.tocke2})
          </button>
        )}
      </>
    )
  } else if (typeof posebno === 'object') {
    const s = posebno.rdeci
    const kazen = kazenRdecega(rdeci(p, s) + 1)
    vsebina = (
      <>
        <p className="np-plast__naslov">Rdeči karton: {priimek(t, s)}?</p>
        <p className="np-plast__besedilo">
          {kazen > 0
            ? `${priimek(t, druga(s))} dobi ${kazen} kazensko ${sklonTock(kazen)}.`
            : 'Tretji rdeči karton: pokliči organizatorja (vrhovnega sodnika).'}
        </p>
        <button type="button" className="np-gumb np-gumb--nevaren np-gumb--siroko" onClick={() => onRdeci(s)}>
          Da, rdeči karton
        </button>
      </>
    )
  } else {
    vsebina = null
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

/* Naprava ni povezana: vpis kode (QR na zaslonu organizatorja odpre /n/<koda> sam). */
function PovezavaZaslon({ nepovezana, zapis, neposlane, onPovezi }: {
  nepovezana: boolean; zapis: ZapisNaprave | null; neposlane: TekmaNaNapravi[]; onPovezi: (koda: string) => Promise<void>
}) {
  const [koda, nastaviKodo] = useState('')
  const [napaka, nastaviNapako] = useState<string | null>(null)
  const [posiljam, nastaviPosiljam] = useState(false)
  return (
    <div className="np-okvir">
      <div className="np">
        <div className="np-caka">
          <p className="np-oznaka">Turnirko · naprava mize</p>
          <p className="np-caka__besedilo">
            {nepovezana ? `Naprava ni več povezana z mizo${zapis ? ` ${zapis.miza}` : ''}.` : 'Ta naprava še ni povezana z mizo.'}
          </p>
          <p className="np-drobno">
            Organizator na strani Mize pokaže kodo QR za to mizo. Slikaj jo s kamero ali spodaj vpiši kodo, ki je
            napisana pod njo.
          </p>
          {neposlane.length > 0 && (
            <p className="np-caka__opozorilo">
              Na napravi {neposlane.length === 1 ? 'je izid tekme, ki ni bil poslan' : 'so izidi tekem, ki niso bili poslani'}:{' '}
              {neposlane.map((t) => {
                const d = dobljeni(t.potek.nizi)
                return `${priimek(t.tekma, 1)} – ${priimek(t.tekma, 2)} ${d[1]} : ${d[2]}`
              }).join('; ')}. Povej organizatorju.
            </p>
          )}
          <form className="np-povezi" onSubmit={(e) => {
            e.preventDefault()
            nastaviPosiljam(true)
            nastaviNapako(null)
            onPovezi(koda).catch((err) => nastaviNapako(opisNapake(err))).finally(() => nastaviPosiljam(false))
          }}>
            <label className="np-oznaka" htmlFor="koda-naprave">Koda mize</label>
            <input id="koda-naprave" className="np-povezi__polje" value={koda} autoComplete="off" autoCapitalize="characters"
              spellCheck={false} maxLength={12} placeholder="ABCD-EFGH" onChange={(e) => nastaviKodo(e.target.value)} />
            <button type="submit" className="np-gumb np-gumb--glavni np-gumb--velik" disabled={posiljam || koda.trim().length < 8}>
              Poveži z mizo
            </button>
          </form>
          {napaka && <p className="np-caka__opozorilo">{napaka}</p>}
        </div>
      </div>
    </div>
  )
}
