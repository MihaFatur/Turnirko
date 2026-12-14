/* Prikazni harness za posnetke prenove skupin (design_handoff_skupine_matrika, razdelek
   »Obvezno: primerjava s posnetki«). Samo za razvoj: /dev/skupine, naloži se leno in samo,
   kadar import.meta.env.DEV (glej App.tsx). Brez strežnika; podatki so fiksni
   (skupinePodatki.ts, prepis prototip/skupine-podatki.js).

   Izriše isto kot maketa: Postavitev (glava) → PodnavigacijaDogodka (»Skupine« aktiven) →
   pogled skupin, brez naslovnega bloka dogodka. Odmiki nad podnavigacijo in pod njo so
   v maketi 24 px (na strani dogodka ostane ritem strani).

   Parametri:
     stanje=zaprto | matrika-A | matrika-C | matrika-D | po-kolih-D | okno-krog-treh |
            okno-krog-dveh | ekipno | matrika-B | velika-F | velika-G
     velika-*: doda skupini F (6 igralcev) in G (5 igralcev) z dolgimi imeni in klubi.
     Na telefonu (okno ≤ 640 px) isti ključi izberejo skupino na traku (zaprto pomeni
     privzeto izbiro). Okno kroga se odpre s pravim klikom na oklepaj oz. mesto, da
     posnetek preveri tudi to pot. */
import { useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'

import { useNazaj } from '../komponente/GlavaTelefona'
import { PodnavigacijaDogodka, type PogledGumb } from '../komponente/PodnavigacijaDogodka'
import { SkupinePregled, type PogledSkupine } from '../komponente/SkupinePregled'
import { useTelefon } from '../pomozno/telefon'
import { VZivoKontekst } from '../pomozno/vZivo'
import { mrezaSkupin, tekmeVZivo } from './skupinePodatki'

const STANJA: Record<string, { skupina: string | null; pogled: PogledSkupine; okno?: boolean; velike?: boolean }> = {
  zaprto: { skupina: null, pogled: 'matrika' },
  'matrika-A': { skupina: 'A', pogled: 'matrika' },
  'matrika-C': { skupina: 'C', pogled: 'matrika' },
  'matrika-D': { skupina: 'D', pogled: 'matrika' },
  'po-kolih-D': { skupina: 'D', pogled: 'kola' },
  'okno-krog-treh': { skupina: 'A', pogled: 'matrika', okno: true },
  'okno-krog-dveh': { skupina: 'C', pogled: 'matrika', okno: true },
  ekipno: { skupina: 'A', pogled: 'matrika' },
  'matrika-B': { skupina: 'B', pogled: 'matrika' },
  'velika-F': { skupina: 'F', pogled: 'matrika', velike: true },
  'velika-G': { skupina: 'G', pogled: 'matrika', velike: true },
}

/* Maketa ima pod glavo 24 px in med podnavigacijo in ploščicami 24 px; na telefonu ni
   spodnje vrstice (maketa je je nima). Slog velja samo na tej razvojni poti. */
const SLOG = `
@media (min-width: 641px) {
  .vsebina:has(.skupine-posnetki) { padding-top: 24px; gap: 24px; }
}
.spodnja-vrstica { display: none !important; }
`

export default function SkupinePosnetki() {
  const [parametri] = useSearchParams()
  const kljuc = parametri.get('stanje') ?? 'zaprto'
  const stanje = STANJA[kljuc] ?? STANJA.zaprto
  const ekipno = kljuc === 'ekipno'
  const jeTelefon = useTelefon()
  useNazaj('/turnirji/1', '3. OTT Fužinar', true)

  const velike = stanje.velike === true
  const podatki = useMemo(() => mrezaSkupin(ekipno, velike), [ekipno, velike])
  const vZivo = useMemo(() => tekmeVZivo(podatki), [podatki])
  const izbrana = podatki.skupine.find((s) => s.oznaka === stanje.skupina)?.id ?? null
  const tekem = podatki.tekme.length
  const odigranih = podatki.tekme.filter((t) => t.status === 'KONCANA').length
  const povzetek = ekipno
    ? `Ekipno · 1 skupina · odigranih ${odigranih} / ${tekem}`
    : `${podatki.skupine.length} skupin · odigranih ${odigranih} / ${tekem}`
  const pogledi: PogledGumb[] = [
    { kljuc: 'skupine', oznaka: 'Skupine', stevec: podatki.skupine.length },
    { kljuc: 'tekme', oznaka: 'Tekme', stevec: tekem },
    { kljuc: 'mreza', oznaka: 'Izločilni del' },
    ...(jeTelefon ? [] : [{ kljuc: 'udelezenci' as const, oznaka: 'Udeleženci' }]),
  ]

  useEffect(() => {
    if (!stanje.okno) return
    const izbirnik = jeTelefon ? '.matrika-tel__mesto--krog' : '.matrika__oklepaj'
    const casovnik = window.setTimeout(() => {
      document.querySelector<HTMLButtonElement>(izbirnik)?.click()
    }, 50)
    return () => window.clearTimeout(casovnik)
  }, [stanje.okno, jeTelefon])

  return (
    <>
      <style>{SLOG}</style>
      <PodnavigacijaDogodka pogledi={pogledi} izbrani="skupine" naIzbiro={() => {}} povzetek={povzetek} />
      <div className="skupine-posnetki" style={{ display: 'contents' }}>
        <VZivoKontekst.Provider value={vZivo}>
          <SkupinePregled
            key={kljuc + (jeTelefon ? '-t' : '-n')}
            podatki={podatki}
            sekcije={[{ kljuc: '1', naslov: null, skupine: podatki.skupine }]}
            napreduje={2}
            ekipno={ekipno}
            zacetnaIzbrana={izbrana}
            zacetniPogled={stanje.pogled}
          />
        </VZivoKontekst.Provider>
      </div>
    </>
  )
}
