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

   Pokončni zaslon (13. 12. 2026): tekma v igri ima označen prvi servis (Kovačič). Žreb je
   po ogrevanju: »servis« je tekma po ogrevanju brez izbranega servisa, »zreb« isto s
   pritisnjenim Digitalnim žrebom, »potrjeno« je konec, ki ga je potrdil prvi igralec.
   Štetje točk (&nacin=TOCKE) ima ista stanja; predaja in meni gresta skozi njegov meni Več.

   Zaslon čakanja (14. 12. 2026): »caka« = po tekmi 3 : 1 s kartonom, poraženec sodi
   naslednjo; »caka-predaja« = predaja, brez sodnika; »caka-brez-boja«; »caka-ekipno« =
   samo izid ekip; »caka-prazno« = tablica še ni vodila tekme; »caka-brskalnik« in
   »caka-prazno-brskalnik« = isto, Turnirko odprt v zavihku brskalnika.

   14. 12. 2026 (popravki lastnika): »nova« = tekma, ki jo je organizator pravkar poklical
   (brez poteka na napravi in strežniku): začne z zapomnjenim načinom tablice, z
   &porazenec=1 (»Poraženec sodi«) vedno z vpisom niza. S štetjem točk: »vec-pred« = meni
   Več desno zgoraj pred tekmo, »odvzemi-rumeni« = okno za odvzem rumenega, »odvzemi-rdeci«
   = okno rdečega z odvzemom (rdeči dan v nizu, ki teče: kazen se odšteje).

   22. 12. 2026: »organizator« = sodnik je pred 75 s poklical organizatorja (tekma v igri),
   »organizator-odmor« = isto med odmorom (natipkan vpis niza po klicu ostane).

   23. 12. 2026: &baterija=64 = odstotek baterije ob uri na zaslonu čakanja, &polni=1 = se
   polni; brez parametra brskalnik baterije ne pozna (kot Firefox).

   27. 12. 2026: »preizkus« = sodnik je na zaslonu čakanja tapnil Preizkusi sojenje. Med
   njim window.__klic = true postavi na mizo pravo tekmo (preizkus se mora zapreti sam),
   window.__poslano šteje zapise na strežnik (med preizkusom mora ostati 0). &ura=1 pusti
   uro teči (časovniki, odgovor organizatorja).

   Pozor: harness prepiše localStorage naprave mize na tem izvoru (razvojni strežnik). */
import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'

import type { NapravaStanjeDto, PotekDto, SrecanjeNapraveDto, TekmaNapraveDto, ZadnjaTekmaNapraveDto } from '../api/tipi'
import { napravaApi } from '../api/zahteve'
import { prazenPotek, zapisiNapravo, zapisiTekme, zmagovalecTekme } from '../pomozno/naprava'
import { NapravaVsebina } from '../strani/NapravaStran'

const ZDAJ = Date.UTC(2026, 11, 8, 9, 0, 0)
if (!new URLSearchParams(location.search).has('ura')) Date.now = () => ZDAJ
const pred = (sekund: number) => ZDAJ - sekund * 1000

const RAZLICICA = 5

const TEKMA: TekmaNapraveDto = {
  id: 701,
  kategorija: 'Kadeti',
  del: 'Skupina 3 · 2. kolo',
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
  // po ogrevanju, servis še ni izbran
  if (stanje === 'servis' || stanje === 'zreb') return { ...p, zacetekOb: pred(130) }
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
    servisPrvi: 1,
    zacetekOb: pred(794),
  }
  const odmor = (tekma: number, odmor: number): PotekDto =>
    ({ ...igra, zacetekOb: pred(tekma), casovnik: { vrsta: 'ODMOR', zacetekOb: pred(odmor), trajanje: 60 } })
  switch (stanje) {
    case 'organizator':
      return { ...igra, organizatorOb: pred(75) }
    case 'organizator-odmor':
      return { ...odmor(1145, 14), organizatorOb: pred(5) }
    case 'kartoni':
    case 'odvzemi-rumeni':
    case 'odvzemi-rdeci':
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
    case 'potrjeno':
      return { ...igra, nizi: [...igra.nizi, { tocke1: 11, tocke2: 7 }, { tocke1: 12, tocke2: 10 }], zacetekOb: pred(1911) }
    case 'predaja':
      return { ...igra, zacetekOb: pred(1004) }
    default:
      return igra
  }
}

/* Štetje točk (?nacin=TOCKE): isti potek, v nizu, ki se igra, teče 7 : 5. Pred tekmo in
   med ogrevanjem servis še ni izbran (žreb je po ogrevanju). */
