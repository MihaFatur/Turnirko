/* Prikazni harness za posnetke prenove naprave mize v »Listek« (design_handoff_naprava_listek,
   razdelek »Obvezno: primerjava s posnetki«). Samo za razvoj: /dev/naprava-listek, naloži
   se leno in samo, kadar import.meta.env.DEV (glej App.tsx).

     /dev/naprava-listek?stanje=<stanje>&naprava=tablica|telefon

   Izriše pravo stran NapravaStran (z zaslonom Listek), brez strežnika in prijave: napravaApi
   odgovarja iz pomnilnika, tekma s potekom je pred prvim izrisom zapisana v localStorage
   naprave (kot bi jo naprava shranila sama). Ura je zamrznjena: Date.now() vrne ZDAJ, zato
   časovniki tiktakajo, a čas stoji; vsi časi so odmiki od ZDAJ. Lokalno stanje zaslona
   (natipkane števke, popravek, meni Več, predaja) se pripravi s pravimi kliki. Velikost okna
   odloča o postavitvi (telefon ≤ 640 px), parameter naprava je samo za oznako posnetka.
   Ko je stanje pripravljeno, je window.__pripravljeno = true.

   Poleg 15 stanj predaje je še stanje »ekipno« (ni na posnetkih): ekipno srečanje 2 : 1,
   naprava začne tretjo tekmo; gost X ima rumeni karton iz prve tekme, zato je na listku
   že označen, v glavi je izid srečanja namesto kategorije.

   Pozor: harness prepiše localStorage naprave mize na tem izvoru (razvojni strežnik). */
import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'

import type { NapravaStanjeDto, PotekDto, SrecanjeNapraveDto, TekmaNapraveDto } from '../api/tipi'
import { napravaApi } from '../api/zahteve'
import { prazenPotek, zapisiNapravo, zapisiTekme } from '../pomozno/naprava'
import { NapravaStran } from '../strani/NapravaStran'

const ZDAJ = Date.UTC(2026, 11, 8, 9, 0, 0)
Date.now = () => ZDAJ
const pred = (sekund: number) => ZDAJ - sekund * 1000

const RAZLICICA = 5

const TEKMA: TekmaNapraveDto = {
  id: 701,
  kategorija: 'Kadeti',
  del: '2. kolo · Skupina 3',
  steviloNizov: 5,
  nizovZaZmago: 3,
  dvojice: false,
  igralec1: { ime: 'Žan', priimek: 'Kovačič', klub: 'NTK Savinja' },
  igralec2: { ime: 'Luka', priimek: 'Ribič', klub: 'NTK Celje' },
  sodnik: null,
  poklicanaOb: null,
  potek: null,
  razlicica: RAZLICICA,
}

/* Potek po tabeli stanj v README predaje. */
function potekZa(stanje: string): PotekDto {
  const p = prazenPotek()
  if (stanje === 'pred') return p
  if (stanje === 'ni-prisel') return { ...p, niPrisel: 2 }
  if (stanje === 'ogrevanje') {
    return { ...p, zacetekOb: pred(37), casovnik: { vrsta: 'OGREVANJE', zacetekOb: pred(37), trajanje: 120 } }
  }
  const igra: PotekDto = {
    ...p,
    nizi: [{ tocke1: 11, tocke2: 8 }, { tocke1: 9, tocke2: 11 }],
    timeout2: true,
    timeoutNiz2: 2,
    rumeni1: true,
    zacetekOb: pred(794),
  }
  const odmor = (tekma: number, odmor: number): PotekDto =>
    ({ ...igra, zacetekOb: pred(tekma), casovnik: { vrsta: 'ODMOR', zacetekOb: pred(odmor), trajanje: 60 } })
  switch (stanje) {
    case 'kartoni':
      return { ...igra, rumeni2: true, rdeci2: 1 }
    case 'timeout':
      return {
        ...igra,
        zacetekOb: pred(1004),
        timeout1: true,
        timeoutNiz1: 3,
        casovnik: { vrsta: 'TIMEOUT_1', zacetekOb: pred(22), trajanje: 60 },
      }
    case 'odmor-prazno':
      return odmor(1139, 8)
    case 'odmor':
      return odmor(1145, 14)
    case 'odmor-veljaven':
    case 'odmor-neveljaven':
      return odmor(1150, 19)
    case 'popravek':
      return { ...igra, nizi: [...igra.nizi, { tocke1: 11, tocke2: 7 }], zacetekOb: pred(1402) }
    case 'konec':
      return { ...igra, nizi: [...igra.nizi, { tocke1: 11, tocke2: 7 }, { tocke1: 12, tocke2: 10 }], zacetekOb: pred(1911) }
    case 'predaja':
      return { ...igra, zacetekOb: pred(1004) }
    default:
      return igra
  }
}

