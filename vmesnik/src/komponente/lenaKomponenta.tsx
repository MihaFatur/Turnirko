/* Del vmesnika, ki se prenese šele, ko ga gledalec odpre (dec. 2026).

   Prej je gost za eno lestvico prenesel ves Turnirko: strani za admina, branje
   listkov, napravo na mizi, navodila za organizatorje. Zdaj glavni paket nosi
   postavitev in domačo stran, vse drugo je v svojih datotekah (strani/lene.tsx).

   Zakaj svoja komponenta in ne `React.lazy` s `Suspense`:
   - že preneseni del se izriše TAKOJ, v istem izrisu. `lazy` tudi takrat za
     trenutek pokaže nadomestek, zato bi ob »nazaj« stran utripnila in
     brskalnik bi izgubil mesto drsenja;
   - `lazy` si neuspeh zapomni za vedno. Povezava v dvorani pade za nekaj sekund
     in del vmesnika po tem ne bi delal do osvežitve strani.

   Neuspeh ima dva vzroka, ki ju je treba ločiti:
   - na strežniku je NOVA RAZLIČICA: odprta stran zahteva datoteko s starim
     imenom in dobi 404 (nastavitve/SpletniVmesnik). Osvežitev je edina rešitev
     in jo naredimo sami, največ enkrat na minuto;
   - ni POVEZAVE: osvežitev bi gledalcu vzela še to, kar ima na zaslonu, zato
     ostane stran z gumbom »Poskusi znova«. */
import { type ComponentType, type ReactNode, useEffect, useState } from 'react'

const KLJUC_OSVEZITVE = 'turnirko-osvezeno-zaradi-dela'
const PREMOR_OSVEZITVE_MS = 60_000

interface Moznosti<P> {
  /* Kar stoji na mestu dela, dokler se prenaša (privzeto nič). */
  medtem?: ReactNode
  /* Ob neuspehu brez nove različice; privzeto nič. */
  obNapaki?: (ponovi: () => void, lastnosti: P) => ReactNode
  /* Nova različica na strežniku: stran se osveži sama. `false` za dele, ki se
     odprejo sredi dela (pomoč ob obrazcu): osvežitev bi pobrisala vpisano. */
  osveziObNoviRazlicici?: boolean
}

export type LenaKomponenta<P> = ComponentType<P> & {
  /* Prenos vnaprej; neuspeh ni napaka, del se bo prenesel ob odprtju. */
  prednalozi: () => Promise<void>
}

/* Strežnik odgovarja, datoteke s tem imenom pa ni več: objavljena je nova
   različica. Izmerimo odgovor in ne `navigator.onLine`, ker ta ob polnem, a
   mrtvem Wi-Fi-ju v dvorani še vedno trdi, da je povezava tu. */
async function jeNovaRazlicica(): Promise<boolean> {
  try {
    const odgovor = await fetch('/index.html', { cache: 'no-store' })
    return odgovor.ok
  } catch {
    return false
  }
}

/* Ena osvežitev na minuto: če datoteke ni niti po njej, je vzrok drugje in
   stran se ne sme vrteti v krogu. Brez shrambe (zasebno okno) ne osvežujemo. */
function smeOsveziti(): boolean {
  try {
    const zadnja = Number(sessionStorage.getItem(KLJUC_OSVEZITVE) ?? 0)
    if (Date.now() - zadnja < PREMOR_OSVEZITVE_MS) return false
    sessionStorage.setItem(KLJUC_OSVEZITVE, String(Date.now()))
    return true
  } catch {
    return false
  }
}

export function lenaKomponenta<P extends object>(
  uvozi: () => Promise<ComponentType<P>>,
  { medtem = null, obNapaki, osveziObNoviRazlicici = true }: Moznosti<P> = {},
): LenaKomponenta<P> {
  let prenesena: ComponentType<P> | null = null
  let vTeku: Promise<ComponentType<P>> | null = null

  function prenesi(): Promise<ComponentType<P>> {
    vTeku ??= uvozi().then(
      (komponenta) => {
        prenesena = komponenta
        return komponenta
      },
      (napaka) => {
        /* Neuspeh se ne sme zapomniti: naslednji poskus začne znova. */
        vTeku = null
        throw napaka
      },
    )
    return vTeku
  }

  function Lena(lastnosti: P) {
    /* Izbira pade ob prvem izrisu in se ne menja: del, ki ga je gledalec dobil
       v tem izrisu, se med osveževanjem strani ne sme odmontirati. */
    const [Vsebina, nastaviVsebino] = useState<ComponentType<P> | null>(() => {
      /* Prenos naj steče že med izrisom in ne šele po njem. */
      if (!prenesena) prenesi().catch(() => {})
      return prenesena
    })
    const [poskus, nastaviPoskus] = useState(0)
    const [neuspeh, nastaviNeuspeh] = useState(false)

    useEffect(() => {
      if (Vsebina) return
      let tu = true
      prenesi().then(
        (komponenta) => {
          if (tu) nastaviVsebino(() => komponenta)
        },
        async (napaka) => {
          console.warn('Dela vmesnika ni bilo mogoče prenesti:', napaka)
          const nova = osveziObNoviRazlicici && (await jeNovaRazlicica())
          if (!tu) return
          if (nova && smeOsveziti()) window.location.reload()
          else nastaviNeuspeh(true)
        },
      )
      return () => {
        tu = false
      }
    }, [Vsebina, poskus])

    if (Vsebina) return <Vsebina {...lastnosti} />
    if (neuspeh) {
      return (
        obNapaki?.(() => {
          nastaviNeuspeh(false)
          nastaviPoskus((prej) => prej + 1)
        }, lastnosti) ?? null
      )
    }
    return medtem
  }

  return Object.assign(Lena, {
    prednalozi: () =>
      prenesi().then(
        () => {},
        () => {},
      ),
  })
}