function vTocke(p: PotekDto, stanje: string): PotekDto {
  const igra = p.zacetekOb !== null && p.casovnik?.vrsta !== 'OGREVANJE' && stanje !== 'servis' && stanje !== 'zreb'
  const odloceno = zmagovalecTekme(p.nizi, TEKMA.nizovZaZmago) !== null || stanje === 'predaja'
  return {
    ...p,
    nacin: 'TOCKE',
    servisPrvi: igra ? 1 : null,
    tocke: odloceno ? null : igra && !p.casovnik ? { tocke1: 7, tocke2: 5 } : { tocke1: 0, tocke2: 0 },
  }
}

/* Kliki, ki pripravijo lokalno stanje zaslona (števke, popravek, meni). */
const KLIKI: Record<string, [string, number][]> = {
  preizkus: [['.np-cz__preizkus .np-gumb', 0]],
  odmor: [['.np-l__tipka', 0], ['.np-l__tipka', 0]],
  'odmor-veljaven': [['.np-l__tipka', 0], ['.np-l__tipka', 0], ['.np-l__tipka', 6]],
  'odmor-neveljaven': [['.np-l__tipka', 0], ['.np-l__tipka', 0], ['.np-l__tipka', 0], ['.np-l__tipka', 10]],
  popravek: [['.np-l__tocke', 0], ['.np-l__tocke', 1]],
  predaja: [['.np-l__vec', 0], ['.np-l__meni-gumb', 1]],
  vec: [['.np-l__vec', 0]],
  zreb: [['.np-l__zreb-gumb', 0]],
  potrjeno: [['.np-l__potrdi', 0]],
  ekipno: [['.np-srecanje .np-gumb--glavni', 0]],
}

/* Štetje točk ima meni Več v nogi (Plast), predaja je prvi par gumbov strani; pred tekmo
   je Več desno zgoraj. Karton: prvi par v DOM-u je pod števcema (ležeče), drugi v nogi. */
