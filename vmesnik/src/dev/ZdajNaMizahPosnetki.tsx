/* Prikazni harness za posnetke bloka »Zdaj na mizah« (design_handoff_zdaj_na_mizah,
   DESIGN.md 5n). Samo za razvoj: naloži se leno in samo, kadar import.meta.env.DEV
   (glej App.tsx).

     /dev/zdaj-na-mizah?stanje=<ključ iz STANJA>
     /dev/zdaj-na-mizah                            izidi se spreminjajo sami

   Izriše pravo stran TurnirStran v skupni postavitvi, brez strežnika: klice API nadomestijo
   podatki iz zdajNaMizahPodatki.ts. Zavihek, mizo in iskanje odpre pravi klik oziroma vnos,
   da posnetek preveri tudi to pot. */
import { useEffect } from 'react'
import { Route, Routes, useSearchParams } from 'react-router-dom'

import type { TekmaVZivoDto } from '../api/tipi'
import { mizeApi, turnirjiApi } from '../api/zahteve'
import { TurnirStran } from '../strani/TurnirStran'
import { DOGODKI, STANJA, TURNIR } from './zdajNaMizahPodatki'

const kljucIzNaslova = () => new URLSearchParams(window.location.search).get('stanje')
const stanjeIzNaslova = () => STANJA[kljucIzNaslova() ?? 'zaprto'] ?? STANJA.zaprto

turnirjiApi.najdi = async () => TURNIR
turnirjiApi.dogodki = async () => DOGODKI
turnirjiApi.pokrovitelji = async () => []

const zacetek = performance.now()
/* Brez ključa stanja dobi ob vsakem branju nekaj miz novo točko. */
let zive: TekmaVZivoDto[] = STANJA.zaprto.tekme
function naslednjaTocka(t: TekmaVZivoDto): TekmaVZivoDto {
  if (!t.tocke || Math.max(t.tocke.tocke1, t.tocke.tocke2) >= 10 || Math.random() < 0.6) return t
  const prvi = Math.random() < 0.5
  return { ...t, tocke: { tocke1: t.tocke.tocke1 + (prvi ? 1 : 0), tocke2: t.tocke.tocke2 + (prvi ? 0 : 1) } }
}
mizeApi.vZivo = async () => {
  if (kljucIzNaslova() === null) return (zive = zive.map(naslednjaTocka))
  const { tekme, konecCez, miza } = stanjeIzNaslova()
  const konec = konecCez !== undefined && performance.now() - zacetek > konecCez * 1000
  return konec ? tekme.filter((t) => t.miza !== miza) : tekme
}
mizeApi.dvorana = async () => stanjeIzNaslova().dvorana

const vpisi = (polje: HTMLInputElement, besedilo: string) => {
  /* React sledi vrednosti prek lastnega nastavljalnika; mimo njega vpisa ne opazi. */
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(polje, besedilo)
  polje.dispatchEvent(new Event('input', { bubbles: true }))
}

export default function ZdajNaMizahPosnetki() {
  const [parametri] = useSearchParams()
  const kljuc = parametri.get('stanje')

  useEffect(() => {
    const { odprt, miza, iskanje } = stanjeIzNaslova()
    if (!odprt) return
    const casovnik = window.setInterval(() => {
      const preklop = document.querySelector<HTMLButtonElement>('.zdaj-na-mizah__preklop')
      if (!preklop) return
      if (preklop.getAttribute('aria-expanded') === 'false') {
        preklop.click()
        return
      }
      const gumb = document.querySelector<HTMLButtonElement>(`.dvorana__gumb[data-miza="${miza}"]`)
      const polje = document.querySelector<HTMLInputElement>('.zdaj-na-mizah__polje input')
      if ((miza && !gumb) || !polje) return
      window.clearInterval(casovnik)
      gumb?.click()
      if (iskanje) vpisi(polje, iskanje)
    }, 100)
    return () => window.clearInterval(casovnik)
  }, [kljuc])

  return (
    /* TurnirStran bere id iz naslova, razvojna pot pa ga nima: ugnezdene poti ga
       dodajo, ne da bi se naslov v brskalniku spremenil. */
    <Routes location={`/dev/zdaj-na-mizah/${TURNIR.id}`}>
      <Route path=":id" element={<TurnirStran key={kljuc} />} />
    </Routes>
  )
}
