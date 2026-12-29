/* Pomozne funkcije za oblikovanje vrednosti za prikaz. */

/* "2026-04-12" -> "12. 4. 2026"; null/undefined -> prazen niz. */
export function oblikujDatum(datum: string | null | undefined): string {
  if (!datum) return ''
  const [leto, mesec, dan] = datum.split('-').map(Number)
  if (!leto || !mesec || !dan) return datum
  return `${dan}. ${mesec}. ${leto}`
}

/* "2026-04-12" -> "12. 4."; letnica odpade, kadar stoji datum v vrstici stanja
   ("Naslednje kolo 21. 2.") in je sezona ze zapisana v nadnaslovu. */
export function oblikujDanMesec(datum: string | null | undefined): string {
  if (!datum) return ''
  const [, mesec, dan] = datum.split('-').map(Number)
  if (!mesec || !dan) return datum
  return `${dan}. ${mesec}.`
}

/* "2026-08-04" -> "4. avg"; kratka oblika za mono vrstice, kjer je prostora
   za dva podatka in ne za cel datum (seznam medsebojnih tekem, naslednje kolo).
   Velike crke doda slog, ne ta funkcija. */
export function oblikujDanKratekMesec(datum: string | null | undefined): string {
  if (!datum) return ''
  const [, mesec, dan] = datum.split('-').map(Number)
  if (!mesec || !dan) return datum
  return `${dan}. ${KRATKI_MESECI[mesec - 1] ?? ''}`
}

const KRATKI_MESECI = [
  'jan', 'feb', 'mar', 'apr', 'maj', 'jun',
  'jul', 'avg', 'sep', 'okt', 'nov', 'dec',
]

const DNEVI = ['ned', 'pon', 'tor', 'sre', 'čet', 'pet', 'sob']

/* Termin kola iz ISO datuma-časa: "ned, 12. okt · 18.00".

   Dan v tednu je spredaj, ker gledalec kolo išče po dnevu ("naslednjo nedeljo")
   in ne po datumu. Ura 00:00 pomeni, da je organizator ni vpisal — takrat
   odpade, ne izpiše se "0.00". Letnica ni v izpisu: sezona stoji v nadnaslovu,
   v vrstici kola pa je odveč. */
export function oblikujTermin(iso: string | null | undefined): string {
  if (!iso) return ''
  const [d, t] = iso.split('T')
  const [leto, mesec, dan] = d.split('-').map(Number)
  if (!leto || !mesec || !dan) return ''
  /* UTC, da poletni/zimski čas datuma ne premakne za dan nazaj. */
  const dnevVTednu = DNEVI[new Date(Date.UTC(leto, mesec - 1, dan)).getUTCDay()] ?? ''
  const datum = `${dnevVTednu}, ${dan}. ${KRATKI_MESECI[mesec - 1] ?? ''}`
  const ura = oblikujUro(t)
  return ura ? `${datum} · ${ura}` : datum
}

/* Ura iz ISO datuma-časa ali iz same ure ("18:30") v slovenskem zapisu:
   "18.30". Ura 00:00 pomeni »ura ni določena« in vrne prazen niz. */
export function oblikujUro(cas: string | null | undefined): string {
  if (!cas) return ''
  const ura = (cas.includes('T') ? cas.split('T')[1] : cas).slice(0, 5)
  return ura.length === 5 && ura !== '00:00' ? ura.replace(':', '.') : ''
}

/* Obdobje turnirja: en datum, "od - do" ali prazen niz. */
export function oblikujObdobje(zacetek: string | null, konec: string | null): string {
  const od = oblikujDatum(zacetek)
  const dokler = oblikujDatum(konec)
  if (od && dokler && od !== dokler) return `${od} – ${dokler}`
  return od || dokler
}

