/* Povezava naprave z mizo (stran /naprava brez povezave in /n/:koda; prenova po
   lastnikovih odgovorih 13. 12. 2026): vse na sredini, enako ležeče in pokončno.

   - Koda je osem okenc v dveh četvericah s »–« vmes, kot jo pokaže organizator
     (ABCD-EFGH). Sodnik jo vpiše na tipkovnici zaslona (osem stolpcev kot osem znakov,
     samo znaki kode, brez sistemske tipkovnice čez pol zaslona); fizična tipkovnica in
     lepljenje delujeta tudi.
   - Ob osmem znaku se naprava poveže sama; napaka ostane pod okenci, »Briši« jo pobriše.
   - »Slikaj kodo QR« odpre kamero v sami strani (BarcodeDetector), zato deluje tudi v
     nameščeni aplikaciji Sodnik, kjer bi sistemska kamera odprla Chrome. Brez podpore
     brskalnika (Firefox) gumba ni.
   - Ura v kotu pove, da tablica ni zamrznjena; dvopičje utripa. */
import { useCallback, useEffect, useRef, useState } from 'react'

import { opisNapake } from '../api/odjemalec'
import { ZnakTurnirko } from '../komponente/Postavitev'
import { DOLZINA_KODE, VRSTE_TIPKOVNICE, kodaIzQr, ociscenaKoda } from '../pomozno/kodaNaprave'
import { uraMinute, useZdaj, zamikIzGlave } from '../pomozno/uraNaprave'

type Stanje = 'vpis' | 'povezujem' | 'napaka'

