/* Zapisnik srečanja na tablici (V91): zapis v localStorage ob vsakem dotiku in pošiljanje.

   Ena zahteva naenkrat, brez povezave s ponavljanjem do 15 s (isto kot poteki tekem v
   NapravaStran). Ko zapisnik potrdita obe ekipi, gre namesto vpisa potrditev z istim
   stanjem; brez povezave počaka na tablici in odide sama. */
import { useCallback, useEffect, useReducer, useRef } from 'react'

import { NapakaStreznika } from '../api/odjemalec'
import type { NapravaStanjeDto, StanjeOsnutka } from '../api/tipi'
import { napravaApi } from '../api/zahteve'
import {
  brezPotrditev, jePoslanZapis, preberiZapise, uskladiZapis, zapisiZapise, type ZapisSrecanja,
} from './zapisnik'

const PONOVITEV_MS = 2000
const NAJVEC_PONOVITEV_MS = 15000

export function useZapisnik({ zeton, stanje, zamik, onStanje, onPovezava, opozori }: {
  zeton: string
  stanje: NapravaStanjeDto | null
  zamik: number
  /* odgovor strežnika po potrditvi: naslednje srečanje */
  onStanje: (s: NapravaStanjeDto) => void
  onPovezava: (je: boolean) => void
  opozori: (sporocilo: string) => void
}) {
  /* ref je vir resnice (sinhrono ob vsakem dotiku), stanje samo sproži izris */
  const zapisi = useRef<ZapisSrecanja[]>(preberiZapise())
  const [, izrisi] = useReducer((x: number) => x + 1, 0)
  const posiljam = useRef(false)
  const ponovitev = useRef<number | null>(null)
  const zamikPonovitve = useRef(PONOVITEV_MS)

  const shrani = useCallback((novi: ZapisSrecanja[]) => {
    zapisi.current = novi
    zapisiZapise(novi)
    izrisi()
  }, [])
  const posodobi = useCallback((id: number, f: (x: ZapisSrecanja) => ZapisSrecanja) =>
    shrani(zapisi.current.map((x) => (x.idSrecanja === id ? f(x) : x))), [shrani])

  const posiljaj = useCallback(async () => {
    if (posiljam.current) return
    posiljam.current = true
    try {
      for (;;) {
        const x = zapisi.current.find((z) => !jePoslanZapis(z) && z.zavrnjeno === null)
        if (!x) break
        const { idSrecanja: id, razlicica, stanje: st } = x
        const potrjen = st.potrditev1 && st.potrditev2
        try {
          if (potrjen) {
            const odgovor = await napravaApi.potrdiZapisnik(zeton, id, razlicica, x.razlicicaOdlocitev, st)
            shrani(zapisi.current.filter((z) => z.idSrecanja !== id))
            onStanje(odgovor)
          } else {
            const odgovor = await napravaApi.zapisnik(zeton, id, razlicica, st)
            posodobi(id, (z) => ({ ...z, poslana: Math.max(z.poslana, Math.min(odgovor.razlicica, razlicica)) }))
          }
          onPovezava(true)
          zamikPonovitve.current = PONOVITEV_MS
        } catch (e) {
          if (e instanceof NapakaStreznika && (e.stanje === 409 || e.stanje === 400)) {
            /* Zavrnjena potrditev (organizator je medtem spremenil zapisnik): vpis ostane,
               ekipi potrdita znova. Zavrnjen vpis ostane na tablici za organizatorja. */
            opozori(e.message)
            posodobi(id, (z) => (potrjen ? brezPotrditev(z) : { ...z, zavrnjeno: e.message }))
            continue
          }
          // 404 (tablica ni več povezana) ugotovi in pokaže stran sama
          onPovezava(false)
          if (ponovitev.current === null) {
            ponovitev.current = window.setTimeout(() => {
              ponovitev.current = null
              void posiljaj()
            }, zamikPonovitve.current)
            zamikPonovitve.current = Math.min(NAJVEC_PONOVITEV_MS, zamikPonovitve.current * 2)
          }
          return
        }
      }
    } finally {
      posiljam.current = false
    }
  }, [zeton, shrani, posodobi, onStanje, onPovezava, opozori])

  /* Zapis trenutnega srečanja: usklajen s strežnikom, brez odgovora strežnika (stran
     odprta brez povezave) zadnji, ki je na tablici. */
  const liga = stanje?.liga ?? null
  const dto = liga?.zapisnik ?? null
  const lokalni = (id: number) => zapisi.current.find((x) => x.idSrecanja === id) ?? null
  const uskladi = () =>
    dto && liga ? uskladiZapis(lokalni(dto.idSrecanja), dto, `${liga.miza1} + ${liga.miza2}`, zamik)
      : stanje === null ? zapisi.current.find((x) => x.zavrnjeno === null) ?? null : null
  const zapis = uskladi()

  /* Ob vsakem odgovoru: usklajen zapis na tablico, končana srečanja z nje. Zavrnjen zapis
     istega srečanja poskusi znova, ko ta tablica spet piše. */
  useEffect(() => {
    if (!stanje) return
    const nov = uskladi()
    const ostali = zapisi.current.filter((x) => x.idSrecanja !== nov?.idSrecanja && !jePoslanZapis(x))
    shrani(nov ? [liga?.pise ? { ...nov, zavrnjeno: null } : nov, ...ostali] : ostali)
    void posiljaj()
    // uskladi bere ref in stanje; ob istem stanju ni kaj usklajevati
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stanje])

  /* Kar je ostalo neposlano (stran zaprta brez povezave), gre od odprtja naprej. */
  useEffect(() => {
    void posiljaj()
    return () => {
      if (ponovitev.current !== null) window.clearTimeout(ponovitev.current)
      ponovitev.current = null
    }
  }, [posiljaj])

  const zapisiSpremembo = (f: (x: ZapisSrecanja) => ZapisSrecanja) => {
    const zdaj = uskladi()
    if (!zdaj) return
    shrani([f(zdaj), ...zapisi.current.filter((x) => x.idSrecanja !== zdaj.idSrecanja)])
  }

  return {
    zapis,
    /* srečanja, ki jih strežnik ni sprejel in niso več na vrsti */
    zavrnjen: zapisi.current.find((x) => x.zavrnjeno !== null && x.idSrecanja !== dto?.idSrecanja) ?? null,
    spremeni: (f: (st: StanjeOsnutka) => StanjeOsnutka) => {
      zapisiSpremembo((x) => ({ ...x, stanje: f(x.stanje), razlicica: x.razlicica + 1, zavrnjeno: null }))
      void posiljaj()
    },
    zacni: () => zapisiSpremembo((x) => ({ ...x, zacel: true })),
    pozabi: (id: number) => shrani(zapisi.current.filter((x) => x.idSrecanja !== id)),
  }
}

/* Ali je na tablici zapisnik, ki ga je treba pokazati tudi brez odgovora strežnika. */
export const jeZapisnikNaTablici = () => preberiZapise().some((x) => x.zavrnjeno === null)
