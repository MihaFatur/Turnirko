/* Izobraževalni videi na zaslonu: naslovnica uvoda, vrstica kratkega videa in
   okvir YouTuba. Kateri video je objavljen, pove `videi.ts`; DESIGN.md 5o.

   YouTube se naloži šele s klikom na »Predvajaj« (Pogoji, točka 2.5). Dotlej je
   na strani samo naše besedilo: niti slika niti skripta ne prideta od tam. Da video
   predvaja YouTube, piše že pred klikom. */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useSyncExternalStore } from 'react'

import { ZnakTurnirko } from '../komponente/Postavitev'
import { useMedij } from '../pomozno/telefon'
import { useBranjeListkovNaVoljo } from '../pomozno/useBranjeListkov'
import {
  imaObjavljeneVidee,
  naslovPredvajalnika,
  objavljenVideo,
  obsegVideov,
  UVODNI_VIDEO,
  VIDEO_BRANJE_LISTKOV,
  videiPomoci,
  vidniVidei,
  type Video,
} from './videi'

/* Naenkrat se predvaja en sam video, kjer koli v aplikaciji: klik na drugega
   zapre prejšnjega. Okvirji YouTuba drug za drugega ne vedo in bi govorili hkrati
   (uvod na nadzorni plošči in video v predalu pomoči ob njej). */
let predvajan: string | null = null
const poslusalci = new Set<() => void>()

function nastaviPredvajan(kljuc: string | null) {
  predvajan = kljuc
  for (const obvesti of poslusalci) obvesti()
}

function naroci(obvesti: () => void) {
  poslusalci.add(obvesti)
  return () => poslusalci.delete(obvesti)
}

function usePredvajanje() {
  const kljuc = useId()
  const tece = useSyncExternalStore(naroci, () => predvajan === kljuc)
  const predvajaj = useCallback(() => nastaviPredvajan(kljuc), [kljuc])
  const ustavi = useCallback(() => nastaviPredvajan(null), [])
  /* Kdor stran zapusti in se vrne, vidi spet naslovnico in ne videa, ki teče sam. */
  useEffect(
    () => () => {
      if (predvajan === kljuc) nastaviPredvajan(null)
    },
    [kljuc],
  )
  return { tece, predvajaj, ustavi }
}

/* Okvir YouTuba. `referrerPolicy` je nujen: strežnik pošilja »Referrer-Policy:
   same-origin« (Caddyfile), brez naslova strani pa YouTube predvajanje zavrne
   (»Napaka 153«). Atribut to pravilo spremeni samo za ta okvir. */
function OkvirVidea({ video, prevzemiFokus = false }: { video: Video; prevzemiFokus?: boolean }) {
  const okvir = useRef<HTMLIFrameElement>(null)
  const lezece = useMedij('(orientation: landscape)')
  useLayoutEffect(() => {
    if (prevzemiFokus) okvir.current?.focus({ preventScroll: true })
  }, [prevzemiFokus])
  /* Vrstica na dnu zaslona odpre video pod robom, zasuk naprave pa stran prelomi na
     novo: v obeh primerih naj bo video na zaslonu. */
  useLayoutEffect(() => {
    okvir.current?.scrollIntoView({ block: 'nearest' })
  }, [lezece])
  return (
    <iframe
      ref={okvir}
      className="video-okvir"
      src={naslovPredvajalnika(video)}
      title={`Video: ${video.naslov}`}
      allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
      referrerPolicy="strict-origin-when-cross-origin"
      allowFullScreen
    />
  )
}

/* Naslovnica je narisana kot naslovna kartica, s katero se film začne: bralec ve,
   kaj bo gledal, slike z YouTuba pa ni treba nalagati. Klikljiva je vsa (gumb se
   raztegne čeznjo v slog.css). `raven` je raven naslova v zgradbi strani. */
