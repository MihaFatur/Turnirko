/* Preizkus sojenja na napravi mize (lastnik 27. 12. 2026): sodnik po izobraževalnem videu
   odsodi izmišljeno tekmo na istih zaslonih kot pravo, brez navodil in brez seznama nalog.

   Preizkus živi SAMO v pomnilniku strani. Ne gre v localStorage naprave (tam čakajo prave
   tekme na pošiljanje) in ne na strežnik, zato ga ne vidijo ne pult ne gledalci in po
   osvežitvi strani ga ni več. Organizatorja, ki pri »ni prišel« odloča na strani Mize, tu
   nadomesti tablica sama. */
import { useCallback, useEffect, useRef, useState } from 'react'

import type { PotekDto, TekmaNapraveDto } from '../api/tipi'
import {
  cakaOdlocitev,
  druga,
  javljenNiPrisel,
  novaLokalna,
  zmagovalecTekme,
  type RdeciVNizih,
  type Stran,
  type TekmaNaNapravi,
} from './naprava'

/* Ista igralca in kategorija kot v videu »Kako sodim s Turnirkom«: sodnik pozna zgodbo. */
export const TEKMA_PREIZKUSA: TekmaNapraveDto = {
  id: -1,
  kategorija: 'Člani',
  del: 'Skupina 3 · 2. kolo',
  steviloNizov: 5,
  nizovZaZmago: 3,
  dvojice: false,
  igralec1: { ime: 'Miha', priimek: 'Medved', klub: 'NTK Brlog' },
  igralec2: { ime: 'Jaka', priimek: 'Potočnik', klub: 'NTK Slap' },
  sodnik: null,
  poklicanaOb: null,
  potek: null,
  razlicica: 0,
}

export interface KonecPreizkusa {
  vrsta: 'IGRANO' | 'PREDAJA' | 'BREZ_BOJA'
  porazenec: Stran
}

export interface PreizkusSojenja {
  tekma: TekmaNaNapravi
  konec: KonecPreizkusa | null
}

export const novPreizkus = (nacin: PotekDto['nacin']): PreizkusSojenja =>
  ({ tekma: novaLokalna(TEKMA_PREIZKUSA, 0, nacin), konec: null })

export function spremeniPreizkus(x: PreizkusSojenja, f: (p: PotekDto) => PotekDto,
                                 rdeciVNizih?: (z: RdeciVNizih | undefined) => RdeciVNizih): PreizkusSojenja {
  const potek = f(x.tekma.potek)
  if (potek === x.tekma.potek) return x
  return {
    ...x,
    tekma: {
      ...x.tekma,
      // igralec je prišel: kot na strežniku se klici organizatorja štejejo znova
      tekma: potek.niPrisel === null ? { ...x.tekma.tekma, ponovniKlici: 0 } : x.tekma.tekma,
      potek,
      ...(rdeciVNizih ? { rdeciVNizih: rdeciVNizih(x.tekma.rdeciVNizih) } : {}),
    },
  }
}

export function koncajPreizkus(x: PreizkusSojenja, vrsta: 'IGRANO' | 'PREDAJA', predal: Stran | null): PreizkusSojenja {
  const zmagovalec = zmagovalecTekme(x.tekma.potek.nizi, x.tekma.tekma.nizovZaZmago)
  const porazenec = predal ?? (zmagovalec && druga(zmagovalec))
  return porazenec ? { ...x, konec: { vrsta, porazenec } } : x
}

/* Toliko »odloča« namišljeni organizator: dovolj, da sodnik prebere, na kaj čaka. */
export const ODGOVOR_ORGANIZATORJA_MS = 5000

export const cakaOrganizatorja = (x: PreizkusSojenja): boolean =>
  x.konec === null && cakaOdlocitev(x.tekma.potek, x.tekma.tekma.ponovniKlici ?? 0)

/* Odločitvi organizatorja sta dve (NapraveStoritev: KLIC, BREZ_BOJA). Sodnik v preizkusu
   doživi obe: na prvo »še vedno ni prišel« ga pokliče še enkrat, na drugo konča brez boja. */
export function odlociOrganizator(x: PreizkusSojenja): PreizkusSojenja {
  const p = x.tekma.potek
  if (!cakaOrganizatorja(x) || p.niPrisel === null) return x
  const javljen = javljenNiPrisel(p)
  if (javljen > 2) return { ...x, konec: { vrsta: 'BREZ_BOJA', porazenec: p.niPrisel } }
  return { ...x, tekma: { ...x.tekma, tekma: { ...x.tekma.tekma, ponovniKlici: javljen - 1 } } }
}

export function usePreizkusSojenja() {
  const [preizkus, nastaviPreizkus] = useState<PreizkusSojenja | null>(null)
  /* zapri() kličejo tudi odgovori strežnika, ki stanja zadnjega izrisa ne vidijo */
  const tece = useRef(false)

  const zacni = useCallback((nacin: PotekDto['nacin']) => {
    tece.current = true
    nastaviPreizkus(novPreizkus(nacin))
  }, [])
  /* Vrne, ali je preizkus res tekel (prava tekma ga prekine s sporočilom sodniku). */
  const zapri = useCallback((): boolean => {
    const jeTekel = tece.current
    tece.current = false
    nastaviPreizkus(null)
    return jeTekel
  }, [])
  const spremeni = useCallback(
    (f: (p: PotekDto) => PotekDto, rdeciVNizih?: (z: RdeciVNizih | undefined) => RdeciVNizih) =>
      nastaviPreizkus((x) => x && spremeniPreizkus(x, f, rdeciVNizih)), [])
  const koncaj = useCallback(
    (vrsta: 'IGRANO' | 'PREDAJA', predal: Stran | null) =>
      nastaviPreizkus((x) => x && koncajPreizkus(x, vrsta, predal)), [])

  const caka = preizkus !== null && cakaOrganizatorja(preizkus)
  useEffect(() => {
    if (!caka) return
    const id = window.setTimeout(() => nastaviPreizkus((x) => x && odlociOrganizator(x)), ODGOVOR_ORGANIZATORJA_MS)
    return () => window.clearTimeout(id)
  }, [caka])

  return { preizkus, zacni, zapri, spremeni, koncaj }
}