export function PovezavaZaslon({ naslov, podnaslov, neposlani = [], zacetnaKoda, onPovezi }: {
  naslov: string
  podnaslov: string
  /* izidi tekem, ki so ostali na napravi (»Novak – Kos 3 : 1«) */
  neposlani?: string[]
  /* koda iz QR (/n/:koda): okenca so že polna in naprava se poveže takoj */
  zacetnaKoda?: string
  onPovezi: (koda: string) => Promise<unknown>
}) {
  const [koda, nastaviKodo] = useState(() => ociscenaKoda(zacetnaKoda ?? ''))
  const [stanje, nastaviStanje] = useState<Stanje>('vpis')
  const [napaka, nastaviNapako] = useState<string | null>(null)
  const [kamera, nastaviKamero] = useState(false)
  const kameraMogoca = useKameraQr()
  /* stran je še na zaslonu (po uspehu jo zamenja zaslon naprave); StrictMode jo v
     razvoju odklopi in priklopi, zato se zastavica postavi ob vsakem priklopu */
  const zivo = useRef(true)
  useEffect(() => {
    zivo.current = true
    return () => {
      zivo.current = false
    }
  }, [])

  const povezi = useCallback((k: string) => {
    nastaviStanje('povezujem')
    nastaviNapako(null)
    onPovezi(k).catch((e) => {
      if (!zivo.current) return
      nastaviNapako(opisNapake(e))
      nastaviStanje('napaka')
    })
  }, [onPovezi])

  /* Koda iz QR: poveže se enkrat, takoj ob odprtju. */
  const zacetek = useRef(false)
  useEffect(() => {
    if (zacetek.current) return
    zacetek.current = true
    const k = ociscenaKoda(zacetnaKoda ?? '')
    if (k.length === DOLZINA_KODE) povezi(k)
    else if (zacetnaKoda) {
      nastaviNapako('Koda v povezavi ni cela. Vpiši jo s tipkovnico.')
      nastaviStanje('napaka')
    }
  }, [zacetnaKoda, povezi])

  /* Nova koda po dotiku: ob osmem znaku se naprava poveže sama. */
  const nastavi = useCallback((nova: string) => {
    if (stanje === 'povezujem') return
    const k = ociscenaKoda(nova)
    nastaviKodo(k)
    nastaviNapako(null)
    nastaviStanje('vpis')
    if (k.length === DOLZINA_KODE && k !== koda) povezi(k)
  }, [stanje, koda, povezi])

  const dodaj = (z: string) => {
    if (koda.length < DOLZINA_KODE) nastavi(koda + z)
  }
  const brisi = () => nastavi(koda.slice(0, -1))
  const pocisti = () => nastavi('')

  /* Fizična tipkovnica (prenosnik, tablica s tipkovnico) in lepljenje. */
  useEffect(() => {
    if (kamera) return
    const obTipki = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'Backspace') {
        e.preventDefault()
        nastavi(koda.slice(0, -1))
      } else if (e.key === 'Escape') {
        nastavi('')
      } else if (e.key.length === 1 && ociscenaKoda(e.key)) {
        if (koda.length < DOLZINA_KODE) nastavi(koda + e.key)
      }
    }
    const obLepljenju = (e: ClipboardEvent) => {
      const besedilo = e.clipboardData?.getData('text') ?? ''
      if (!besedilo) return
      e.preventDefault()
      nastavi(kodaIzQr(besedilo) ?? besedilo)
    }
    window.addEventListener('keydown', obTipki)
    window.addEventListener('paste', obLepljenju)
    return () => {
      window.removeEventListener('keydown', obTipki)
      window.removeEventListener('paste', obLepljenju)
    }
  }, [kamera, koda, nastavi])

  const status = stanje === 'povezujem'
    ? 'Povezujem z mizo …'
    : stanje === 'napaka'
      ? napaka
      : koda.length === 0
        ? 'Vpiši kodo, ki je napisana pod kodo QR.'
        : `Še ${znakov(DOLZINA_KODE - koda.length)}`

  return (
    <div className="np-okvir">
      <div className="np np-pov">
        <header className="np-pov__vrh">
          <span className="np-pov__znamka">
            <ZnakTurnirko velikost={26} />
            <span>
              <span className="np-pov__ime">Turnirko</span>
              <span className="np-oznaka">Naprava mize</span>
            </span>
          </span>
          <Ura />
        </header>

        <main className="np-pov__sredina">
          <div className="np-pov__vsebina">
            <div className="np-pov__naslov">
              <h1>{naslov}</h1>
              <p className="np-drobno">{podnaslov}</p>
            </div>

            <div className={`np-koda np-koda--${stanje}`} role="group" aria-label={`Koda mize ${koda}`}>
              {[0, DOLZINA_KODE / 2].map((od) => (
                <span key={od} className="np-koda__cetverica">
                  {od > 0 && <span className="np-koda__crta" aria-hidden="true">–</span>}
                  {Array.from({ length: DOLZINA_KODE / 2 }, (_, j) => {
                    const i = od + j
                    return (
                      <span key={i} aria-hidden="true" className={'np-koda__okence'
                        + (koda[i] ? ' np-koda__okence--polno' : '')
                        + (i === koda.length && stanje === 'vpis' ? ' np-koda__okence--trenutno' : '')}>
                        {koda[i] ?? ''}
                      </span>
                    )
                  })}
                </span>
              ))}
            </div>
            <p className={`np-pov__status np-pov__status--${stanje}`} role="status" aria-live="polite">{status}</p>

            {neposlani.length > 0 && (
              <p className="np-caka__opozorilo">
                Na napravi {neposlani.length === 1 ? 'je izid tekme, ki ni bil poslan' : 'so izidi tekem, ki niso bili poslani'}:{' '}
                {neposlani.join('; ')}. Povej organizatorju.
              </p>
            )}

            <div className="np-tipkovnica" aria-label="Tipkovnica kode">
              {VRSTE_TIPKOVNICE.flat().map((z) => (
                <button key={z} type="button" className="np-tipkovnica__tipka"
                  disabled={stanje === 'povezujem' || koda.length >= DOLZINA_KODE}
                  onClick={() => dodaj(z)}>
                  {z}
                </button>
              ))}
              <button type="button" className="np-tipkovnica__tipka np-tipkovnica__tipka--ukaz np-tipkovnica__tipka--pocisti"
                disabled={stanje === 'povezujem' || koda.length === 0} onClick={pocisti}>
                Počisti
              </button>
              <button type="button" className="np-tipkovnica__tipka np-tipkovnica__tipka--ukaz np-tipkovnica__tipka--brisi"
                disabled={stanje === 'povezujem' || koda.length === 0} onClick={brisi}>
                <span aria-hidden="true">←</span> Briši
              </button>
            </div>

            {kameraMogoca && (
              <div className="np-pov__qr">
                <span className="np-pov__ali" aria-hidden="true">ali</span>
                <button type="button" className="np-gumb np-gumb--glavni np-pov__qr-gumb"
                  disabled={stanje === 'povezujem'} onClick={() => nastaviKamero(true)}>
                  Slikaj kodo QR
                </button>
              </div>
            )}
          </div>
        </main>

        {kamera && (
          <KameraQr
            onKoda={(k) => {
              nastaviKamero(false)
              nastavi(k)
            }}
            onZapri={() => nastaviKamero(false)}
          />
        )}
      </div>
    </div>
  )
}

/* »1 znak«, »2 znaka«, »3 znaki«, »5 znakov« */
const znakov = (n: number) => `${n} ${n === 1 ? 'znak' : n === 2 ? 'znaka' : n <= 4 ? 'znaki' : 'znakov'}`

/* Ura v kotu: ure in minute, dvopičje utripa vsako sekundo. Teče po uri strežnika v
   slovenskem času (pomozno/uraNaprave.ts): ura in pas tablice sta lahko napačna. */
export function Ura({ zamik: zunanji, razred = 'np-pov__ura' }: { zamik?: number; razred?: string }) {
  const [izGlave, nastaviIzGlave] = useState(0)
  useEffect(() => {
    if (zunanji !== undefined) return
    let zivo = true
    void zamikIzGlave().then((z) => {
      if (zivo && z !== null) nastaviIzGlave(z)
    })
    return () => {
      zivo = false
    }
  }, [zunanji])
  const zdaj = useZdaj(zunanji ?? izGlave)
  const { hh, mm } = uraMinute(zdaj)
  return (
    <time className={razred} dateTime={`${hh}:${mm}`} aria-label={`Ura ${hh}:${mm}`}>
      {hh}<span className={'np-pov__dvopicje' + (Math.floor(zdaj / 1000) % 2 ? ' np-pov__dvopicje--ugasnjeno' : '')}>:</span>{mm}
    </time>
  )
}

