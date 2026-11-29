/* Prikazni harness za posnetek sodniškega listka, iz katerega simulacija branja
   (zaledje: SimuliraneFotografijeTest, resources/branje/listek-5-nizov.png) riše
   fotografije. Samo za razvoj: /dev/listek, naloži se leno in samo, kadar
   import.meta.env.DEV (glej App.tsx). Brez prijave in omrežja; podatki so fiksni.

   Posnetek: brezglavi Chrome, deviceScaleFactor 3 (11,34 px/mm), izrez elementa
   .listek. Listek je prvi na listu A4, zato ima desno in spodaj črtkani rez kot
   pri tisku. Ob spremembi postavitve listka posnemi znova in preveri simulacijo.

   Parametri:
     miza=<n>    natisnjena številka mize v okencu (privzeto prazno okence)
     nizov=<n>   največ nizov (privzeto 5; 3 in 7 za meritev višine vrstic)
     dolgo=1     dolga imena, klubi in dogodek (preverba odreza in prelivanja)
     klub=0      brez klubov (listek, kot je bil pred 29. 11. 2026) */
import { useSearchParams } from 'react-router-dom'

import { Listek, type ListekPodatki } from '../komponente/Listek'

const PODATKI: ListekPodatki = {
  dogodek: '3. OT Savinja – preizkus branja',
  kategorija: 'U19 mladinci · Moški',
  skupina: 'A',
  faza: '2. kolo',
  steviloNizov: 5,
  miza: null,
  idTekme: 3,
  // vsebina kot iz SkrivnostListka: 8 znakov base32 (skrivnost tu ni prava)
  kodaQr: 'TK:3:ABCD2345',
  stran1: { ime: 'Nik Horvat', klubi: ['Žalec'] },
  stran2: { ime: 'Tim Kranjc', klubi: ['Krka Novo Mesto'] },
}

const DOLGO: Partial<ListekPodatki> = {
  dogodek: '1. otroški turnir NTZS za U-13, Kidričevo, 19. 9. 2026',
  kategorija: 'Kadeti in kadetinje U15 · Mešano',
  stran1: { ime: 'Aleksandra Novak-Kovačič', klubi: ['Fužinar Ravne na Koroškem'] },
  stran2: { ime: 'Jure Potočnik / Gal Mlakar', klubi: ['Kajuh-Slovan', 'Sobota, Murska Sobota'] },
}

function brezKluba(podatki: ListekPodatki): ListekPodatki {
  return { ...podatki, stran1: { ime: podatki.stran1.ime }, stran2: { ime: podatki.stran2.ime } }
}

export default function ListekPosnetek() {
  const [parametri] = useSearchParams()
  const miza = parametri.get('miza')
  const nizov = Number(parametri.get('nizov') ?? 5)
  const podatki: ListekPodatki = {
    ...PODATKI,
    ...(parametri.get('dolgo') === '1' ? DOLGO : {}),
    steviloNizov: nizov > 0 ? nizov : 5,
    miza: miza ? Number(miza) : null,
  }
  return (
    <div className="listki-listi">
      <section className="listki-list" aria-label="Listek za posnetek">
        <Listek podatki={parametri.get('klub') === '0' ? brezKluba(podatki) : podatki} />
      </section>
    </div>
  )
}
