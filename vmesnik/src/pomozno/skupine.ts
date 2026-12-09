/* Pogled skupin turnirja: ploščice z mini lestvico, matrika vsak z vsakim, tekme po
   kolih in okno izračuna kroga (prenova 8. 12. 2026, design_handoff_skupine_matrika,
   DESIGN.md 5l). Tu je vse, kar se izpelje iz MrezaDto, brez Reacta, da se da preveriti
   s testi.

   Pravil razvrščanja ta datoteka ne pozna: vrstni red in člane kroga pove strežnik
   (VrsticaLestviceDto, KrogDto). Izpelje samo prikaz — kdo je igral s kom, kakšen je
   izid z vidika vrstice, katero merilo je odločilo. Zaledja zato ni bilo treba
   spreminjati. */
import type {
  ClanKroga,
  KrogDto,
  MrezaDto,
  OdlocitevKroga,
  PrijavaDto,
  SkupinaDto,
  TekmaDto,
} from '../api/tipi'
import { imePrijave } from '../api/tipi'
import { OZNAKA_POSEBNEGA_IZIDA } from '../komponente/TekmaKartica'
import { kratekKlub, sklonEkip, sklonIgralcev, sklonTekem, sklonZmag } from './oblikovanje'

export type StanjeSkupine = 'koncana' | 'vteku' | 'ni'

/* »4 igralci« oz. pri skupini za mesta »5.–8. mesto · 4 ekipe«. */
export function opisSkupine(skupina: SkupinaDto, ekipno: boolean): string {
  const n = skupina.lestvica.length
  const clani = `${n} ${ekipno ? sklonEkip(n) : sklonIgralcev(n)}`
  return skupina.ime ? `${skupina.ime} · ${clani}` : clani
}

export function tekmeSkupine(podatki: MrezaDto, skupina: SkupinaDto): TekmaDto[] {
  return podatki.tekme.filter((t) => t.faza === 'SKUPINA' && t.idSkupina === skupina.id)
}

/* Končana: vse tekme odigrane. Ni začeta: nobena ni ne odigrana ne v igri. */
export function stanjeSkupine(tekme: TekmaDto[]): {
  stanje: StanjeSkupine
  odigrane: number
  vse: number
} {
  const odigrane = tekme.filter((t) => t.status === 'KONCANA').length
  const vse = tekme.length
  const stanje: StanjeSkupine =
    vse > 0 && odigrane === vse
      ? 'koncana'
      : tekme.some((t) => t.status === 'KONCANA' || t.status === 'V_IGRI')
        ? 'vteku'
        : 'ni'
  return { stanje, odigrane, vse }
}

export const OZNAKA_STANJA: Record<StanjeSkupine, string> = {
  koncana: 'Končana',
  vteku: 'V teku',
  ni: 'Ni začeta',
}

/* Kako je obarvano mesto: napredoval (skupina končana), vodi (napreduje, a skupina še
   teče) ali brez barve. Pri formatu TOP nihče ne napreduje. */
export type VrstaMesta = 'napredoval' | 'vodi' | 'ostali'

export function vrstaMesta(mesto: number, stanje: StanjeSkupine, napreduje: number | undefined): VrstaMesta {
  if (napreduje === undefined || stanje === 'ni' || mesto > napreduje) return 'ostali'
  return stanje === 'koncana' ? 'napredoval' : 'vodi'
}

/* Lega člana v oklepaju kroga: prvi ima črto od sredine navzdol, vmesni čez celo
   vrstico, zadnji od vrha do sredine. */
export type LegaVKrogu = 'prvi' | 'vmesni' | 'zadnji'

export interface ClanSkupine {
  idPrijave: number
  idIgralca: number | null
  mesto: number
  /* »Jure Kranjc«, par »Nejc Kos / Tim Žagar«, ekipa »NTK Fužinar 1«. */
  polno: string
  /* »Kranjc« (mini lestvica, glava stolpca, okno kroga); pri ekipi ime ekipe. */
  priimek: string
  /* »J. Kranjc« (matrika na telefonu); pri ekipi ime ekipe. */
  kratko: string
  /* Klub (kratek) ali »Kader: Abraham, Kranjc, Kralj«. */
  podnapis: string | null
  /* Rating ob žrebu (sicer trenutni); par ima dva. */
  ratingi: number[]
  zmage: number
  porazi: number
  niziZa: number
  niziProti: number
  krog: number | null
  legaVKrogu: LegaVKrogu | null
}

