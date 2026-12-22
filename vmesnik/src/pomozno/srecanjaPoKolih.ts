/* Stanje okna »Termini kol« in pravila prestavitve srečanja: kje ekipi že igrata,
   katero uro predlagati in kaj ob izbiri kola napisati organizatorju.

   Ekipo ločimo po prikazanem imenu: v ligi je enolično (LigaStoritev.dodajEkipo),
   okno pa nosi imena in ne id-jev ekip.

   Ekipa v kolu praviloma igra eno srečanje; pri ligi z urami kola (večer z več
   krogi) toliko srečanj, kolikor je ur. Temu pravimo »običajno« (`naKolo`): več
   srečanj v kolu je lahko hoteno (nadoknadeni tekmi v enem večeru), zato okno
   samo opozori. Prepovedana je le enaka ura istega dne — to zavrne tudi strežnik. */
import { danDolgo, danKratica, kratkoDatum, minuteUre, najpogostejsa, uraIzMinut } from './terminiKola'

export interface VnosKola {
  kolo: number
  datum: string
  ura: string
  /* Kolo, dodano na konec razporeda (V86) — ni iz žreba in ima svoj zapis. */
  dodano: boolean
}

export interface VnosSrecanja {
  id: number
  domaci: string
  gost: string
  /* Kolo iz žreba — vanj se srečanje vrne in po njem je prestavljeno. */
  izvirnoKolo: number
  /* Kolo, v katerem se igra po vnosu; null = čaka na termin. */
  kolo: number | null
  /* Lasten dan prestavljenega srečanja; null = sledi dnevu kola, '' = brez dneva. */
  datum: string | null
  /* Lastna ura: pri ligi z urami jo ima vsako srečanje, sicer samo prestavljeno. */
  ura: string
  /* Ura kola, ob kateri srečanje igra po razporedu (0 = prvi krog). */
  uraVKolu: number
  razlog: string
  odigrano: boolean
  /* Odigrano ali začeto srečanje ima dan, zato ne more čakati na termin. */
  smeCakati: boolean
}

export interface StanjeTerminov {
  kola: VnosKola[]
  srecanja: VnosSrecanja[]
}

/* Ure kola iz pravil lige (»18:00«, »19:30«); null = kolo je en krog in ima eno uro. */
export type UreLige = string[] | null

/* Vrednost za »termin še ni znan«; kolo je številka. */
export const CAKA = 'caka'

export const NAJVEC_ZNAKOV_RAZLOGA = 200

/* Koliko časa po začetku srečanja lahko ista ekipa začne naslednje. Ligaško
   srečanje traja uro do uro in pol; po tem se računa predlog ure in opozorilo. */
export const MINUT_MED_SRECANJEMA = 90

/* Poznejše ure ne predlagamo: srečanje, ki se začne po 22.00, si organizator
   izmisli sam, ne okno. */
const NAJPOZNEJSI_PREDLOG = 22 * 60

export function jePrestavljeno(s: VnosSrecanja): boolean {
  return s.kolo === null || s.kolo !== s.izvirnoKolo
}

export function igra(s: VnosSrecanja, ekipa: string): boolean {
  return s.domaci === ekipa || s.gost === ekipa
}

export function oznakaSrecanja(s: VnosSrecanja): string {
  return `${s.domaci} – ${s.gost}`
}

/* Imena ekip, slovensko urejena (CLAUDE.md: nikoli privzeta primerjava). */
export function ekipeVnosov(vnosi: VnosSrecanja[]): string[] {
  const imena = new Set<string>()
  for (const s of vnosi) {
    imena.add(s.domaci)
    imena.add(s.gost)
  }
  return [...imena].sort((a, b) => a.localeCompare(b, 'sl'))
}

/* Odigrano kolo: vsa njegova srečanja so odigrana (prazno kolo ni odigrano). */
export function odigranoKolo(vnosi: VnosSrecanja[], kolo: number): boolean {
  const vKolu = vnosi.filter((s) => s.kolo === kolo)
  return vKolu.length > 0 && vKolu.every((s) => s.odigrano)
}