/* Obdobje v mono vrstici telefona: "5. 9.", "13.–14. 8.", "30. 8. – 1. 9."
   Kadar sta datuma v istem mesecu, se ponovi samo dan - v vrstico gresta
   obdobje IN kraj, za dva cela datuma pa prostora ni. Letnica je privzeto
   odvec (seznam je tekoc), na strani turnirja pa jo zahtevamo izrecno. */
export function oblikujObdobjeKratko(
  zacetek: string | null,
  konec: string | null,
  zLetom = false,
): string {
  const od = razstaviDatum(zacetek)
  const dokler = razstaviDatum(konec)
  const letnica = (leto: number) => (zLetom ? ` ${leto}` : '')

  if (od && dokler && (od.leto !== dokler.leto || od.mesec !== dokler.mesec || od.dan !== dokler.dan)) {
    if (od.leto === dokler.leto && od.mesec === dokler.mesec) {
      return `${od.dan}.–${dokler.dan}. ${od.mesec}.${letnica(od.leto)}`
    }
    const prvi = `${od.dan}. ${od.mesec}.${od.leto !== dokler.leto ? ` ${od.leto}` : ''}`
    return `${prvi} – ${dokler.dan}. ${dokler.mesec}.${letnica(dokler.leto)}`
  }

  const en = od ?? dokler
  return en ? `${en.dan}. ${en.mesec}.${letnica(en.leto)}` : ''
}

function razstaviDatum(datum: string | null): { leto: number; mesec: number; dan: number } | null {
  if (!datum) return null
  const [leto, mesec, dan] = datum.split('-').map(Number)
  if (!leto || !mesec || !dan) return null
  return { leto, mesec, dan }
}

/* Datumski blok v seznamu (dan nad kratico meseca). Brez datuma vrne crtico,
   da vrstica ohrani visino in poravnavo s sosednjimi. */
const MESECI = ['JAN', 'FEB', 'MAR', 'APR', 'MAJ', 'JUN', 'JUL', 'AVG', 'SEP', 'OKT', 'NOV', 'DEC']

export function datumskiBlok(datum: string | null): { dan: string; mesec: string } {
  if (!datum) return { dan: '—', mesec: '' }
  const [, mesec, dan] = datum.split('-').map(Number)
  if (!mesec || !dan) return { dan: '—', mesec: '' }
  return { dan: String(dan).padStart(2, '0'), mesec: MESECI[mesec - 1] ?? '' }
}

/* "2026-04" -> "APR"; oznaka stolpca v grafu mesecnega izkupicka. */
export function oznakaMeseca(mesec: string): string {
  const st = Number(mesec.split('-')[1])
  return MESECI[st - 1] ?? mesec
}

/* Sezona, ki ji pripada datum: "2025-10-04" -> "2025/26", "2026-04-19" ->
   "2025/26". Turnir sezone ne nosi kot polje (nosi jo liga), filter nad
   seznamom pa jo potrebuje - sicer bi gledalec 326 uvozenih turnirjev lahko
   locil samo po posameznem datumu.

   Rez je 1. julij: uvozena zgodovina NTZS se zacne najprej sredi septembra in
   konca najkasneje sredi junija, zato skozi rez ne pade nobeno tekmovanje.
   Brez datuma sezone ni - turnir tak preprosto ni v nobeni skupini. */
export function sezonaIzDatuma(datum: string | null | undefined): string | null {
  const razstavljen = razstaviDatum(datum ?? null)
  if (!razstavljen) return null
  const zacetna = razstavljen.mesec >= 7 ? razstavljen.leto : razstavljen.leto - 1
  return `${zacetna}/${String((zacetna + 1) % 100).padStart(2, '0')}`
}

/* Ali je racun za ceno Premium (CenikStoritev na zaledju, odlocitev lastnika
   17.-23. 9. 2026) "starejsi od 21": starost se meri na 31. december leta, v
   katerem se SEZONA zacne (isti rez kot zgoraj, isto pravilo kot
   StarostniPas.izpelji) - NE tocna starost danes kot funkcija starost() v
   PrijavaOkno.tsx (tista meri natancno leto, ker ureja prag skrbnika).
   Meja je OSTRA: dopolnjenih 21 let v sezoni je ze CLANI, ne vec U21. Samo za
   takojsen predogled cene v obrazcu - zaledje ob placilu prera racuna znova. */
