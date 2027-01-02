/* Strani, ki se prenesejo šele ob odprtju (komponente/lenaKomponenta.tsx).

   Domače strani tu NAMENOMA ni: je najpogostejši vstop in po njej se izmeri
   uvodna animacija, zato ostane v glavnem paketu (App.tsx jo uvozi neposredno).
   Nova stran gre sem; neposreden uvoz v App.tsx bi jo spet naložil vsakomur. */
import { type ComponentType } from 'react'

import { lenaKomponenta } from '../komponente/lenaKomponenta'

/* Napis se pokaže šele po četrt sekunde (slog.css): na običajni povezavi je
   stran prej tu in bi napis samo utripnil. */
const MEDTEM = (
  <p className="obvestilo nalaganje-strani" role="status">
    Nalaganje …
  </p>
)

function stran<P extends object>(uvozi: () => Promise<ComponentType<P>>) {
  return lenaKomponenta<P>(uvozi, {
    medtem: MEDTEM,
    obNapaki: (ponovi) => (
      <div className="napaka" role="alert">
        <div className="napaka__vrsta">
          <span>
            Strani ni bilo mogoče naložiti.
            <span className="napaka__pojasnilo">
              Povezava s strežnikom je prekinjena. Ko bo spet na voljo, poskusi znova.
            </span>
          </span>
          <button type="button" className="gumb gumb--majhen" onClick={ponovi}>
            Poskusi znova
          </button>
        </div>
      </div>
    ),
  })
}

export const TurnirjiStran = stran(() => import('./TurnirjiStran').then((m) => m.TurnirjiStran))
export const TurnirStran = stran(() => import('./TurnirStran').then((m) => m.TurnirStran))
export const DogodekStran = stran(() => import('./DogodekStran').then((m) => m.DogodekStran))
export const LigeStran = stran(() => import('./LigeStran').then((m) => m.LigeStran))
export const LigaStran = stran(() => import('./LigaStran').then((m) => m.LigaStran))
export const SrecanjeStran = stran(() => import('./SrecanjeStran').then((m) => m.SrecanjeStran))
export const LestvicaStran = stran(() => import('./LestvicaStran').then((m) => m.LestvicaStran))
export const ProfilStran = stran(() => import('./ProfilStran').then((m) => m.ProfilStran))
export const DvobojStran = stran(() => import('./DvobojStran').then((m) => m.DvobojStran))
export const KoledarStran = stran(() => import('./KoledarStran').then((m) => m.KoledarStran))
export const RazlagaRatingaStran = stran(() =>
  import('./RazlagaRatingaStran').then((m) => m.RazlagaRatingaStran),
)
export const PogojiStran = stran(() => import('./PogojiStran').then((m) => m.PogojiStran))
export const OdjavaObvestilStran = stran(() =>
  import('./OdjavaObvestilStran').then((m) => m.OdjavaObvestilStran),
)
export const NarocninaStran = stran(() => import('./NarocninaStran').then((m) => m.NarocninaStran))
export const RegistracijaZakljucenaStran = stran(() =>
  import('./RegistracijaZakljucenaStran').then((m) => m.RegistracijaZakljucenaStran),
)

/* Urejanje. */
export const OrganizatorskiPregledStran = stran(() =>
  import('./OrganizatorskiPregledStran').then((m) => m.OrganizatorskiPregledStran),
)
export const IgralciStran = stran(() => import('./IgralciStran').then((m) => m.IgralciStran))
export const PomocStran = stran(() => import('./PomocStran').then((m) => m.PomocStran))
export const MizeStran = stran(() => import('./MizeStran').then((m) => m.MizeStran))
export const VecerStran = stran(() => import('./VecerStran').then((m) => m.VecerStran))
export const PrepisStupaStran = stran(() => import('./PrepisStupaStran').then((m) => m.PrepisStupaStran))
export const BranjeListkovStran = stran(() =>
  import('./BranjeListkovStran').then((m) => m.BranjeListkovStran),
)
export const BranjeZapisnikovStran = stran(() =>
  import('./BranjeZapisnikovStran').then((m) => m.BranjeZapisnikovStran),
)