/* ---------- branje kode QR s kamero ---------- */

/* BarcodeDetector (Chrome na Androidu) ni v knjižnici tipov TypeScripta. */
interface Detektor {
  detect: (vir: HTMLVideoElement) => Promise<{ rawValue: string }[]>
}
interface DetektorRazred {
  new (moznosti: { formats: string[] }): Detektor
  getSupportedFormats?: () => Promise<string[]>
}
const detektorRazred = (): DetektorRazred | null =>
  (window as unknown as { BarcodeDetector?: DetektorRazred }).BarcodeDetector ?? null

/* Ali naprava zna brati QR s kamero (brskalnik z BarcodeDetector in kamero). */
function useKameraQr(): boolean {
  const [mogoce, nastaviMogoce] = useState(false)
  useEffect(() => {
    const D = detektorRazred()
    if (!D || !navigator.mediaDevices?.getUserMedia) return
    let zivo = true
    void (D.getSupportedFormats?.() ?? Promise.resolve(['qr_code']))
      .then((f) => {
        if (zivo) nastaviMogoce(f.includes('qr_code'))
      })
      .catch(() => undefined)
    return () => {
      zivo = false
    }
  }, [])
  return mogoce
}

/* Kamera čez cel zaslon naprave; vsako četrt sekunde poskusi prebrati kodo. */
function KameraQr({ onKoda, onZapri }: { onKoda: (koda: string) => void; onZapri: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [napaka, nastaviNapako] = useState<string | null>(null)
  const [tuja, nastaviTujo] = useState(false)
  const klici = useRef({ onKoda })
  klici.current = { onKoda }

  useEffect(() => {
    const D = detektorRazred()
    if (!D) return
    let tok: MediaStream | null = null
    let casovnik: number | undefined
    let konec = false
    const detektor = new D({ formats: ['qr_code'] })
    const isci = async () => {
      if (konec) return
      const v = video.current
      if (v && v.readyState >= 2) {
        try {
          const najdene = await detektor.detect(v)
          for (const n of najdene) {
            const k = kodaIzQr(n.rawValue)
            if (k) {
              konec = true
              klici.current.onKoda(k)
              return
            }
          }
          if (najdene.length > 0) nastaviTujo(true)
        } catch {
          // posamezna sličica ni uspela; poskusi naslednjo
        }
      }
      if (!konec) casovnik = window.setTimeout(() => void isci(), 250)
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((t) => {
        if (konec) {
          t.getTracks().forEach((s) => s.stop())
          return
        }
        tok = t
        const v = video.current
        if (!v) return
        v.srcObject = t
        void v.play().catch(() => undefined)
        void isci()
      })
      .catch((e: unknown) => {
        const ime = e instanceof DOMException ? e.name : ''
        nastaviNapako(ime === 'NotAllowedError'
          ? 'Kamera ni dovoljena. Dovoli jo v nastavitvah brskalnika ali vpiši kodo s tipkovnico.'
          : 'Kamere ni bilo mogoče odpreti. Vpiši kodo s tipkovnico.')
      })
    return () => {
      konec = true
      window.clearTimeout(casovnik)
      tok?.getTracks().forEach((s) => s.stop())
    }
  }, [])

  return (
    <div className="np-kamera" role="dialog" aria-modal="true" aria-label="Slikaj kodo QR">
      <video ref={video} className="np-kamera__slika" playsInline muted />
      <div className="np-kamera__okvir" aria-hidden="true">
        <span /><span /><span /><span />
      </div>
      <div className="np-kamera__spodaj">
        <p className="np-kamera__besedilo">
          {napaka ?? (tuja
            ? 'To ni koda mize. Usmeri kamero v kodo QR na zaslonu organizatorja.'
            : 'Usmeri kamero v kodo QR na zaslonu organizatorja.')}
        </p>
        <button type="button" className="np-gumb np-gumb--na-crni np-gumb--velik" onClick={onZapri}>
          {napaka ? 'Vpiši kodo' : 'Prekliči'}
        </button>
      </div>
    </div>
  )
}

/* »Shranjeno«, »Pošiljam …«, »Brez povezave«: desno v glavi vsakega zaslona naprave. */
export function PovezavaZnacka({ povezava, neposlanih, preizkus = false, kratko = false }: {
  povezava: boolean; neposlanih: number; preizkus?: boolean; kratko?: boolean
}) {
  const stanje = preizkus ? { razred: ' np-povezava--preizkus', besedilo: 'Se ne shranjuje' }
    : !povezava
    ? { razred: ' np-povezava--ne', besedilo: neposlanih === 0 ? 'Brez povezave' : kratko ? 'Brez povezave, shranjeno' : 'Brez povezave · shranjeno na napravi' }
    : neposlanih > 0
      ? { razred: ' np-povezava--posiljam', besedilo: 'Pošiljam …' }
      : { razred: '', besedilo: 'Shranjeno' }
  return <span className={`np-povezava${stanje.razred}`} role="status">{stanje.besedilo}</span>
}