export function najdiKolo(stanje: StanjeTerminov, kolo: number | null): VnosKola | undefined {
  return kolo === null ? undefined : stanje.kola.find((k) => k.kolo === kolo)
}

/* Ura enega kroga kola: najpogostejša med njegovimi neprestavljenimi srečanji.
   Kolo pri ligi z urami svoje ure nima, ker jo nosi vsako srečanje zase; srečanje,
   ki mu je organizator uro popravil posebej, ne sme veljati za ves krog. Pri dveh
   srečanjih večine ni; takrat velja ura, ki je v tem krogu običajna v drugih kolih. */
export function uraKroga(stanje: StanjeTerminov, kolo: number, krog: number): string | null {
  const vKrogu = stanje.srecanja.filter((x) => x.uraVKolu === krog && x.kolo !== null && !jePrestavljeno(x))
  const ure = vKrogu.filter((x) => x.kolo === kolo).map((x) => x.ura)
  const pogostost = (ura: string) => ure.filter((u) => u === ura).length
  const najvec = Math.max(...ure.map(pogostost))
  const izenacene = new Set(ure.filter((u) => pogostost(u) === najvec))
  if (izenacene.size > 1) {
    const drugod = najpogostejsa(vKrogu.filter((x) => x.kolo !== kolo && izenacene.has(x.ura)).map((x) => x.ura))
    if (drugod !== null) return drugod
  }
  return ure.find((u) => izenacene.has(u)) ?? null
}

/* Ura, ob kateri bi srečanje igralo, če sledi kolu. V dodanem kolu srečanj iz
   žreba ni, zato tam pri ligi z urami velja ura iz pravil. */
export function uraPoKolu(s: VnosSrecanja, kolo: number, stanje: StanjeTerminov, ure: UreLige): string {
  if (!ure) return najdiKolo(stanje, kolo)?.ura ?? ''
  return uraKroga(stanje, kolo, s.uraVKolu) ?? ure[s.uraVKolu] ?? ''
}

export function danSrecanja(s: VnosSrecanja, stanje: StanjeTerminov): string {
  if (s.kolo === null) return ''
  return s.datum ?? najdiKolo(stanje, s.kolo)?.datum ?? ''
}

export function uraSrecanja(s: VnosSrecanja, stanje: StanjeTerminov, ure: UreLige): string {
  if (s.kolo === null) return ''
  return ure || jePrestavljeno(s) ? s.ura : (najdiKolo(stanje, s.kolo)?.ura ?? '')
}

/* Ekipa, ki v kolu že igra »dovolj«, in njena druga srečanja v njem. */
export interface Zasedenost {
  ekipa: string
  druga: VnosSrecanja[]
}

/* Katera od ekip srečanja bi v kolu `kolo` imela več srečanj, kot jih ima
   običajno, če bi srečanje igralo tam. Prazen seznam = kolo je zanju prosto. */
export function zasedenostV(
  s: VnosSrecanja,
  kolo: number,
  vnosi: VnosSrecanja[],
  naKolo: number,
): Zasedenost[] {
  return [s.domaci, s.gost].flatMap((ekipa) => {
    const druga = vnosi.filter((d) => d.id !== s.id && d.kolo === kolo && igra(d, ekipa))
    return druga.length >= naKolo ? [{ ekipa, druga }] : []
  })
}

/* Kdaj ekipi srečanja ta dan že igrata, tudi v drugih kolih: dve koli na isti
   dan sta za ekipo en večer. */
export function istiDan(s: VnosSrecanja, dan: string, stanje: StanjeTerminov): Zasedenost[] {
  if (dan === '') return []
  return [s.domaci, s.gost].flatMap((ekipa) => {
    const druga = stanje.srecanja.filter(
      (d) => d.id !== s.id && igra(d, ekipa) && danSrecanja(d, stanje) === dan,
    )
    return druga.length > 0 ? [{ ekipa, druga }] : []
  })
}