export function NaslovnicaVidea({ video, raven: Naslov = 'h3' }: { video: Video; raven?: 'h2' | 'h3' }) {
  const { tece, predvajaj } = usePredvajanje()
  return (
    <div className="video">
      {tece ? (
        /* Gumb, ki je imel fokus, izgine; brez tega bi tipkovnica začela na vrhu strani. */
        <OkvirVidea video={video} prevzemiFokus />
      ) : (
        <div className="video-naslovnica">
          <div className="video-naslovnica__glava">
            <span className="video-naslovnica__znamka">
              <ZnakTurnirko />
              Turnirko
            </span>
            <span className="video-naslovnica__za">za organizatorje</span>
          </div>
          <div className="video-naslovnica__sredina">
            <span className="video-naslovnica__nad">
              {video.stevilka === UVODNI_VIDEO ? 'začni tukaj' : `video ${video.stevilka}`}
            </span>
            <Naslov className="video-naslovnica__naslov">{video.naslov}</Naslov>
          </div>
          <div className="video-naslovnica__noga">
            <span className="video-naslovnica__opis">{video.opis}</span>
            <span className="video-naslovnica__dolzina">{video.dolzina} · YouTube</span>
            <button
              type="button"
              className="gumb gumb--glavni video-naslovnica__gumb"
              aria-label={`Predvajaj video »${video.naslov}«`}
              onClick={predvajaj}
            >
              Predvajaj
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/* Vrstica kratkega videa; video se odpre pod njo. V članku je številka oznaka nad
   naslovom, ker vrstica stoji sama in ne v seznamu. */
function VrsticaVidea({ video, vClanku = false }: { video: Video; vClanku?: boolean }) {
  const { tece, predvajaj, ustavi } = usePredvajanje()
  return (
    <div className={'video' + (vClanku ? ' video--clanek' : '')}>
      <button
        type="button"
        className="video-vrstica"
        aria-expanded={tece}
        onClick={tece ? ustavi : predvajaj}
      >
        {!vClanku && <span className="video-vrstica__st">{video.stevilka}</span>}
        <span className="video-vrstica__besedilo">
          {vClanku && (
            <span className="video-vrstica__nad">
              {video.stevilka === UVODNI_VIDEO ? 'Uvodni video' : `Video ${video.stevilka}`} · YouTube
            </span>
          )}
          <strong>{video.naslov}</strong>
          {!vClanku && <span className="video-vrstica__opis">{video.opis}</span>}
        </span>
        <span className="video-vrstica__dolzina">{video.dolzina}</span>
        <span className="video-vrstica__dejanje">{tece ? 'Zapri' : 'Predvajaj'}</span>
      </button>
      {tece && <OkvirVidea video={video} />}
    </div>
  )
}

/* Razdelek »Videi« na vrhu strani Pomoč. */
export function VideiPomoci() {
  return imaObjavljeneVidee() ? <RazdelekVidei /> : null
}

function RazdelekVidei() {
  const vidni = vidniVidei(useBranjeListkovNaVoljo())
  if (vidni.length === 0) return null
  const { uvod, skupine } = videiPomoci(vidni)
  return (
    <section className="pomoc-sklop pomoc-videi">
      <div className="naslovna-vrstica">
        <h2>Videi</h2>
        <span className="sekcija__meta">{obsegVideov(vidni)}</span>
      </div>
      {uvod && <NaslovnicaVidea video={uvod} />}
      {skupine.map((skupina) => (
        <div key={skupina.naslov} className="pomoc-videi__skupina">
          <h3 className="pomoc-videi__naslov">{skupina.naslov}</h3>
          <ol className="pomoc-videi__seznam">
            {skupina.videi.map((v) => (
              <li key={v.stevilka}>
                <VrsticaVidea video={v} />
              </li>
            ))}
          </ol>
        </div>
      ))}
    </section>
  )
}

/* Video v članku (blok `video`): na strani Pomoč in v predalu. Brez oznake ga ni;
   o branju listkov strežnik vpraša šele, ko je na vrsti prav ta video. */
export function VideoClanka({ stevilka }: { stevilka: number }) {
  const video = objavljenVideo(stevilka)
  if (!video) return null
  return stevilka === VIDEO_BRANJE_LISTKOV ? (
    <VideoZaBranjeListkov video={video} />
  ) : (
    <VrsticaVidea video={video} vClanku />
  )
}

function VideoZaBranjeListkov({ video }: { video: Video }) {
  return useBranjeListkovNaVoljo() ? <VrsticaVidea video={video} vClanku /> : null
}