/* Kliki, ki pripravijo lokalno stanje zaslona (števke, popravek, meni). */
const KLIKI: Record<string, [string, number][]> = {
  odmor: [['.np-l__desno .np-l__tipka', 0], ['.np-l__desno .np-l__tipka', 0]],
  'odmor-veljaven': [['.np-l__desno .np-l__tipka', 0], ['.np-l__desno .np-l__tipka', 0], ['.np-l__desno .np-l__tipka', 6]],
  'odmor-neveljaven': [['.np-l__desno .np-l__tipka', 0], ['.np-l__desno .np-l__tipka', 0], ['.np-l__desno .np-l__tipka', 0],
    ['.np-l__desno .np-l__tipka', 10]],
  popravek: [['.np-l__tocke', 0], ['.np-l__tocke', 1]],
  predaja: [['.np-l__vec', 0], ['.np-l__meni-gumb', 1]],
  vec: [['.np-l__vec', 0]],
  ekipno: [['.np-srecanje .np-gumb--glavni', 0]],
}

const igralec = (priimek: string, ime: string, klub: string) => ({ ime, priimek, klub })
const SRECANJE: SrecanjeNapraveDto = {
  idTekme: 702, idSrecanja: 31, kategorija: 'Kadeti ekipno', del: 'Polfinale', ekipa1: 'NTK Savinja', ekipa2: 'NTK Celje',
  prag: 3, dobljene1: 2, dobljene2: 1, steviloNizov: 5, nizovZaZmago: 3, miza: 7, miza2: null, postava: null,
  igre: [
    { id: 801, zaporedje: 1, oznaka: 'A-X', dvojice: false, igralec1: igralec('Kovačič', 'Žan', 'NTK Savinja'),
      igralec2: igralec('Ribič', 'Luka', 'NTK Celje'), stanje: 'KONCANA', nizi1: 3, nizi2: 1, miza: 7,
      potek: { ...prazenPotek(), rumeni2: true }, razlicica: 9 },
    { id: 802, zaporedje: 2, oznaka: 'B-Y', dvojice: false, igralec1: igralec('Zupan', 'Nik', 'NTK Savinja'),
      igralec2: igralec('Kos', 'Jan', 'NTK Celje'), stanje: 'KONCANA', nizi1: 1, nizi2: 3, miza: 7, potek: null, razlicica: 7 },
    { id: 803, zaporedje: 3, oznaka: 'B-X', dvojice: false, igralec1: igralec('Zupan', 'Nik', 'NTK Savinja'),
      igralec2: igralec('Ribič', 'Luka', 'NTK Celje'), stanje: 'KONCANA', nizi1: 3, nizi2: 0, miza: 7, potek: null, razlicica: 6 },
    { id: 804, zaporedje: 4, oznaka: 'C-X', dvojice: false, igralec1: igralec('Horvat', 'Tim', 'NTK Savinja'),
      igralec2: igralec('Ribič', 'Luka', 'NTK Celje'), stanje: 'CAKA', nizi1: 0, nizi2: 0, miza: null, potek: null, razlicica: 0 },
  ],
}

let pripravljeno: string | null = null
const okno = window as unknown as { __pripravljeno?: boolean }

/* Tekma in potek na napravi pred prvim izrisom; napravaApi iz pomnilnika. */
function pripravi(stanje: string) {
  if (pripravljeno === stanje) return
  pripravljeno = stanje
  okno.__pripravljeno = false
  const brez = stanje === 'brez-povezave'
  const potek = potekZa(stanje)
  zapisiNapravo({ zeton: 'harness', miza: 7, imeTurnirja: 'Turnir za posnetke', veljaDo: '2026-12-31' })
  zapisiTekme([{
    tekma: { ...TEKMA, potek },
    potek,
    // brez povezave čaka ena sprememba na pošiljanje
    razlicica: brez ? RAZLICICA + 1 : RAZLICICA,
    poslana: RAZLICICA,
    konec: null,
    zavrnjeno: null,
    shranjenoOb: ZDAJ,
  }])
  const osnova = (): NapravaStanjeDto => ({
    miza: 7,
    imeTurnirja: 'Turnir za posnetke',
    vklopljeno: true,
    casStreznika: ZDAJ,
    tekma: { ...TEKMA, potek },
    srecanje: null,
    opomba: null,
    zadnja: null,
  })
  let stanjeMize = osnova
  if (stanje === 'ekipno') {
    zapisiTekme([])
    stanjeMize = () => ({ ...osnova(), tekma: null, srecanje: SRECANJE })
  }
  const ni = () => Promise.reject(new TypeError('Failed to fetch'))
  napravaApi.stanje = async () => (brez ? ni() : stanjeMize())
  napravaApi.potek = async (_z, _t, _i, razlicica) => (brez ? ni() : { razlicica })
  napravaApi.konec = async () => (brez ? ni() : { ...stanjeMize(), tekma: null })
}

const pocakaj = (ms: number) => new Promise((r) => window.setTimeout(r, ms))

export default function NapravaListekPosnetki() {
  const [iskanje] = useSearchParams()
  const stanje = iskanje.get('stanje') ?? 'pred'
  pripravi(stanje)

  useEffect(() => {
    let ziv = true
    void (async () => {
      await pocakaj(400)
      for (const [izbirnik, n] of KLIKI[stanje] ?? []) {
        if (!ziv) return
        document.querySelectorAll<HTMLElement>(izbirnik)[n]?.click()
        await pocakaj(120)
      }
      if (ziv) okno.__pripravljeno = true
    })()
    return () => {
      ziv = false
    }
  }, [stanje])

  return <NapravaStran />
}
