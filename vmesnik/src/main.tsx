/* Vstopna tocka: React + usmerjevalnik + TanStack Query.
   QueryClient skrbi za predpomnjenje in osvezevanje podatkov z API-ja. */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query'

import { App } from './App'
import { NapakaStreznika } from './api/odjemalec'
import { AvtentikacijaPonudnik } from './avtentikacija/AvtentikacijaKontekst'
import { MejaNapak } from './komponente/MejaNapak'
import { PremiumOglasPonudnik } from './komponente/PremiumOglasKontekst'
/* Lokalno vgrajene pisave sistema (brez zunanjih klicev - deluje tudi brez
   interneta v dvorani; DESIGN.md nalaga druzine, ne nacina dostave).
   Bricolage Grotesque = display, Karla = telo, IBM Plex Mono = oznake.
   Bricolage z osjo optične velikosti (opsz), ne samo teže: makete jo nalagajo
   tako in brskalnik jo nastavi po velikosti pisave sam. Brez nje je naslov
   40 px za 12 px širši kot na maketi. */
import '@fontsource-variable/bricolage-grotesque/opsz.css'
import '@fontsource-variable/karla'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import '@fontsource/ibm-plex-mono/600.css'
import '@fontsource/ibm-plex-mono/700.css'
import './slog.css'
import { pripraviStranNaprave } from './pomozno/zaklepNaprave'

/* Stran naprave mize (/naprava, /n/…) dobi manifest aplikacije sodnika in brez
   povečave, preden brskalnik prebere manifest (zaklep tablice, V82). */
pripraviStranNaprave()

/* TanStack Query ob izpadu povezave zaustavi poizvedbe (fetchStatus "paused").
   Svoje stanje povezave zgradi ob prvi narocnini, zato ga ob zagonu izrecno
   uskladimo z brskalnikom - sicer se lahko zgodi, da ostane "brez povezave",
   dogodek "online" pa ne pride nikoli (naprava je bila povezana ves cas) in
   vsaka neuspesna poizvedba obvisi v neskoncnem "Nalaganje ...". */
if (typeof navigator !== 'undefined') onlineManager.setOnline(navigator.onLine)

const odjemalecPoizvedb = new QueryClient({
  defaultOptions: {
    queries: {
      /* Ponovni poskus ima smisel samo pri motnji na poti (izpad Wi-Fi, 5xx).
         Odgovora 404 ali 403 ponavljanje ne spremeni - takoj pokazemo napako,
         namesto da bi vmesnik sekundo "razmisljal". */
      retry: (poskus, napaka) => {
        if (napaka instanceof NapakaStreznika && napaka.stanje < 500) return false
        return poskus < 1
      },
      refetchOnWindowFocus: false,
    },
  },
})

createRoot(document.getElementById('koren')!).render(
  <StrictMode>
    {/* Zadnja obramba pred belim zaslonom: strani za tisk (brez postavitve) in
        napaka v sami glavi. Vsebino strani varuje notranja meja v Postavitev. */}
    <MejaNapak celaStran>
      <QueryClientProvider client={odjemalecPoizvedb}>
        <BrowserRouter>
          <AvtentikacijaPonudnik>
            <PremiumOglasPonudnik>
              <App />
            </PremiumOglasPonudnik>
          </AvtentikacijaPonudnik>
        </BrowserRouter>
      </QueryClientProvider>
    </MejaNapak>
  </StrictMode>,
)