export function jeStarejsiOd21ZaCeno(datumRojstva: string | null): boolean | null {
  const razstavljen = razstaviDatum(datumRojstva)
  if (!razstavljen) return null
  const danes = new Date()
  const zacetnoLetoSezone = danes.getMonth() + 1 >= 7 ? danes.getFullYear() : danes.getFullYear() - 1
  return zacetnoLetoSezone - razstavljen.leto >= 21
}

/* "3.99" -> "3,99 €" - edino mesto, kjer se cena paketa izpiše kot besedilo
   (PrijavaOkno, NarocninaStran). */
export function oblikujCeno(znesek: number): string {
  return znesek.toLocaleString('sl-SI', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'
}

/* Današnji koledarski dan v ISO obliki po uporabnikovi uri ("2026-09-24"). */
export function danesIso(): string {
  const d = new Date()
  const mesec = String(d.getMonth() + 1).padStart(2, '0')
  const dan = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mesec}-${dan}`
}

/* Koliko mesecev nazaj seže »v zadnjih mesecih«: seznami turnirjev in lig
   skrijejo, kar je starejše, za gumb »Pokaži starejše«. */
export const MESECEV_SVEZINE = 3

/* Datum (ISO) pred tremi meseci. Če prejšnji mesec nima tistega dne (31. 12. →
   30. 9.), vzame njegov zadnji dan in ne prelije v naslednji mesec. */
export function mejaSvezine(danes: string): string {
  const [leto, mesec, dan] = danes.split('-').map(Number)
  const konecMeseca = new Date(leto, mesec - MESECEV_SVEZINE, 0)
  const d = new Date(
    konecMeseca.getFullYear(),
    konecMeseca.getMonth(),
    Math.min(dan, konecMeseca.getDate()),
  )
  const mes = String(d.getMonth() + 1).padStart(2, '0')
  const dn = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mes}-${dn}`
}

/* Koledarskih dni od `od` do `dokler` (oba ISO "YYYY-MM-DD"), negativno, če je
   `dokler` pred `od`; null, če kateri datum ni berljiv. Računa v UTC, da
   prehod na poletni čas ne pomakne dneva (23 ali 25 ur bi dalo napačno
   celo število). */
export function dniMed(od: string | null | undefined, dokler: string | null | undefined): number | null {
  const a = razstaviDatum(od ?? null)
  const b = razstaviDatum(dokler ?? null)
  if (!a || !b) return null
  const dan = 24 * 60 * 60 * 1000
  return Math.round((Date.UTC(b.leto, b.mesec - 1, b.dan) - Date.UTC(a.leto, a.mesec - 1, a.dan)) / dan)
}

/* »še 1 dan«, »še 2 dni«, »še 18 dni«. Števniki od 5 naprej (tudi 21, 31 ...)
   zahtevajo rodilnik množine, zato je edina izjema natanko ena. */
export function sklonDni(n: number): string {
  return n === 1 ? 'dan' : 'dni'
}

/* Koliko rednega dela lige je za nami: »odigrano 1 od 6 kol«. Prej je stalo
   »1. od 6 kol« (pri nič odigranih »0. od 6 kol«) in vrstilni števnik se je
   bral kot kolo, ki teče. Katero kolo je odigrano, pove strežnik (PotekLige):
   isto na domači strani, v seznamu lig in na strani lige. */
export function potekKol(odigranih: number, vseh: number): string {
  return `odigrano ${odigranih} od ${vseh} ${vseh === 1 ? 'kola' : 'kol'}`
}

/* Letnica rojstva iz datuma "YYYY-MM-DD". */
export function letnica(datum: string | null | undefined): string {
  if (!datum) return ''
  return datum.slice(0, 4)
}