function ratingi(prijava: PrijavaDto | undefined): number[] {
  if (!prijava) return []
  const prvi = prijava.ratingObZrebu ?? prijava.rating
  if (prijava.polnoIme2 === null) return prvi === null ? [] : [prvi]
  const drugi = prijava.ratingObZrebu2 ?? prijava.rating2
  return [prvi, drugi].filter((r): r is number => r !== null)
}

function kratkoIme(ime: string | null, priimek: string): string {
  return ime ? `${ime.charAt(0)}. ${priimek}` : priimek
}

/* Člani skupine v vrstnem redu lestvice, z imeni in ratingi iz prijav. */
export function claniSkupine(skupina: SkupinaDto, prijave: PrijavaDto[], ekipno: boolean): ClanSkupine[] {
  const poId = new Map(prijave.map((p) => [p.id, p]))
  const vrstice = skupina.lestvica
  return vrstice.map((vrstica, indeks) => {
    const prijava = poId.get(vrstica.idPrijave)
    let polno = vrstica.polnoIme
    let priimek = vrstica.polnoIme
    let kratko = vrstica.polnoIme
    let podnapis: string | null = vrstica.klub ? kratekKlub(vrstica.klub) : null
    if (ekipno) {
      const kader = prijava?.kader ?? []
      podnapis = kader.length > 0 ? `Kader: ${kader.join(', ')}` : null
    } else if (prijava) {
      polno = imePrijave(prijava)
      const priimek1 = prijava.priimek ?? prijava.polnoIme
      if (prijava.polnoIme2 !== null) {
        const priimek2 = prijava.priimek2 ?? prijava.polnoIme2
        priimek = `${priimek1} / ${priimek2}`
        kratko = `${kratkoIme(prijava.ime, priimek1)} / ${kratkoIme(prijava.ime2, priimek2)}`
        const klubi = [prijava.klub, prijava.klub2].filter((k): k is string => !!k).map(kratekKlub)
        podnapis = klubi.length > 0 ? [...new Set(klubi)].join(' / ') : null
      } else {
        priimek = priimek1
        kratko = kratkoIme(prijava.ime, priimek1)
      }
    }
    const prejsnji = vrstice[indeks - 1]
    const naslednji = vrstice[indeks + 1]
    const zPrejsnjim = vrstica.krog !== null && prejsnji?.krog === vrstica.krog
    const zNaslednjim = vrstica.krog !== null && naslednji?.krog === vrstica.krog
    return {
      idPrijave: vrstica.idPrijave,
      idIgralca: vrstica.idIgralca,
      mesto: vrstica.mesto ?? indeks + 1,
      polno,
      priimek,
      kratko,
      podnapis,
      ratingi: ratingi(prijava),
      zmage: vrstica.zmage,
      porazi: vrstica.porazi,
      niziZa: vrstica.niziZa,
      niziProti: vrstica.niziProti,
      krog: vrstica.krog,
      legaVKrogu:
        vrstica.krog === null
          ? null
          : !zPrejsnjim
            ? 'prvi'
            : zNaslednjim
              ? 'vmesni'
              : 'zadnji',
    }
  })
}

/* Celica matrike: izid tekme z vidika igralca v vrstici. */
export type CelicaMatrike =
  | { vrsta: 'jaz' }
  | { vrsta: 'zmaga' | 'poraz'; izid: string; posebni: string | null; tekma: TekmaDto }
  | { vrsta: 'vigri'; tekma: TekmaDto; prvi: boolean }
  | { vrsta: 'ni'; tekma: TekmaDto | null }

export function tekmaMed(tekme: TekmaDto[], a: number, b: number): TekmaDto | null {
  return (
    tekme.find(
      (t) =>
        (t.udelezenec1?.idPrijave === a && t.udelezenec2?.idPrijave === b)
        || (t.udelezenec1?.idPrijave === b && t.udelezenec2?.idPrijave === a),
    ) ?? null
  )
}

