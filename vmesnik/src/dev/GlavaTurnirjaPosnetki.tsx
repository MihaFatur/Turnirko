/* Prikazni harness za posnetke glave turnirja in predala »Uredi turnir«
   (design_handoff_glava_turnirja, DESIGN.md 4f). Samo za razvoj: naloži se leno in
   samo, kadar import.meta.env.DEV (glej App.tsx).

     /dev/glava-turnirja?stanje=<ključ iz STANJA>&naprava=namizje|telefon

   Izriše pravo stran TurnirStran v skupni postavitvi, brez strežnika: klice API
   nadomestijo podatki iz glavaTurnirjaPodatki.ts, prijavo pa pravi postopek
   prijave z lažnim odgovorom, zato je tudi glava strani prava. O postavitvi odloča
   širina okna (telefon ≤ 640 px); parameter naprava je samo oznaka posnetka. */
import { useEffect, useRef } from 'react'
import { Route, Routes, useSearchParams } from 'react-router-dom'

import { nastaviPoverilnice } from '../api/odjemalec'
import { authApi, branjeListkovApi, dogodkiApi, stupaApi, turnirjiApi } from '../api/zahteve'
import { useAvtentikacija } from '../avtentikacija/AvtentikacijaKontekst'
import { TurnirStran } from '../strani/TurnirStran'
import { ID_TURNIRJA, STANJA, mrezaKategorije, uporabnikStanja } from './glavaTurnirjaPodatki'

const stanjeIzNaslova = () =>
  STANJA[new URLSearchParams(window.location.search).get('stanje') ?? ''] ?? STANJA['v-teku']

/* Logotip iz predaje (kvadrat s križem): slike na strežniku tu ni. */
const LOGOTIP =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 104 104"><path d="M1 1h102v102H1zM52 1v102M1 52h102" fill="#EDE7DF" stroke="#14110F" stroke-width="2"/></svg>',
  )

authApi.jaz = async () => {
  const uporabnik = uporabnikStanja(stanjeIzNaslova().vloga)
  if (!uporabnik) throw new Error('gost')
  return uporabnik
}
turnirjiApi.najdi = async () => stanjeIzNaslova().turnir
turnirjiApi.dogodki = () => {
  const { dogodki } = stanjeIzNaslova()
  if (dogodki === 'nalaganje') return new Promise(() => {})
  if (dogodki === 'napaka') return Promise.reject(new Error('posnetek napake'))
  return Promise.resolve(dogodki)
}
turnirjiApi.pokrovitelji = async () => []
dogodkiApi.mreza = async (id) => {
  const { dogodki } = stanjeIzNaslova()
  const dogodek = Array.isArray(dogodki) ? dogodki.find((d) => d.id === id) : undefined
  if (!dogodek) throw new Error('dogodka ni')
  return mrezaKategorije(dogodek)
}
stupaApi.povzetekPrepisa = async () => stanjeIzNaslova().prepis
branjeListkovApi.stanje = async () => ({ omogoceno: true, razlog: null })

export default function GlavaTurnirjaPosnetki() {
  const [parametri] = useSearchParams()
  const kljuc = parametri.get('stanje') ?? 'v-teku'
  const stanje = STANJA[kljuc] ?? STANJA['v-teku']
  const { uporabnik, prijava } = useAvtentikacija()
  const pripravljen = (uporabnik?.vloga ?? 'GOST') === stanje.vloga
  const prijavljenKot = useRef<string | null>(null)

  useEffect(() => {
    if (stanje.vloga === 'GOST' || prijavljenKot.current === stanje.vloga) return
    prijavljenKot.current = stanje.vloga
    void prijava('posnetek', 'posnetek').then(() => {
      /* Lažnih poverilnic ne sme dobiti ne strežnik ne naslednja stran zavihka. */
      nastaviPoverilnice(null)
      sessionStorage.removeItem('turnirko-poverilnice')
    })
  }, [stanje.vloga, prijava])

  /* Predal odpre pravi klik, da posnetek preveri tudi to pot. */
  useEffect(() => {
    if (!stanje.predal || !pripravljen) return
    const casovnik = window.setInterval(() => {
      const gumb = [...document.querySelectorAll<HTMLButtonElement>('[aria-haspopup="dialog"]')].find(
        (g) => g.textContent === 'Uredi turnir',
      )
      if (!gumb) return
      window.clearInterval(casovnik)
      gumb.focus()
      gumb.click()
    }, 50)
    return () => window.clearInterval(casovnik)
  }, [kljuc, stanje.predal, pripravljen])

  useEffect(() => {
    const casovnik = window.setInterval(() => {
      const slika = document.querySelector<HTMLImageElement>('.logotip-tekmovanja')
      if (slika && slika.src !== LOGOTIP) slika.src = LOGOTIP
    }, 50)
    return () => window.clearInterval(casovnik)
  }, [])

  if (!pripravljen) {
    /* Odjave ne sprožimo sami: ta izbriše tudi neposlane fotografije listkov. */
    return uporabnik && stanje.vloga === 'GOST' ? <p>Za pogled gosta se odjavi.</p> : null
  }
  return (
    /* TurnirStran bere id iz naslova, razvojna pot pa ga nima: ugnezdene poti ga
       dodajo, ne da bi se naslov v brskalniku spremenil. */
    <Routes location={`/dev/glava-turnirja/${ID_TURNIRJA}`}>
      <Route path=":id" element={<TurnirStran key={kljuc} />} />
    </Routes>
  )
}
