/* Gumb »?« ob funkciji in njegov oblaček s kratko razlago.

   Okrogla ikona je zavestna izjema od DESIGN.md (točka 9, »brez ikon«),
   odločitev lastnika 16. 11. 2026: »?« ob funkciji je mednarodno znan znak za
   pomoč in ne nadomešča besede, ki bi jo sicer bilo treba napisati. Oblaček in
   predal ostaneta oglata kot vse ostalo.

   Gumb se izriše samo organizatorju in adminu z vklopljenimi namigi; gledalcu
   ga ni (in ne zasede prostora). Zato tu stoji le ta odločitev: besedila vseh
   navodil so v NamigVsebina in jih gledalec nikoli ne prenese. */
import { lenaKomponenta } from '../komponente/lenaKomponenta'
import { usePomocNeobvezno } from './PomocKontekst'

export interface LastnostiNamiga {
  clanek: string
  razdelek?: string
  className?: string
}

/* Lucide »circle-help« (ISC licenca), poteza 1.75 kot ikone spodnje vrstice. */
export function IkonaPomoci({ velikost = 18 }: { velikost?: number }) {
  return (
    <svg
      width={velikost}
      height={velikost}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
      <path d="M12 17h.01" />
    </svg>
  )
}

/* Dokler se besedila prenašajo, stoji na mestu gumba prazen prostor iste
   velikosti, da se naslov ob njem ne premakne. Osvežitve ob novi različici tu ni:
   gumb stoji tudi v obrazcih, ki bi ob njej izgubili vpisano. */
const NamigVsebina = lenaKomponenta<LastnostiNamiga>(
  () => import('./NamigVsebina').then((m) => m.NamigVsebina),
  { medtem: <span className="namig-gumb" aria-hidden="true" />, osveziObNoviRazlicici: false },
)

export function Namig(lastnosti: LastnostiNamiga) {
  const pomoc = usePomocNeobvezno()
  if (!pomoc || !pomoc.vidna || !pomoc.namigiVklopljeni) return null
  return <NamigVsebina {...lastnosti} />
}