const KLIKI_TOCKE: Record<string, [string, number][]> = {
  ...KLIKI,
  predaja: [['.np-c__vec', 0], ['.np-plast__strani .np-gumb', 1]],
  vec: [['.np-c__vec', 0]],
  'vec-pred': [['.np-glava__vec', 0]],
  'odvzemi-rumeni': [['.np-karton--rumen', 1]],
  'odvzemi-rdeci': [['.np-karton--rdec', 1]],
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

/* Zadnja tekma na zaslonu čakanja: končana pred 3 min 20 s (09.56), trajala 24 min. */
const ZADNJA: ZadnjaTekmaNapraveDto = {
  idTekme: 700, igralec1: 'Žan Kovačič', igralec2: 'Luka Ribič', nizi1: 3, nizi2: 1, ekipno: false, brezBoja: false,
  kategorija: 'Kadeti', del: 'Skupina 3 · 2. kolo',
  prvi: { ime: 'Žan', priimek: 'Kovačič', klub: 'NTK Savinja' },
  drugi: { ime: 'Luka', priimek: 'Ribič', klub: 'NTK Celje' },
  tocke: [{ tocke1: 11, tocke2: 8 }, { tocke1: 9, tocke2: 11 }, { tocke1: 11, tocke2: 7 }, { tocke1: 12, tocke2: 10 }],
  zmagovalec: 1, predaja: false, rumeni1: false, rumeni2: true, rdeci1: 0, rdeci2: 0,
  koncanaObMs: pred(200), trajanjeMs: 24 * 60_000,
}

function zadnjaZa(stanje: string): Pick<NapravaStanjeDto, 'zadnja' | 'prostaOdMs' | 'sodnikNaslednje'> {
  switch (stanje) {
    case 'caka-prazno':
    case 'caka-prazno-brskalnik':
      return { zadnja: null, prostaOdMs: null, sodnikNaslednje: null }
    case 'caka-predaja':
      return {
        zadnja: { ...ZADNJA, nizi1: 1, nizi2: 2, zmagovalec: 2, predaja: true, rumeni2: false,
          tocke: [{ tocke1: 11, tocke2: 8 }, { tocke1: 9, tocke2: 11 }, { tocke1: 6, tocke2: 11 }], trajanjeMs: 17 * 60_000 },
        prostaOdMs: pred(75), sodnikNaslednje: null,
      }
    case 'caka-brez-boja':
      return {
        zadnja: { ...ZADNJA, nizi1: 3, nizi2: 0, brezBoja: true, tocke: [], rumeni2: false, trajanjeMs: null },
        prostaOdMs: pred(30), sodnikNaslednje: null,
      }
    case 'caka-ekipno':
      return {
        zadnja: { ...ZADNJA, ekipno: true, igralec1: 'NTK Savinja', igralec2: 'NTK Celje', nizi1: 3, nizi2: 1,
          kategorija: 'Kadeti ekipno', del: 'Polfinale', prvi: { ime: null, priimek: 'NTK Savinja', klub: null },
          drugi: { ime: null, priimek: 'NTK Celje', klub: null }, tocke: [], rumeni2: false, trajanjeMs: null },
        prostaOdMs: pred(400), sodnikNaslednje: null,
      }
    default:
      return { zadnja: ZADNJA, prostaOdMs: pred(200), sodnikNaslednje: 'Luka Ribič' }
  }
}

/* kot pomozno/zaklepNaprave.ts: zastavica nameščene aplikacije za ta zavihek */
const KLJUC_APLIKACIJE = 'turnirko-naprava-aplikacija'

let pripravljeno: string | null = null
const okno = window as unknown as { __pripravljeno?: boolean; __klic?: boolean; __poslano?: number }

/* Tekma in potek na napravi pred prvim izrisom; napravaApi iz pomnilnika. */
function pripravi(stanje: string, tocke: boolean, porazenec: boolean) {
  if (pripravljeno === stanje + tocke + porazenec) return
  pripravljeno = stanje + tocke + porazenec
  okno.__pripravljeno = false
  const brez = stanje === 'brez-povezave'
  const potek = tocke ? vTocke(potekZa(stanje), stanje) : potekZa(stanje)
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
    // rdeči karton Ribiča je bil dan v nizu, ki teče (3. niz, indeks 2)
    ...(stanje === 'odvzemi-rdeci' ? { rdeciVNizih: { 2: { 1: 2 } } } : {}),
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
  if (stanje === 'nova') {
    zapisiTekme([])
    stanjeMize = () => ({ ...osnova(), tekma: { ...TEKMA, potek: null, razlicica: 0 }, porazenecSodi: porazenec })
  }
  if (stanje === 'ekipno') {
    zapisiTekme([])
    stanjeMize = () => ({ ...osnova(), tekma: null, srecanje: SRECANJE })
  }
  if (stanje.startsWith('caka') || stanje === 'preizkus') {
    zapisiTekme([])
    stanjeMize = () => ({
      ...osnova(),
      tekma: okno.__klic ? { ...TEKMA, potek: null, razlicica: 0, poklicanaOb: '2026-12-08T10:00:00' } : null,
      ...zadnjaZa(stanje === 'preizkus' ? 'caka-prazno' : stanje),
    })
    // brezglavi Chrome je vedno »brskalnik«; razen v caka-brskalnik je Turnirko kot nameščena aplikacija
    if (stanje.endsWith('-brskalnik')) sessionStorage.removeItem(KLJUC_APLIKACIJE)
    else sessionStorage.setItem(KLJUC_APLIKACIJE, '1')
  }
  const ni = () => Promise.reject(new TypeError('Failed to fetch'))
  napravaApi.stanje = async () => (brez ? ni() : stanjeMize())
  okno.__poslano = 0
  const zapisano = () => {
    okno.__poslano = (okno.__poslano ?? 0) + 1
  }
  napravaApi.potek = async (_z, _t, _i, razlicica) => {
    zapisano()
    return brez ? ni() : { razlicica }
  }
  napravaApi.konec = async () => {
    zapisano()
    return brez ? ni() : { ...stanjeMize(), tekma: null }
  }
}

/* Baterija brskalnika, na katerem teče harness, ne sme v posnetek. */
function pripraviBaterijo(odstotek: string | null, polni: boolean) {
  const upravitelj = Object.assign(new EventTarget(), { level: Number(odstotek) / 100, charging: polni })
  Object.defineProperty(navigator, 'getBattery', {
    configurable: true,
    value: odstotek === null ? undefined : async () => upravitelj,
  })
}

const pocakaj = (ms: number) => new Promise((r) => window.setTimeout(r, ms))

export default function NapravaListekPosnetki() {
  const [iskanje] = useSearchParams()
  const stanje = iskanje.get('stanje') ?? 'pred'
  const tocke = iskanje.get('nacin') === 'TOCKE'
  pripravi(stanje, tocke, iskanje.get('porazenec') === '1')
  pripraviBaterijo(iskanje.get('baterija'), iskanje.get('polni') === '1')

  useEffect(() => {
    let ziv = true
    void (async () => {
      await pocakaj(400)
      for (const [izbirnik, n] of (tocke ? KLIKI_TOCKE : KLIKI)[stanje] ?? []) {
        if (!ziv) return
        document.querySelectorAll<HTMLElement>(izbirnik)[n]?.click()
        await pocakaj(120)
      }
      if (ziv) okno.__pripravljeno = true
    })()
    return () => {
      ziv = false
    }
  }, [stanje, tocke])

  return <NapravaVsebina />
}