/* Samo admin. */
export const RacuniStran = stran(() => import('./RacuniStran').then((m) => m.RacuniStran))
export const SifrantiStran = stran(() => import('./SifrantiStran').then((m) => m.SifrantiStran))
export const UvozStran = stran(() => import('./UvozStran').then((m) => m.UvozStran))
export const RatingStran = stran(() => import('./RatingStran').then((m) => m.RatingStran))
export const MeritevBranjaStran = stran(() =>
  import('./MeritevBranjaStran').then((m) => m.MeritevBranjaStran),
)
export const VadnicaStran = stran(() => import('./VadnicaStran').then((m) => m.VadnicaStran))
export const VadnicaPregledStran = stran(() =>
  import('./VadnicaPregledStran').then((m) => m.VadnicaPregledStran),
)
export const VadnicaTiskStran = stran(() =>
  import('./VadnicaTiskStran').then((m) => m.VadnicaTiskStran),
)

/* Strani zunaj skupne postavitve: zaslon v dvorani, sodnik, tisk. */
export const MizeZaslonStran = stran(() => import('./MizeZaslonStran').then((m) => m.MizeZaslonStran))
export const SodnikStran = stran(() => import('./SodnikStran').then((m) => m.SodnikStran))
export const NapravaStran = stran(() => import('./NapravaStran').then((m) => m.NapravaStran))
export const PoveziNapravoStran = stran(() =>
  import('./NapravaStran').then((m) => m.PoveziNapravoStran),
)
export const ListkiStran = stran(() => import('./ListkiStran').then((m) => m.ListkiStran))
export const SkupniListkiStran = stran(() =>
  import('./SkupniListkiStran').then((m) => m.SkupniListkiStran),
)
export const ListkiSrecanjaStran = stran(() =>
  import('./ListkiSrecanjaStran').then((m) => m.ListkiSrecanjaStran),
)
export const ZapisnikiKolaStran = stran(() =>
  import('./ZapisnikiKolaStran').then((m) => m.ZapisnikiKolaStran),
)
export const IzpisStran = stran(() => import('./IzpisStran').then((m) => m.IzpisStran))
export const SezonskiZapisnikStran = stran(() =>
  import('./SezonskiZapisnikStran').then((m) => m.SezonskiZapisnikStran),
)
export const ZrebMrezeDogodkaStran = stran(() =>
  import('./ZrebMrezeStran').then((m) => m.ZrebMrezeDogodkaStran),
)
export const ZrebMrezeTurnirjaStran = stran(() =>
  import('./ZrebMrezeStran').then((m) => m.ZrebMrezeTurnirjaStran),
)
export const ZrebSkupinDogodkaStran = stran(() =>
  import('./ZrebSkupinStran').then((m) => m.ZrebSkupinDogodkaStran),
)
export const ZrebSkupinTurnirjaStran = stran(() =>
  import('./ZrebSkupinStran').then((m) => m.ZrebSkupinTurnirjaStran),
)

/* ---------- Prenos vnaprej ---------- */

/* Poti, po katerih gre gledalec z domače strani naprej: turnir → kategorija,
   liga → srečanje, lestvica → profil. Vrstni red je vrstni red prenosa. */
const GLEDALCU = [
  TurnirStran,
  LigaStran,
  DogodekStran,
  SrecanjeStran,
  ProfilStran,
  LestvicaStran,
  TurnirjiStran,
  LigeStran,
]
/* Na turnirski dan organizator ne sme čakati (in povezava v dvorani pada). */
const UREJEVALCU = [MizeStran, ListkiStran, SkupniListkiStran, BranjeListkovStran, OrganizatorskiPregledStran]

const ZAMIK_MS = 2500

/* Ko je prva stran na zaslonu in naprava miruje, se v ozadju prenesejo še poti,
   po katerih se nadaljuje - eden za drugim, da ne tekmujejo s podatki strani.
   Kdor varčuje s prenosom (Save-Data), dobi samo to, kar odpre. Vrne preklic. */
export function prednaloziStrani(jeUrejevalec: boolean): () => void {
  const varcuje = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData
  if (varcuje) return () => {}
  let preklicano = false
  const casovnik = window.setTimeout(async () => {
    for (const del of jeUrejevalec ? [...GLEDALCU, ...UREJEVALCU] : GLEDALCU) {
      if (preklicano) return
      await del.prednalozi()
      await new Promise<void>((naprej) => {
        if ('requestIdleCallback' in window) window.requestIdleCallback(() => naprej(), { timeout: 1000 })
        else setTimeout(naprej, 100)
      })
    }
  }, ZAMIK_MS)
  return () => {
    preklicano = true
    window.clearTimeout(casovnik)
  }
}