export function celicaMatrike(tekme: TekmaDto[], vrstica: number, stolpec: number): CelicaMatrike {
  if (vrstica === stolpec) return { vrsta: 'jaz' }
  const tekma = tekmaMed(tekme, vrstica, stolpec)
  if (!tekma) return { vrsta: 'ni', tekma: null }
  const prvi = tekma.udelezenec1?.idPrijave === vrstica
  if (tekma.status === 'V_IGRI') return { vrsta: 'vigri', tekma, prvi }
  if (tekma.status !== 'KONCANA') return { vrsta: 'ni', tekma }
  const za = prvi ? tekma.dobljeniNizi1 : tekma.dobljeniNizi2
  const proti = prvi ? tekma.dobljeniNizi2 : tekma.dobljeniNizi1
  /* Predana tekma ima delni izid in zmagovalec ima lahko manj nizov; brez boja nizov ni,
     zato je oznaka cel izid. */
  const posebni = tekma.izidTip ? (OZNAKA_POSEBNEGA_IZIDA[tekma.izidTip] ?? null) : null
  return {
    vrsta: tekma.idZmagovalcaPrijave === vrstica ? 'zmaga' : 'poraz',
    izid: posebni && za === 0 && proti === 0 ? posebni : `${za}:${proti}`,
    posebni,
    tekma,
  }
}

export type StanjeKola = 'odigrano' | 'vteku' | 'caka'

export interface KoloSkupine {
  kolo: number
  stanje: StanjeKola
  tekme: TekmaDto[]
  /* Pri lihem številu igralcev je v vsakem kolu nekdo prost. */
  prosti: ClanSkupine[]
}

export function kolaSkupine(tekme: TekmaDto[], clani: ClanSkupine[]): KoloSkupine[] {
  const kola = [...new Set(tekme.map((t) => t.kolo))].sort((a, b) => a - b)
  return kola.map((kolo) => {
    const vKolu = tekme.filter((t) => t.kolo === kolo).sort((a, b) => a.pozicija - b.pozicija)
    const igrajo = new Set(
      vKolu.flatMap((t) => [t.udelezenec1?.idPrijave, t.udelezenec2?.idPrijave]),
    )
    const stanje: StanjeKola = vKolu.every((t) => t.status === 'KONCANA')
      ? 'odigrano'
      : vKolu.every((t) => t.status !== 'KONCANA' && t.status !== 'V_IGRI')
        ? 'caka'
        : 'vteku'
    return { kolo, stanje, tekme: vKolu, prosti: clani.filter((c) => !igrajo.has(c.idPrijave)) }
  })
}

/* »napredujeta« pri dveh (edini primer pri sistemu skupine + izločilni). */
export function glagolNapredovanja(n: number): string {
  if (n % 100 === 1) return 'napreduje'
  if (n % 100 === 2) return 'napredujeta'
  return n % 100 === 3 || n % 100 === 4 ? 'napredujejo' : 'napreduje'
}

