/* Izobraževalni videi za organizatorje (docs/pravila/pomoc.md, razdelek
   Izobraževalni videi).

   Podatki so v `videi.json` in ne tu, ker isto datoteko bere tudi zaledje:
   povezavo do uvodnega videa pošlje po e-pošti ob potrditvi računa
   (`si.turnirko.posta.UvodniVideo`). Oznaka videa se tako vpiše na enem mestu.

   Dokler video nima oznake, ga Turnirko ne omeni nikjer. Zato vse spodaj vrača
   samo objavljene videe, strani pa rišejo, kar dobijo. */
import { sklon } from '../pomozno/oblikovanje'
import podatki from './videi.json'

export interface Video {
  /* 0 je uvod, 1–12 so kratki; ista številka je izpisana v filmu (»4 od 12«). */
  stevilka: number
  naslov: string
  opis: string
  /* Minute in sekunde, kot ju kaže YouTube (»2:49«). */
  dolzina: string
  /* Oznaka na YouTubu; prazna, dokler video ni naložen. */
  youtubeId: string
}

export const VIDEI: Video[] = podatki.videi

export const UVODNI_VIDEO = 0
/* Prikazuje funkcijo, ki je ne vidi vsak organizator (`useBranjeListkovNaVoljo`). */
export const VIDEO_BRANJE_LISTKOV = 10
/* Z videi 1–7 organizator izpelje turnir od začetka do konca; naprej so posebnosti. */
const ZADNJI_OSNOVNI = 7

/* Oznaka na YouTubu ima natanko 11 znakov. Karkoli drugega (cel naslov, presledek)
   šteje kot prazno: brez povezave je bolje kot z mrtvo. Napako pri vpisu ustavi test. */
export const OZNAKA_YOUTUBE = /^[A-Za-z0-9_-]{11}$/

function jeObjavljen(video: Video): boolean {
  return OZNAKA_YOUTUBE.test(video.youtubeId)
}

export function objavljenVideo(stevilka: number): Video | null {
  return VIDEI.find((v) => v.stevilka === stevilka && jeObjavljen(v)) ?? null
}

export function imaObjavljeneVidee(): boolean {
  return VIDEI.some(jeObjavljen)
}

/* Videi, ki jih vidi ta račun: objavljeni, brez tistega o funkciji, ki je nima. */
export function vidniVidei(branjeListkov: boolean): Video[] {
  return VIDEI.filter(
    (v) => jeObjavljen(v) && (branjeListkov || v.stevilka !== VIDEO_BRANJE_LISTKOV),
  )
}

/* Razdelek na strani Pomoč: uvod in dve skupini kratkih. Skupina brez videov odpade. */
export function videiPomoci(vidni: Video[]): {
  uvod: Video | null
  skupine: { naslov: string; videi: Video[] }[]
} {
  const kratki = vidni.filter((v) => v.stevilka !== UVODNI_VIDEO)
  return {
    uvod: vidni.find((v) => v.stevilka === UVODNI_VIDEO) ?? null,
    skupine: [
      { naslov: 'Osnovna pot, po vrsti', videi: kratki.filter((v) => v.stevilka <= ZADNJI_OSNOVNI) },
      { naslov: 'Po potrebi', videi: kratki.filter((v) => v.stevilka > ZADNJI_OSNOVNI) },
    ].filter((s) => s.videi.length > 0),
  }
}

/* »13 videov · 39 minut« ob naslovu razdelka. */
export function obsegVideov(videi: Video[]): string {
  const sekund = videi.reduce((vsota, { dolzina }) => {
    const [minute, sekunde] = dolzina.split(':').map(Number)
    return vsota + minute * 60 + sekunde
  }, 0)
  const minut = Math.max(1, Math.round(sekund / 60))
  return (
    `${videi.length} ${sklon(videi.length, 'video', 'videa', 'videi', 'videov')} · ` +
    `${minut} ${sklon(minut, 'minuta', 'minuti', 'minute', 'minut')}`
  )
}

/* Okvir YouTuba s povečano zasebnostjo; `rel=0` na koncu ne ponudi tujih videov,
   `playsinline` na iPhonu predvaja na strani in ne čez ves zaslon. */
export function naslovPredvajalnika(video: Video): string {
  return `https://www.youtube-nocookie.com/embed/${video.youtubeId}?autoplay=1&rel=0&hl=sl&playsinline=1`
}