/* Predlagana ura srečanja v kolu `kolo` na dan `dan`; prazno = predloga ni.
   Ko ekipi ta dan ne igrata, velja ura kola. Sicer se srečanje začne po zadnjem
   od njunih srečanj; če ura teh ni vpisana, je ni iz česa izračunati. */
export function predlogUre(
  s: VnosSrecanja,
  kolo: number,
  dan: string,
  stanje: StanjeTerminov,
  ure: UreLige,
): string {
  if (dan === '') return ''
  const druga = istiDan(s, dan, stanje).flatMap((z) => z.druga)
  if (druga.length === 0) return uraPoKolu(s, kolo, stanje, ure)
  const zacetki = druga
    .map((d) => minuteUre(uraSrecanja(d, stanje, ure)))
    .filter((m): m is number => m !== null)
  if (zacetki.length === 0) return ''
  const predlog = Math.max(...zacetki) + MINUT_MED_SRECANJEMA
  return predlog > NAJPOZNEJSI_PREDLOG ? '' : uraIzMinut(predlog)
}

/* ---------- urejevalnik prestavitve ---------- */

export type CiljPrestavitve = number | typeof CAKA | null

/* Nepotrjen vnos urejevalnika. `uraRocna` pove, da je uro vpisal človek: ob
   menjavi dneva predlog ne sme prepisati njegove. */
export interface OsnutekPrestavitve {
  cilj: CiljPrestavitve
  dan: string
  ura: string
  uraRocna: boolean
  razlog: string
}

export function zacetniOsnutek(s: VnosSrecanja, stanje: StanjeTerminov): OsnutekPrestavitve {
  if (!jePrestavljeno(s)) return { cilj: null, dan: '', ura: '', uraRocna: false, razlog: '' }
  return {
    cilj: s.kolo === null ? CAKA : s.kolo,
    dan: danSrecanja(s, stanje),
    ura: s.kolo === null ? '' : s.ura,
    uraRocna: s.kolo !== null,
    razlog: s.razlog,
  }
}

export function izberiCilj(
  osnutek: OsnutekPrestavitve,
  s: VnosSrecanja,
  cilj: number | typeof CAKA,
  stanje: StanjeTerminov,
  ure: UreLige,
): OsnutekPrestavitve {
  if (cilj === CAKA) return { ...osnutek, cilj, dan: '', ura: '', uraRocna: false }
  /* Kolo, v katerem srečanje že je: velja, kar zanj piše zdaj. */
  if (cilj === s.kolo) {
    return { ...osnutek, cilj, dan: danSrecanja(s, stanje), ura: uraSrecanja(s, stanje, ure), uraRocna: true }
  }
  const dan = najdiKolo(stanje, cilj)?.datum ?? ''
  const ura = cilj === s.izvirnoKolo
    ? uraPoKolu(s, cilj, stanje, ure)
    : predlogUre(s, cilj, dan, stanje, ure)
  return { ...osnutek, cilj, dan, ura, uraRocna: false }
}

export function spremeniDan(
  osnutek: OsnutekPrestavitve,
  s: VnosSrecanja,
  dan: string,
  stanje: StanjeTerminov,
  ure: UreLige,
): OsnutekPrestavitve {
  if (osnutek.uraRocna || typeof osnutek.cilj !== 'number') return { ...osnutek, dan }
  return { ...osnutek, dan, ura: predlogUre(s, osnutek.cilj, dan, stanje, ure) }
}

/* Srečanje, ki je v svojem kolu iz žreba: lastnega dne ne dobi, ker se datum kola
   bere iz njega (terminKola, PotekLige) in bi se premaknilo celo kolo. */
export function ostajaVSvojemKolu(s: VnosSrecanja, cilj: CiljPrestavitve): boolean {
  return cilj !== null && cilj === s.izvirnoKolo && cilj === s.kolo
}

/* Srečanje se vrača v kolo iz žreba: dan in uro da kolo, razlog odpade. */
export function seVraca(s: VnosSrecanja, cilj: CiljPrestavitve): boolean {
  return cilj === s.izvirnoKolo && cilj !== s.kolo
}