/* Mono vrstica pod naslovom: »4 igralci · končana 6/6 · napredujeta 2«. */
export function metaSkupine(
  opis: string,
  stanje: { stanje: StanjeSkupine; odigrane: number; vse: number },
  napreduje: number | undefined,
): string {
  return [
    opis,
    `${OZNAKA_STANJA[stanje.stanje].toLowerCase()} ${stanje.odigrane}/${stanje.vse}`,
    napreduje !== undefined ? `${glagolNapredovanja(napreduje)} ${napreduje}` : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

/* Besedilo ob črti napredovanja pod zadnjim, ki napreduje. */
export function besediloNapredovanja(
  stanje: { stanje: StanjeSkupine; odigrane: number; vse: number },
  napreduje: number,
  kratko: boolean,
): string {
  const glagol = glagolNapredovanja(napreduje)
  const velik = glagol.charAt(0).toUpperCase() + glagol.slice(1)
  if (stanje.stanje === 'koncana') return kratko ? `↑ ${velik}` : `↑ ${velik} v izločilni del`
  if (kratko) return `↑ Zdaj ${glagol}`
  const ostane = stanje.vse - stanje.odigrane
  return `↑ Zdaj ${glagol} · še ${ostane} ${sklonTekem(ostane)}`
}

/* ---------- Okno izračuna kroga ---------- */

/* Krog, ki mu član pripada (oklepaj odpre samo ta krog, ne vseh krogov skupine). */
export function krogClana(skupina: SkupinaDto, idPrijave: number): KrogDto | null {
  return skupina.krogi.find((k) => k.clani.some((c) => c.idPrijave === idPrijave)) ?? null
}

/* Brez nedeljivega presledka (kot v IzracunKrogaOkno): na telefonu se naslov prelomi
   pred »mesto«, kot v predlogi. */
export function naslovKroga(krog: KrogDto): string {
  return krog.clani.length === 2
    ? `Krog za ${krog.odMesta}. in ${krog.doMesta}. mesto`
    : `Krog za ${krog.odMesta}.–${krog.doMesta}. mesto`
}

export function predznak(razlika: number): string {
  if (razlika > 0) return `+${razlika}`
  return razlika < 0 ? `−${-razlika}` : '0'
}

/* »po 1 zmago, po 2 zmagi, po 3 zmage, po 5 zmag«. */
function zmagVTozilniku(n: number): string {
  return n % 100 === 1 ? 'zmago' : sklonZmag(n)
}

/* »Zupan, Golob in Hribar« */
function nastevanje(imena: string[]): string {
  if (imena.length < 2) return imena.join('')
  return `${imena.slice(0, -1).join(', ')} in ${imena[imena.length - 1]}`
}

export type VrstaKoraka = 'izenaceno' | 'odloceno' | 'preskok'

export interface VrednostKoraka {
  ime: string
  vrednost: string
  pod: string | null
}

export interface KorakIzracuna {
  st: number
  merilo: string
  vrsta: VrstaKoraka
  vrednosti: VrednostKoraka[]
}

/* Ime člana kroga v oknu: priimek (pri ekipi ime ekipe). Imena se ne sklanjajo. */
function imeVKrogu(clan: { idPrijave: number; ime: string }, clani: ClanSkupine[]): string {
  return clani.find((c) => c.idPrijave === clan.idPrijave)?.priimek ?? clan.ime
}

function zmageVSkupini(clan: ClanKroga, clani: ClanSkupine[]): number {
  return clani.find((c) => c.idPrijave === clan.idPrijave)?.zmage ?? 0
}

export function uvodKroga(krog: KrogDto, clani: ClanSkupine[], ekipno: boolean): string {
  const dveh = krog.clani.length === 2
  const imena = krog.clani.map((c) => imeVKrogu(c, clani))
  const zmage = zmageVSkupini(krog.clani[0], clani)
  const prvi = `${nastevanje(imena)} ${dveh ? 'imata' : 'imajo'} v skupini po ${zmage} ${zmagVTozilniku(zmage)}.`
  if (dveh && krog.tekme.length === 1) {
    return `${prvi} ${ekipno ? 'Odloči njuno medsebojno srečanje.' : 'Odloči njuna medsebojna tekma.'}`
  }
  return `${prvi} Ker ${dveh ? 'sta izenačena' : 'so izenačeni'}, štejejo samo ${
    ekipno ? 'srečanja' : 'tekme'
  } med ${dveh ? 'njima' : 'njimi'}.`
}

const IMENA_ZADNJIH: Record<OdlocitevKroga['merilo'], [string, string]> = {
  RAZLIKA_NIZOV: ['Razlika nizov iz vseh tekem', 'Razlika posamičnih tekem iz vseh srečanj'],
  DOBLJENI_NIZI: ['Dobljeni nizi iz vseh tekem', 'Dobljene posamične tekme'],
  JAKOSTNO_MESTO: ['Jakostno mesto z žreba', 'Jakostno mesto z žreba'],
  ABECEDA: ['Abecedni vrstni red', 'Abecedni vrstni red'],
}

function vrednostZadnjega(merilo: OdlocitevKroga['merilo'], vrednost: number | null): string {
  if (vrednost === null) return ''
  if (merilo === 'RAZLIKA_NIZOV') return predznak(vrednost)
  return merilo === 'JAKOSTNO_MESTO' ? `${vrednost}.` : String(vrednost)
}

/* Merila po vrsti, kot jih je strežnik uporabil (KrogDto.odlocilo):
     1. zmage v skupini (vedno izenačene — zato je krog),
     2. zmage med njimi; pri krogu dveh je to njuna medsebojna tekma,
     3. razlika nizov med njimi,
     4. razlika točk med njimi (ne pri ekipah).
   Merilo, ki je krog razbilo, je »odločeno«, prejšnja so »izenačeno«. Od poznejših se
   izpiše samo prvo (»ni bilo treba«), kot v predlogi. Kar med člani ostane izenačeno
   (KorakKroga »med njimi«, opombe z zadnjimi merili), sledi kot svoji odločeni koraki. */
export function korakiKroga(krog: KrogDto, clani: ClanSkupine[], ekipno: boolean): KorakIzracuna[] {
  const dveh = krog.clani.length === 2
  const med = dveh ? 'njima' : 'njimi'
  const ime = (c: ClanKroga) => imeVKrogu(c, clani)
  const izkupicek = (i: { za: number; proti: number } | null): VrednostKoraka['vrednost'] =>
    i === null ? '–' : predznak(i.za - i.proti)

  const tekma = dveh ? krog.tekme[0] : undefined
  const izTekme = (c: ClanKroga): VrednostKoraka => {
    if (!tekma) return { ime: ime(c), vrednost: '–', pod: null }
    const jePrvi = tekma.ime1 === c.ime
    const nizi = jePrvi ? tekma.nizi1 : tekma.nizi2
    const zmagal = jePrvi === tekma.prviZmagal
    const posebni = tekma.izid ? (OZNAKA_POSEBNEGA_IZIDA[tekma.izid] ?? null) : null
    return {
      ime: ime(c),
      vrednost: String(nizi),
      pod: [zmagal ? 'zmaga' : 'poraz', posebni].filter(Boolean).join(' · '),
    }
  }

  type Osnovni = { merilo: string; kljuc: KrogDto['odlocilo'] | 'SKUPINA'; vrednosti: VrednostKoraka[] }
  const osnovni: Osnovni[] = [
    {
      kljuc: 'SKUPINA',
      merilo: 'Zmage v skupini',
      vrednosti: krog.clani.map((c) => ({ ime: ime(c), vrednost: String(zmageVSkupini(c, clani)), pod: null })),
    },
    dveh
      ? {
          kljuc: 'ZMAGE',
          merilo: ekipno ? 'Medsebojno srečanje' : 'Medsebojna tekma',
          vrednosti: krog.clani.map(izTekme),
        }
      : {
          kljuc: 'ZMAGE',
          merilo: 'Zmage med njimi',
          vrednosti: krog.clani.map((c) => ({
            ime: ime(c),
            vrednost: String(c.zmage ?? krog.enakeZmage ?? '–'),
            pod: null,
          })),
        },
    {
      kljuc: 'NIZI',
      merilo: `${ekipno ? 'Razlika posamičnih tekem' : 'Razlika nizov'} med ${med}`,
      vrednosti: krog.clani.map((c) => ({
        ime: ime(c),
        vrednost: izkupicek(c.nizi),
        pod: c.nizi ? `${c.nizi.za}:${c.nizi.proti}` : null,
      })),
    },
  ]
  if (!ekipno) {
    osnovni.push({
      kljuc: 'TOCKE',
      merilo: `Razlika točk med ${med}`,
      vrednosti: krog.clani.map((c) => ({
        ime: ime(c),
        vrednost: izkupicek(c.tocke),
        pod: c.tocke ? `${c.tocke.za}:${c.tocke.proti}` : null,
      })),
    })
  }

  const odloceno = osnovni.findIndex((k) => k.kljuc === krog.odlocilo)
  const koraki: Omit<KorakIzracuna, 'st'>[] = []
  osnovni.forEach((korak, i) => {
    const vrsta: VrstaKoraka =
      odloceno < 0 || i < odloceno ? 'izenaceno' : i === odloceno ? 'odloceno' : 'preskok'
    if (vrsta !== 'preskok') {
      koraki.push({ merilo: korak.merilo, vrsta, vrednosti: korak.vrednosti })
    }
  })

  /* Manjši krog znotraj kroga (npr. dva, ki sta po zmagah med njimi ostala izenačena):
     strežnik ponovljeno merilo zapiše v medNjimi. */
  const zMedNjimi = krog.clani.filter((c) => c.medNjimi.length > 0)
  if (zMedNjimi.length > 0) {
    koraki.push({
      merilo: 'Med izenačenimi znotraj kroga',
      vrsta: 'odloceno',
      vrednosti: zMedNjimi.map((c) => {
        const k = c.medNjimi[c.medNjimi.length - 1]
        if (k.merilo === 'TEKMA') {
          return { ime: ime(c), vrednost: String(k.za), pod: k.za > k.proti ? 'zmaga' : 'poraz' }
        }
        if (k.merilo === 'ZMAGE') return { ime: ime(c), vrednost: String(k.za), pod: sklonZmag(k.za) }
        return {
          ime: ime(c),
          vrednost: predznak(k.za - k.proti),
          pod: `${k.merilo === 'TOCKE' ? 'točke' : ekipno ? 'tekme' : 'nizi'} ${k.za}:${k.proti}`,
        }
      }),
    })
  }
  for (const opomba of krog.opombe) {
    for (const odlocitev of opomba.odlocitve) {
      koraki.push({
        merilo: IMENA_ZADNJIH[odlocitev.merilo][ekipno ? 1 : 0],
        vrsta: 'odloceno',
        vrednosti: odlocitev.vrednosti.map((v) => {
          const clan = krog.clani.find((c) => c.ime === v.ime)
          return {
            ime: clan ? ime(clan) : v.ime,
            vrednost: vrednostZadnjega(odlocitev.merilo, v.vrednost),
            pod: null,
          }
        }),
      })
    }
  }

  /* »Ni bilo treba« ima smisel samo, kadar je krog razbilo eno samo merilo. */
  if (odloceno >= 0 && zMedNjimi.length === 0 && krog.opombe.length === 0 && odloceno + 1 < osnovni.length) {
    const naslednji = osnovni[odloceno + 1]
    koraki.push({ merilo: naslednji.merilo, vrsta: 'preskok', vrednosti: [] })
  }
  return koraki.map((k, i) => ({ ...k, st: i + 1 }))
}

/* »Zakaj ne šteje cela skupina?« — samo, kadar je nižje uvrščeni član kroga v celi
   skupini boljši po razliki nizov; sicer vprašanja ni. */
export function zakajKroga(krog: KrogDto, clani: ClanSkupine[], ekipno: boolean): string | null {
  const vKrogu = krog.clani
    .map((c) => clani.find((x) => x.idPrijave === c.idPrijave))
    .filter((c): c is ClanSkupine => c !== undefined)
  const kaj = ekipno ? 'izkupiček posamičnih tekem' : 'nize'
  const pridevnik = ekipno ? 'boljši' : 'boljše'
  for (let i = 0; i + 1 < vKrogu.length; i++) {
    const visje = vKrogu[i]
    const nizje = vKrogu[i + 1]
    if (nizje.niziZa - nizje.niziProti <= visje.niziZa - visje.niziProti) continue
    const nizjeNizi = `${nizje.niziZa}:${nizje.niziProti}`
    const visjeNizi = `${visje.niziZa}:${visje.niziProti}`
    if (vKrogu.length === 2 && krog.odlocilo === 'ZMAGE') {
      return `${nizje.priimek} ima v celi skupini ${pridevnik} ${kaj} (${nizjeNizi} proti ${visjeNizi}), a pri enakem številu zmag odloči ${
        ekipno ? 'medsebojno srečanje' : 'medsebojna tekma'
      }.`
    }
    return `${nizje.priimek} ima v celi skupini ${pridevnik} ${kaj} kot ${visje.priimek} (${nizjeNizi} proti ${visjeNizi}), pa je vseeno ${nizje.mesto}. Krog razsodijo samo ${
      ekipno ? 'srečanja' : 'tekme'
    } med izenačenimi, ne cela skupina.`
  }
  return null
}

/* ---------- Mreža ploščic ---------- */

/* Število stolpcev ploščic iz širine vsebnika: ploščica je široka vsaj ~300 px, največ
   so tri (pri 1200 px vsaka ~363 px). Od njega je odvisno, pod katero vrsto pride ploskev. */
export const RAZMIK_PLOSCIC = 16

export function steviloStolpcev(sirina: number): number {
  return Math.max(1, Math.min(3, Math.floor((sirina + RAZMIK_PLOSCIC) / (300 + RAZMIK_PLOSCIC))))
}

/* Zareza nad ploskvijo stoji na sredini stolpca izbrane ploščice (kvadrat 18 px, zavrten
   za 45°). Odstotek je od notranje širine ploskve; za tri stolpce isti izraz kot v predlogi. */
export function legaZareze(indeks: number, stolpcev: number): string {
  const delez = ((indeks + 0.5) / stolpcev) * 100
  const zamik = (indeks * RAZMIK_PLOSCIC) / stolpcev - ((stolpcev - 1) * RAZMIK_PLOSCIC) / (2 * stolpcev) - 9
  return `calc(${delez.toFixed(3)}% + ${zamik.toFixed(1)}px)`
}
