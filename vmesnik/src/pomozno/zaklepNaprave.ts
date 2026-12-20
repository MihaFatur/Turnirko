/* Zaklep tablice sodnika (naprave na mizah, V82; lastnik 7. 12. 2026: sodniku mora biti
   oteženo, da bi po pomoti zaprl Turnirko ali šel med tekmo kam drugam).

   Spletna stran tipke Domov in menjave aplikacij ne more preprečiti; to naredi Android s
   pripenjanjem zaslona, ki ga organizator vklopi enkrat s PIN-om (navodila »Priprava
   tablice« na napravi, v oknu naprav in v pomoči). Stran naredi, kar zmore:
   - na /naprava in /n/… dobi brskalnik svoj manifest: aplikacija »Turnirko sodnik«, čez
     cel zaslon, začne na /naprava. Nameščena nima naslovne vrstice, zavihkov ne vrstic
     sistema; podatke (žeton, tekme) deli z Chromom, zato je ni treba povezati znova;
   - gumb Nazaj ne zapusti tekme (past v zgodovini), poteg navzdol ne osveži strani,
     povečava, dolg pritisk in označevanje so izklopljeni, zapiranje zavihka vpraša;
   - naprava ob vsakem vprašanju strežniku pove, kako je odprta, in takoj sporoči, ko
     sodnik zapusti Turnirko (stran Mize opozori organizatorja). */
import { useEffect, useReducer } from 'react'

export type Prikaz = 'CEL_ZASLON' | 'APLIKACIJA' | 'BRSKALNIK'

/* Zagon iz nameščene aplikacije: start_url manifesta nosi ?aplikacija, oznaka ostane za
   sejo okna (tudi po osvežitvi). */
const KLJUC_APLIKACIJE = 'turnirko-naprava-aplikacija'

export const jePotNaprave = (pot: string) => pot === '/naprava' || pot.startsWith('/n/')

interface PozivNamestitve extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let odlozenaNamestitev: PozivNamestitve | null = null
let namescena = false
const poslusalci = new Set<() => void>()
const obvesti = () => poslusalci.forEach((f) => f())

/* Pred zagonom Reacta (main.tsx), samo na straneh naprave: manifest aplikacije sodnika,
   brez povečave, oznaka zagona iz aplikacije in poziv za namestitev, ki ga Chrome lahko
   ponudi že pred prvim izrisom. */
export function pripraviStranNaprave() {
  if (!jePotNaprave(location.pathname)) return
  document.querySelector('link[rel="manifest"]')?.setAttribute('href', '/manifest-naprava.json')
  document.querySelector('meta[name="viewport"]')?.setAttribute('content',
    'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no')
  const iskanje = new URLSearchParams(location.search)
  if (iskanje.has('aplikacija')) {
    try {
      sessionStorage.setItem(KLJUC_APLIKACIJE, '1')
    } catch {
      /* zasebno okno brez shrambe */
    }
    iskanje.delete('aplikacija')
    const q = iskanje.toString()
    history.replaceState(history.state, '', location.pathname + (q ? `?${q}` : '') + location.hash)
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    odlozenaNamestitev = e as PozivNamestitve
    obvesti()
  })
  window.addEventListener('appinstalled', () => {
    odlozenaNamestitev = null
    namescena = true
    obvesti()
  })
}

function izAplikacije(): boolean {
  try {
    if (sessionStorage.getItem(KLJUC_APLIKACIJE) === '1') return true
  } catch {
    /* brez shrambe */
  }
  return typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches
}

/* Kako je Turnirko odprt na tej napravi. */
export function prikazNaprave(): Prikaz {
  if (!izAplikacije()) return 'BRSKALNIK'
  return matchMedia('(display-mode: fullscreen)').matches ? 'CEL_ZASLON' : 'APLIKACIJA'
}

/* Namestitev aplikacije sodnika: Chrome ponudi poziv, ko so pogoji izpolnjeni (HTTPS,
   manifest, nenameščena); sicer gre namestitev prek menija ⋮. */