/* Slovnicno pravilno sklanjanje besede "listek" ob stevilu (1 listek,
   2 listka, 3/4 listki, 5+ listkov; pravilo glej pri sklon). */
export function sklonListkov(n: number): string {
  const ostanek = n % 100
  if (ostanek === 1) return 'listek'
  if (ostanek === 2) return 'listka'
  if (ostanek === 3 || ostanek === 4) return 'listki'
  return 'listkov'
}

/* Ekipni zapisniki za tisk (1 zapisnik, 2 zapisnika, 3/4 zapisniki,
   5+ zapisnikov). */
export function sklonZapisnikov(n: number): string {
  return sklon(n, 'zapisnik', 'zapisnika', 'zapisniki', 'zapisnikov')
}

/* Vprasanje po tisku: »Je natisnjen 1 listek?«, »Je natisnjenih 24 listkov?«.
   Brezosebno, ker vmesnik organizatorja nagovarja brez spola (ne »si natisnil«);
   velja za listke in zapisnike. */
export function povedekNatisnjen(n: number): string {
  return sklon(n, 'Je natisnjen', 'Sta natisnjena', 'So natisnjeni', 'Je natisnjenih')
}

/* Slovnicno pravilno sklanjanje besede "tekma" ob stevilu (1 tekma,
   2 tekmi, 3/4 tekme, 5+ tekem; pravilo glej pri sklon). */
export function sklonTekem(n: number): string {
  const ostanek = n % 100
  if (ostanek === 1) return 'tekma'
  if (ostanek === 2) return 'tekmi'
  if (ostanek === 3 || ostanek === 4) return 'tekme'
  return 'tekem'
}

/* Sklanjanje po stevilu za besede, ki se ravnajo po vzorcu "1 x, 2 xa,
   3/4 xi, 5+ xov". Posebno obliko imajo samo stevila, ki se pri 100 koncajo
   na 1, 2, 3 ali 4 (1, 2, 3, 4, 101, 102 ...); vse ostalo - tudi 21-24, 31-34,
   64 - je rodilnik mnozine ("64 igralcev", ne "64 igralci"). Prej je pravilo
   delilo po ostanku pri 10 in je "64" sklonilo kot "4". */
export function sklon(n: number, ena: string, dve: string, tri: string, vec: string): string {
  const ostanek = n % 100
  if (ostanek === 1) return ena
  if (ostanek === 2) return dve
  if (ostanek === 3 || ostanek === 4) return tri
  return vec
}

export function sklonIgralcev(n: number): string {
  return sklon(n, 'igralec', 'igralca', 'igralci', 'igralcev')
}

export function sklonEkip(n: number): string {
  return sklon(n, 'ekipa', 'ekipi', 'ekipe', 'ekip')
}

export function sklonParov(n: number): string {
  return sklon(n, 'par', 'para', 'pari', 'parov')
}

export function sklonKlubov(n: number): string {
  return sklon(n, 'klub', 'kluba', 'klubi', 'klubov')
}

export function sklonSkupin(n: number): string {
  return sklon(n, 'skupina', 'skupini', 'skupine', 'skupin')
}

export function sklonListov(n: number): string {
  return sklon(n, 'list', 'lista', 'liste', 'listov')
}

/* Skupine SV regije (Skupina 1, 2 …) z veliko začetnico, da se ločijo od skupin A, B …. */
export function sklonVelikihSkupin(n: number): string {
  return sklon(n, 'Skupina', 'Skupini', 'Skupine', 'Skupin')
}

export function sklonDogodkov(n: number): string {
  return sklon(n, 'dogodek', 'dogodka', 'dogodki', 'dogodkov')
}

export function sklonPrijavljenih(n: number): string {
  return sklon(n, 'prijavljen', 'prijavljena', 'prijavljeni', 'prijavljenih')
}