/* Napis potrditve pove izid, ne dejanja nasploh. */
export function besedaPotrditve(s: VnosSrecanja, cilj: CiljPrestavitve): string {
  if (cilj === null) return 'Izberi kolo'
  if (cilj === CAKA) return s.kolo === null ? 'Potrdi' : 'Pusti brez termina'
  if (cilj === s.kolo) return 'Potrdi'
  return seVraca(s, cilj) ? `Vrni v ${cilj}. kolo` : `Prestavi v ${cilj}. kolo`
}

export interface Ploscica {
  cilj: number | typeof CAKA
  stevilka: string
  datum: string
  stanje: string
  /* Celotna poved za bralnik zaslona: številka sama pove premalo. */
  opis: string
  videz: 'tu' | 'prosto' | 'zreb' | 'zreb-prosto' | 'zasedeno' | 'odigrano' | 'caka'
  onemogocena: boolean
}

/* Ploščice za izbiro kola. Kolo iz žreba, v katerem srečanje že je, je pri ligi
   brez ur onemogočeno (tam se ne da spremeniti ničesar), pri ligi z urami pa
   odpre popravek ure tega srečanja. */
export function plosciceKol(s: VnosSrecanja, stanje: StanjeTerminov, ure: UreLige): Ploscica[] {
  const naKolo = ure?.length ?? 1
  const ploscice = stanje.kola.map((k): Ploscica => {
    const zasedene = zasedenostV(s, k.kolo, stanje.srecanja, naKolo)
    const zasedenoKratko = zasedene.length > 1 ? 'obe igrata' : `${zasedene[0]?.ekipa} igra`
    const zasedenoDolgo = zasedene.length > 1 ? 'obe ekipi že igrata' : `${zasedene[0]?.ekipa} že igra`
    const zreb = s.izvirnoKolo === k.kolo
    let videz: Ploscica['videz']
    let kratko: string
    let dolgo: string
    if (s.kolo === k.kolo) {
      videz = 'tu'
      kratko = 'zdaj tu'
      dolgo = 'srečanje je zdaj v tem kolu'
    } else if (odigranoKolo(stanje.srecanja, k.kolo)) {
      videz = 'odigrano'
      kratko = 'odigrano'
      dolgo = 'kolo je odigrano'
    } else if (zreb) {
      videz = zasedene.length === 0 ? 'zreb-prosto' : 'zreb'
      kratko = zasedene.length === 0 ? 'žreb · prosto' : 'žreb'
      dolgo = `kolo po žrebu, ${zasedene.length === 0 ? 'prosto' : zasedenoDolgo}`
    } else if (zasedene.length === 0) {
      videz = 'prosto'
      kratko = 'prosto'
      dolgo = 'prosto'
    } else {
      videz = 'zasedeno'
      kratko = zasedenoKratko
      dolgo = zasedenoDolgo
    }
    const datum = k.datum ? `${danKratica(k.datum)} ${kratkoDatum(k.datum)}` : 'brez datuma'
    const datumDolgo = k.datum ? `${danDolgo(k.datum)} ${kratkoDatum(k.datum)}` : 'brez datuma'
    return {
      cilj: k.kolo,
      stevilka: String(k.kolo),
      datum,
      stanje: kratko,
      opis: `${k.kolo}. kolo, ${datumDolgo}, ${dolgo}`,
      videz,
      onemogocena: !ure && ostajaVSvojemKolu(s, k.kolo),
    }
  })
  if (s.smeCakati) {
    ploscice.push({
      cilj: CAKA,
      stevilka: '?',
      datum: 'brez dneva',
      stanje: s.kolo === null ? 'zdaj tu' : 'neznano',
      opis: s.kolo === null ? 'Termin še ni znan, srečanje je zdaj tu' : 'Termin še ni znan',
      videz: s.kolo === null ? 'tu' : 'caka',
      onemogocena: false,
    })
  }
  return ploscice
}

export interface Opozorilo {
  besedilo: string
  /* `trk` = enaka ura, ki jo strežnik zavrne; `blizu` = dovoljeno, a tesno. */
  raven: 'navadno' | 'blizu' | 'trk'
  /* Ura za gumb »Uporabi …«; prazno = gumba ni. */
  predlog: string
}