export function useNamestitev() {
  const [, osvezi] = useReducer((x: number) => x + 1, 0)
  useEffect(() => {
    poslusalci.add(osvezi)
    return () => {
      poslusalci.delete(osvezi)
    }
  }, [])
  return {
    lahko: odlozenaNamestitev !== null,
    namescena,
    namesti: async () => {
      const poziv = odlozenaNamestitev
      if (!poziv) return false
      await poziv.prompt()
      const izbira = await poziv.userChoice
      odlozenaNamestitev = null
      obvesti()
      return izbira.outcome === 'accepted'
    },
  }
}

/* Odhod z zaslona sporoči strežniku takoj (fetch keepalive preživi skrivanje in
   zapiranje strani); vrnitev pove naslednje redno vprašanje naprave. */
export function sporociOdhod(zeton: string) {
  try {
    void fetch('/api/v1/naprava/stanje', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ zeton, prikaz: prikazNaprave(), vidna: false }),
    }).catch(() => undefined)
  } catch {
    /* brez povezave: organizator vidi »brez povezave« po 30 s */
  }
}

/* Zaklep strani naprave, dokler je odprta. opozori = kratko sporočilo sodniku (Nazaj). */
export function useZaklepNaprave(opozori: (besedilo: string) => void) {
  useEffect(() => {
    const koren = document.documentElement
    koren.classList.add('np-zaklenjeno')
    // vnosno polje (koda na roke) obdrži lepljenje in označevanje
    const prepreci = (e: Event) => {
      if (!(e.target instanceof HTMLInputElement)) e.preventDefault()
    }
    // dolg pritisk (meni s kopiranjem, iskanjem) in vlečenje besedila ali slik
    document.addEventListener('contextmenu', prepreci)
    document.addEventListener('dragstart', prepreci)
    document.addEventListener('selectstart', prepreci)
    // povečava z dvema prstoma, kjer brskalnik user-scalable=no ne upošteva
    const dvaPrsta = (e: TouchEvent) => {
      if (e.touches.length > 1) e.preventDefault()
    }
    document.addEventListener('touchmove', dvaPrsta, { passive: false })
    // zapiranje zavihka ali osvežitev v brskalniku vpraša (nameščena aplikacija tega ne
    // potrebuje: zapre jo samo pregled aplikacij, ki ga zapre pripenjanje)
    const obZapiranju = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', obZapiranju)

    /* Past za Nazaj: na vrhu zgodovine je vedno zapis te strani. Chrome preskoči zapise,
       dodane brez dotika, zato se zapis doda ob dotiku: Nazaj ga porabi, stran ostane,
       naslednji dotik ga doda znova. */
    /* Več zapisov naenkrat: hitro zaporedno Nazaj (brez dotika vmes) je z enim samim
       zapisom porabilo past in zapustilo stran; nameščena pripeta aplikacija je nato
       obvisela na zagonskem zaslonu z logotipom (preizkus na tablici 20. 12. 2026).
       Vsak dotik zalogo dopolni do GLOBINA_PASTI. */
    const GLOBINA_PASTI = 8
    const globina = () => {
      const g = (history.state as { npZaklep?: unknown } | null)?.npZaklep
      return typeof g === 'number' ? g : g === true ? 1 : 0
    }
    const obDotiku = () => {
      for (let g = globina(); g < GLOBINA_PASTI; g++) {
        history.pushState({ ...(history.state ?? {}), npZaklep: g + 1 }, '', location.href)
      }
    }
    const obNazaj = () => {
      opozori('Nazaj ne zapusti tekme. Če moraš ven, pokliči organizatorja.')
      // zadnja obramba: past je porabljena, dodaj zapis še brez dotika
      if (globina() === 0) history.pushState({ ...(history.state ?? {}), npZaklep: 1 }, '', location.href)
    }
    window.addEventListener('pointerdown', obDotiku, true)
    window.addEventListener('popstate', obNazaj)

    return () => {
      koren.classList.remove('np-zaklenjeno')
      document.removeEventListener('contextmenu', prepreci)
      document.removeEventListener('dragstart', prepreci)
      document.removeEventListener('selectstart', prepreci)
      document.removeEventListener('touchmove', dvaPrsta)
      window.removeEventListener('beforeunload', obZapiranju)
      window.removeEventListener('pointerdown', obDotiku, true)
      window.removeEventListener('popstate', obNazaj)
    }
  }, [opozori])
}