/* "12 prijav" - v mono vrstici telefona je krajse od "12 prijavljenih". */
export function sklonPrijav(n: number): string {
  return sklon(n, 'prijava', 'prijavi', 'prijave', 'prijav')
}

export function sklonTekmovanj(n: number): string {
  return sklon(n, 'tekmovanje', 'tekmovanji', 'tekmovanja', 'tekmovanj')
}

export function sklonZmag(n: number): string {
  return sklon(n, 'zmaga', 'zmagi', 'zmage', 'zmag')
}

export function sklonPorazov(n: number): string {
  return sklon(n, 'poraz', 'poraza', 'porazi', 'porazov')
}

export function sklonPreobratov(n: number): string {
  return sklon(n, 'preobrat', 'preobrata', 'preobrati', 'preobratov')
}

export function sklonTock(n: number): string {
  return sklon(n, 'točka', 'točki', 'točke', 'točk')
}

/* Mestnik: "v 1 mesecu", "v 9 mesecih". */
export function sklonMesecih(n: number): string {
  return n % 100 === 1 ? 'mesecu' : 'mesecih'
}

/* "na 3 nize", "na 5 nizov" - stevilo nizov je vedno 3, 5 ali 7, a sklon
   se med njimi razlikuje. */
export function sklonNizov(n: number): string {
  return sklon(n, 'niz', 'niza', 'nize', 'nizov')
}

/* Samo prva crka besedila velika, ostalo nespremenjeno ("savinja liga" ->
   "Savinja liga", "SNTL" ostane "SNTL"): ime lige je fraza in ne ime osebe,
   zato je to drugo pravilo kot zVelikoZacetnico spodaj (ta vsaki besedi).
   Presledek na zacetku ni crka - ob vpisu ostane in velika postane prva prava.
   Isto pravilo drzi zaledje (LigaStoritev). */
export function prvaCrkaVelika(besedilo: string): string {
  const prva = besedilo.match(/\S/)
  if (!prva || prva.index === undefined) return besedilo
  const i = prva.index
  const znak = String.fromCodePoint(besedilo.codePointAt(i)!)
  return besedilo.slice(0, i) + znak.toLocaleUpperCase('sl') + besedilo.slice(i + znak.length)
}

/* Ime kola izlocilne mreze. Kolo z enim parom je finale, z dvema
   polfinale itd.; zgodnja kola se imenujejo po delezu ("1/16 finala"), da se
   naslov stolpca ujema z oznako na gumbu krmarja. */
export function imeKola(kolo: number, zadnjeKolo: number): string {
  const steviloTekemVKolu = 2 ** (zadnjeKolo - kolo)
  switch (steviloTekemVKolu) {
    case 1: return 'Finale'
    case 2: return 'Polfinale'
    case 4: return 'Četrtfinale'
    case 8: return 'Osmina finala'
    default: return `1/${steviloTekemVKolu} finala`
  }
}

/* Kratka oznaka kola za gumb krmarja mreze: F, PF, ČF, 1/8, 1/16 ...
   Gumbi stojijo v eni vrsti, zato "Osmina finala" ni mogoca. */
export function imeKolaKratko(kolo: number, zadnjeKolo: number): string {
  const steviloTekemVKolu = 2 ** (zadnjeKolo - kolo)
  switch (steviloTekemVKolu) {
    case 1: return 'F'
    case 2: return 'PF'
    case 4: return 'ČF'
    default: return `1/${steviloTekemVKolu}`
  }
}

/* Število s presledkom med tisočicami ("4 812"). Uporabljen je ozki nedeljivi
   presledek, da se številka nikoli ne prelomi na koncu vrstice — v pasu
   kazalnikov bi se sicer "4" in "812" znašla vsaka v svoji vrsti. */