/* Kaj izbira pomeni in ali se kje prekriva. Trditve »ni prekrivanja« namenoma ni:
   okno pozna samo začetke srečanj, ne njihovega trajanja. */
export function opozoriloPrestavitve(
  s: VnosSrecanja,
  osnutek: OsnutekPrestavitve,
  stanje: StanjeTerminov,
  ure: UreLige,
): Opozorilo | null {
  const { cilj, dan, ura } = osnutek
  if (cilj === null) return null
  if (cilj === CAKA) {
    return {
      besedilo: 'Srečanje se umakne iz razporeda in počaka na seznamu »Termin še ni znan«, dokler ga ne prestaviš v kolo.',
      raven: 'navadno',
      predlog: '',
    }
  }

  const vraca = seVraca(s, cilj)
  const zasedene = istiDan(s, dan, stanje)
  if (ostajaVSvojemKolu(s, cilj) && zasedene.length === 0) return null
  const povedi: string[] = []
  if (vraca) {
    povedi.push(`Srečanje se vrne v ${cilj}. kolo po žrebu, na dan in uro kola.`)
    if (s.kolo !== null) {
      povedi.push(s.razlog
        ? `Oznaka »iz ${cilj}. kola« in razlog izgineta.`
        : `Oznaka »iz ${cilj}. kola« izgine.`)
    } else if (s.razlog) povedi.push('Razlog izgine.')
  }
  if (zasedene.length > 0) {
    const deli = zasedene.map((z, i) => {
      const kdaj = z.druga
        .map((d) => ({ d, zacetek: uraSrecanja(d, stanje, ure) }))
        .sort((a, b) => a.zacetek.localeCompare(b.zacetek))
        .map(({ d, zacetek }) => (zacetek
          ? `ob ${zacetek} (${oznakaSrecanja(d)})`
          : `brez vpisane ure (${oznakaSrecanja(d)})`))
      return `${z.ekipa}${i === 0 ? ' že igra' : ''} ${kdaj.join(' in ')}`
    })
    povedi.push(`Ta dan ${deli.join(', ')}.`)
  } else if (!vraca) {
    if (dan === '') povedi.push('Srečanje bo brez datuma, dokler ga ne vpišeš tu ali pri kolu.')
    else povedi.push('Nobena od ekip ta dan še ne igra.')
  }

  const zacetek = minuteUre(ura)
  const razmiki = zasedene.flatMap((z) => z.druga.flatMap((d) => {
    const drugi = minuteUre(uraSrecanja(d, stanje, ure))
    return zacetek === null || drugi === null ? [] : [{ ekipa: z.ekipa, minut: Math.abs(zacetek - drugi) }]
  }))
  const hkrati = [...new Set(razmiki.filter((r) => r.minut === 0).map((r) => r.ekipa))]
  const najmanj = razmiki.length > 0 ? Math.min(...razmiki.map((r) => r.minut)) : null

  let raven: Opozorilo['raven'] = 'navadno'
  if (hkrati.length > 0) {
    raven = 'trk'
    povedi.push(hkrati.length > 1
      ? `Ob ${ura} bi obe ekipi igrali dve srečanji hkrati.`
      : `Ob ${ura} bi ${hkrati[0]} igrala dve srečanji hkrati.`)
  } else if (najmanj !== null && najmanj < MINUT_MED_SRECANJEMA) {
    raven = 'blizu'
    povedi.push(`Med srečanjema je samo ${najmanj} min.`)
  }

  /* V kolu iz žreba igra srečanje ob uri kroga; druge ure ne ponujamo, dokler se
     z ničimer ne prekriva. Liga brez ur tam lastne ure sploh ne pozna. */
  const uraKolaVelja = cilj === s.izvirnoKolo && (!ure || raven === 'navadno')
  const predlog = uraKolaVelja || zasedene.length === 0 ? '' : predlogUre(s, cilj, dan, stanje, ure)
  return { besedilo: povedi.join(' '), raven, predlog: predlog === ura ? '' : predlog }
}