export function oblikujStevilo(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

/* Veliko začetnico dobi vsaka beseda imena ali priimka: "ana marija" -> "Ana
   Marija", "kos-novak" -> "Kos-Novak". Beseda se začne na začetku, za
   presledkom ali za vezajem. Preostalih črk ne dotakne, da "McDonald" ostane,
   kot je vpisan — pravilo dopolni pozabljeno začetnico in ne prepisuje pisave
   imena. */
export function zVelikoZacetnico(besedilo: string): string {
  return besedilo.replace(/(^|[\s-])(\p{L})/gu, (_, pred: string, crka: string) =>
    pred + crka.toLocaleUpperCase('sl'),
  )
}

/* Klub za ozka mesta (lestvica, kartica tekme, končna razvrstitev): brez
   splošnih predpon, ki jih ima vsak klub in zato ne povejo ničesar -
   »NAMIZNOTENIŠKI KLUB SOBOTA, MURSKA SOBOTA« postane »Sobota, Murska Sobota«,
   »TELESNO VZGOJNO DRUŠTVO PARTIZAN LJUTOMER« pa »Partizan Ljutomer«. Imena z
   VELIKIMI ČRKAMI dobijo navadno pisavo. Kar se ne prepozna (»NTK Žalec«), ostane
   nespremenjeno; polno ime je vedno na profilu kluba. */
const SPLOSNE_PREDPONE =
  /^(telesno vzgojno društvo|športno kulturno društvo|športno društvo|namiznoteniško društvo|namiznoteniški klub)\s+/i
const MALE_BESEDE = new Set(['na', 'pri', 'v', 'ob', 'za', 'pod', 'nad', 'in', 'ter'])

export function kratekKlub(klub: string): string {
  const polno = klub.trim()
  let kratko = polno.replace(SPLOSNE_PREDPONE, '')
  // »Železničarski Namiznoteniški klub Maribor«: predpona je sredi imena
  kratko = kratko.replace(/\s+namiznoteniški klub\s+/i, ' ')
  if (kratko === '' || kratko.length < 3) return polno
  if (kratko === kratko.toLocaleUpperCase('sl')) {
    kratko = kratko
      .toLocaleLowerCase('sl')
      .split(/(\s+)/)
      .map((beseda, indeks) =>
        beseda.trim() === '' || (indeks > 0 && MALE_BESEDE.has(beseda))
          ? beseda
          : beseda.charAt(0).toLocaleUpperCase('sl') + beseda.slice(1),
      )
      .join('')
  }
  return kratko
}

/* Ime lige za »napreduje v …«, »kvalifikacije za …« (tožilnik) oz. »igra v
   …« (mestnik). Ime je lastno ime in se ne sklanja - sklanja se samo beseda
   »liga«, ki ga nosi (»Liga Savinja A« → »v Ligo Savinja A«, »Savinja liga« →
   »za Savinja ligo«); »1. SNTL« ostane, kot je. Prej je pisalo »Napreduje v
   Liga Savinja A«. */
export function ligaVTozilniku(ime: string): string {
  return ime.replace(/(^|[^\p{L}])([Ll])iga(?![\p{L}])/gu, (_, pred: string, l: string) => `${pred}${l}igo`)
}

export function ligaVMestniku(ime: string): string {
  return ime.replace(/(^|[^\p{L}])([Ll])iga(?![\p{L}])/gu, (_, pred: string, l: string) => `${pred}${l}igi`)
}

/* Ime lestvice, na kateri je mesto igralca — z istimi besedami kot izbira na
   strani Lestvica (spol · Člani oz. Rekreativci), da ju gledalec poveže. Rabita
   ga glava profila in sklop »Moj igralec« na domači strani. */
export function imeLestvice(u: { spol: 'MOSKI' | 'ZENSKI' | null; rekreativec: boolean }): string {
  const spol = u.spol === 'ZENSKI' ? 'Ženske' : u.spol === 'MOSKI' ? 'Moški' : null
  const skupina = u.rekreativec ? 'Rekreativci' : 'Člani'
  return ['Lestvica', [spol, skupina].filter(Boolean).join(' · ')].join(' ')
}
