/* Pogled »Skupine« na strani dogodka: vsaka skupina je ploščica z mini lestvico (vrstni
   red, kdo napreduje in stanje se vidijo brez klika), izbrana se razpre v ploskev s
   tabelo vsak z vsakim (matrika) ali s tekmami po kolih. Izenačene po zmagah poveže
   moder oklepaj ob mestih; klik nanj odpre izračun TEGA kroga (KrogOkno).

   Prenova 8. 12. 2026 po design_handoff_skupine_matrika (različica 1b, DESIGN.md 5l).
   Zamenja zložljive vrstice (SkupinaVrstica + VsebinaSkupine) in gumb »Kako je bil
   izračunan krog?«; SV regija ju še uporablja. Vse se izpelje iz MrezaDto
   (pomozno/skupine), zaledje je nespremenjeno.

   Na namizju je odprta največ ena skupina (ponoven klik jo zapre), privzeto nobena. Na
   telefonu (≤ 640 px) je izbirnik skupin vodoraven trak in izbrana je vedno ena. Izbira
   pogleda (Matrika / Po kolih) velja za vse skupine. */
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

import type { KrogDto, MrezaDto, SkupinaDto, TekmaDto } from '../api/tipi'
import { dobljeni } from '../pomozno/naprava'
import {
  OZNAKA_STANJA,
  besediloNapredovanja,
  celicaMatrike,
  claniSkupine,
  kolaSkupine,
  krogClana,
  legaZareze,
  metaSkupine,
  naslovKroga,
  opisSkupine,
  stanjeSkupine,
  steviloStolpcev,
  tekmeSkupine,
  vrstaMesta,
  type CelicaMatrike as Celica,
  type ClanSkupine,
  type KoloSkupine,
  type StanjeSkupine,
} from '../pomozno/skupine'
import { zabelezi } from '../pomozno/statistika'
import { useTelefon } from '../pomozno/telefon'
import { useTekmaVZivo } from '../pomozno/vZivo'
import { KrogOkno } from './KrogOkno'
import { obTipki, type KlikTekme } from './TekmaKartica'

export type PogledSkupine = 'matrika' | 'kola'

export interface SekcijaSkupin {
  kljuc: string
  /* Naslov stopnje (»Predtekmovanje«, »Finalne skupine«); null, kadar je stopnja ena. */
  naslov: string | null
  skupine: SkupinaDto[]
}

interface Lastnosti {
  podatki: MrezaDto
  sekcije: SekcijaSkupin[]
  klik?: KlikTekme
  /* Koliko jih napreduje (2 pri skupinah + izločilnem); pri formatu TOP nihče. */
  napreduje?: number
  ekipno: boolean
  /* Skupina, odprta ob prihodu (povezava na skupino); na namizju sicer nobena. */
  zacetnaIzbrana?: number | null
  zacetniPogled?: PogledSkupine
}

/* Vse, kar ploščica, ploskev in okno potrebujejo o eni skupini. */
interface Skupina {
  dto: SkupinaDto
  tekme: TekmaDto[]
  clani: ClanSkupine[]
  stanje: { stanje: StanjeSkupine; odigrane: number; vse: number }
  opis: string
}

export function SkupinePregled({
  podatki,
  sekcije,
  klik,
  napreduje,
  ekipno,
  zacetnaIzbrana = null,
  zacetniPogled = 'matrika',
}: Lastnosti) {
  const jeTelefon = useTelefon()
  const [izbrana, nastaviIzbrano] = useState<number | null>(zacetnaIzbrana)
  const [pogled, nastaviPogled] = useState<PogledSkupine>(zacetniPogled)
  const [odprtKrog, nastaviOdprtKrog] = useState<{ skupina: Skupina; krog: KrogDto } | null>(null)

  const vseSkupine = useMemo(
    () =>
      sekcije.flatMap((sekcija) =>
        sekcija.skupine.map((dto): Skupina => {
          const tekme = tekmeSkupine(podatki, dto)
          return {
            dto,
            tekme,
            clani: claniSkupine(dto, podatki.prijave, ekipno),
            stanje: stanjeSkupine(tekme),
            opis: opisSkupine(dto, ekipno),
          }
        }),
      ),
    [sekcije, podatki, ekipno],
  )
  const poId = new Map(vseSkupine.map((s) => [s.dto.id, s]))

  const odpriKrog = (skupina: Skupina, idPrijave: number) => {
    const krog = krogClana(skupina.dto, idPrijave)
    if (!krog) return
    nastaviOdprtKrog({ skupina, krog })
    zabelezi('izracun-kroga-odprt', { kje: 'skupine' })
  }

  const okno = odprtKrog && (
    <KrogOkno
      oznaka={odprtKrog.skupina.dto.oznaka}
      krog={odprtKrog.krog}
      clani={odprtKrog.skupina.clani}
      tekme={odprtKrog.skupina.tekme}
      ekipno={ekipno}
      onZapri={() => nastaviOdprtKrog(null)}
    />
  )

  const izbirnikPogleda = (razred: string) => (
    <div className={razred} role="group" aria-label="Prikaz skupine">
      {(['matrika', 'kola'] as const).map((p) => (
        <button
          key={p}
          type="button"
          className={'izbirnik-pogleda__gumb' + (pogled === p ? ' izbirnik-pogleda__gumb--aktiven' : '')}
          aria-pressed={pogled === p}
          onClick={() => nastaviPogled(p)}
        >
          {p === 'matrika' ? 'Matrika' : 'Po kolih'}
        </button>
      ))}
    </div>
  )

  const vsebinaSkupine = (s: Skupina, telefon: boolean) =>
    pogled === 'matrika' ? (
      telefon ? (
        <MatrikaTelefon skupina={s} napreduje={napreduje} ekipno={ekipno} klik={klik} odpriKrog={odpriKrog} />
      ) : (
        <Matrika skupina={s} napreduje={napreduje} ekipno={ekipno} klik={klik} odpriKrog={odpriKrog} />
      )
    ) : (
      <KolaSkupine skupina={s} klik={klik} telefon={telefon} />
    )

  if (jeTelefon) {
    /* Na telefonu je vedno izbrana ena: privzeto prva, ki še ni končana. */
    const prikazana =
      (izbrana !== null ? poId.get(izbrana) : undefined)
      ?? vseSkupine.find((s) => s.stanje.stanje !== 'koncana')
      ?? vseSkupine[0]
    if (!prikazana) return null
    return (
      <div className="skupine-pogled skupine-pogled--telefon">
        {sekcije.map((sekcija) => {
          const skupine = sekcija.skupine.map((dto) => poId.get(dto.id)!)
          /* Do pet skupin gre v eno vrsto (tudi na 360 px). Več jih stoji v mreži manjših
             ploščic, da gledalec vidi vse naenkrat; vodoravni trak je skril vse od šeste
             naprej in nič ni kazalo, da so tam. */
          const mreza = skupine.length > 5
          return (
            <div key={sekcija.kljuc} className="skupine-trak-sklop">
              {sekcija.naslov && <p className="skupine-trak__sekcija">{sekcija.naslov}</p>}
              <div
                className={'skupine-trak' + (mreza ? ' skupine-trak--mreza' : '')}
                role="group"
                aria-label={sekcija.naslov ?? 'Skupine'}
              >
                {skupine.map((s) => {
                  const je = s === prikazana
                  return (
                    <button
                      key={s.dto.id}
                      type="button"
                      className={'skupine-trak__gumb' + (je ? ' skupine-trak__gumb--izbran' : '')}
                      aria-pressed={je}
                      aria-label={`Skupina ${s.dto.oznaka}, ${OZNAKA_STANJA[s.stanje.stanje].toLowerCase()}`}
                      onClick={() => nastaviIzbrano(s.dto.id)}
                    >
                      <span
                        className={'skupine-trak__oznaka' + (s.dto.oznaka.length > 2 ? ' skupine-trak__oznaka--dolga' : '')}
                      >
                        {s.dto.oznaka}
                      </span>
                      <Palica stanje={s.stanje} razred="skupine-trak__palica" />
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
        <div className="skupine-pogled__naslov-tel">
          <h2 className="skupine-pogled__ime-tel">Skupina {prikazana.dto.oznaka}</h2>
          <span className="skupine-pogled__meta-tel">{metaSkupine(prikazana.opis, prikazana.stanje, napreduje)}</span>
        </div>
        {izbirnikPogleda('izbirnik-pogleda izbirnik-pogleda--telefon')}
        {vsebinaSkupine(prikazana, true)}
        {okno}
      </div>
    )
  }

  return (
    <Mreza>
      {(stolpcev) => (
        <>
          {sekcije.map((sekcija) => {
            const skupine = sekcija.skupine.map((dto) => poId.get(dto.id)!)
            const vrste: Skupina[][] = []
            for (let i = 0; i < skupine.length; i += stolpcev) vrste.push(skupine.slice(i, i + stolpcev))
            return (
              <div key={sekcija.kljuc} className="skupine-pogled__sekcija">
                {sekcija.naslov && <p className="podnaslov-sekcije">{sekcija.naslov}</p>}
                {vrste.map((vrsta) => {
                  const indeks = vrsta.findIndex((s) => s.dto.id === izbrana)
                  const odprta = indeks >= 0 ? vrsta[indeks] : null
                  return (
                    <div key={vrsta[0].dto.id} className="skupine-pogled__vrsta">
                      <div
                        className="skupine-pogled__ploscice"
                        style={{ gridTemplateColumns: `repeat(${stolpcev}, minmax(0, 1fr))` }}
                      >
                        {vrsta.map((s) => (
                          <PloscicaSkupine
                            key={s.dto.id}
                            skupina={s}
                            izbrana={s.dto.id === izbrana}
                            napreduje={napreduje}
                            naKlik={() => nastaviIzbrano((prej) => (prej === s.dto.id ? null : s.dto.id))}
                          />
                        ))}
                      </div>
                      {odprta && (
                        <div
                          className="ploskev-skupine"
                          id={`skupina-${odprta.dto.id}`}
                          role="region"
                          aria-label={`Skupina ${odprta.dto.oznaka}`}
                        >
                          <span
                            className="ploskev-skupine__zareza"
                            style={{ left: legaZareze(indeks, stolpcev) }}
                            aria-hidden="true"
                          />
                          <div className="ploskev-skupine__glava">
                            <div className="ploskev-skupine__naslovi">
                              <h2 className="ploskev-skupine__naslov">Skupina {odprta.dto.oznaka}</h2>
                              <span className="ploskev-skupine__meta">
                                {metaSkupine(odprta.opis, odprta.stanje, napreduje)}
                              </span>
                            </div>
                            {izbirnikPogleda('izbirnik-pogleda')}
                          </div>
                          {vsebinaSkupine(odprta, false)}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )
          })}
          {okno}
        </>
      )}
    </Mreza>
  )
}

/* Število stolpcev ploščic se izračuna iz širine vsebnika in ne iz okna, ker je od njega
   odvisno, pod katero vrsto pride ploskev izbrane skupine. */
function Mreza({ children }: { children: (stolpcev: number) => ReactNode }) {
  const vsebnik = useRef<HTMLDivElement>(null)
  const [stolpcev, nastaviStolpcev] = useState(3)
  useLayoutEffect(() => {
    const element = vsebnik.current
    if (!element) return
    const izmeri = () => nastaviStolpcev(steviloStolpcev(element.clientWidth))
    izmeri()
    const opazovalec = new ResizeObserver(izmeri)
    opazovalec.observe(element)
    return () => opazovalec.disconnect()
  }, [])
  return (
    <div className="skupine-pogled" ref={vsebnik}>
      {children(stolpcev)}
    </div>
  )
}

function Palica({ stanje, razred }: { stanje: Skupina['stanje']; razred: string }) {
  const delez = stanje.vse > 0 ? Math.round((stanje.odigrane / stanje.vse) * 100) : 0
  return (
    <span className={razred}>
      <span
        className={'palica-skupine' + (stanje.stanje === 'koncana' ? ' palica-skupine--koncana' : '')}
        style={{ width: `${delez}%` }}
      />
    </span>
  )
}

function PloscicaSkupine({
  skupina,
  izbrana,
  napreduje,
  naKlik,
}: {
  skupina: Skupina
  izbrana: boolean
  napreduje?: number
  naKlik: () => void
}) {
  const { stanje } = skupina
  return (
    <button
      type="button"
      className={'ploscica-skupine' + (izbrana ? ' ploscica-skupine--izbrana' : '')}
      aria-expanded={izbrana}
      aria-controls={`skupina-${skupina.dto.id}`}
      onClick={naKlik}
    >
      <span className="ploscica-skupine__glava">
        <span className="ploscica-skupine__oznaka">{skupina.dto.oznaka}</span>
        <span className="ploscica-skupine__stanje">
          <span className={`ploscica-skupine__stanje-${stanje.stanje}`}>
            {OZNAKA_STANJA[stanje.stanje]}
            {stanje.stanje === 'vteku' && ` · ${stanje.odigrane}/${stanje.vse}`}
          </span>
          <span className="ploscica-skupine__opis">{skupina.opis}</span>
        </span>
      </span>
      <Palica stanje={stanje} razred="ploscica-skupine__palica" />
      {skupina.clani.map((clan) => (
        <span key={clan.idPrijave} className="ploscica-skupine__vrstica">
          <span
            className={`ploscica-skupine__mesto ploscica-skupine__mesto--${vrstaMesta(clan.mesto, stanje.stanje, napreduje)}`}
          >
            {clan.mesto}
          </span>
          <span className="ploscica-skupine__priimek">
            {clan.priimek}
            {clan.krog !== null && (
              <>
                <span className="ploscica-skupine__krog" aria-hidden="true">°</span>
                <span className="samo-za-bralnik"> (krog)</span>
              </>
            )}
          </span>
          <span className="ploscica-skupine__bilanca">
            {clan.zmage}–{clan.porazi}
          </span>
        </span>
      ))}
      <span className="ploscica-skupine__noga">{izbrana ? 'Zapri ↑' : 'Odpri matriko ↓'}</span>
    </button>
  )
}

/* ---------- Matrika (namizje) ---------- */

interface LastnostiMatrike {
  skupina: Skupina
  napreduje?: number
  ekipno: boolean
  klik?: KlikTekme
  odpriKrog: (skupina: Skupina, idPrijave: number) => void
}

function opisKroga(skupina: Skupina, idPrijave: number): string {
  const krog = krogClana(skupina.dto, idPrijave)
  return krog ? naslovKroga(krog).replace('Krog za', 'Izračun kroga za') : 'Izračun kroga'
}

/* Črta napredovanja stoji pod zadnjim, ki napreduje — samo, ko skupina teče ali je
   končana in ko kdo res ostane pod njo. */
/* Par in ekipa nimata svojega profila. */
function imaProfil(clan: ClanSkupine, ekipno: boolean): boolean {
  return clan.idIgralca !== null && !ekipno && !clan.polno.includes(' / ')
}

function imaCrto(skupina: Skupina, napreduje: number | undefined, clan: ClanSkupine): boolean {
  return (
    napreduje !== undefined
    && skupina.stanje.stanje !== 'ni'
    && clan.mesto === napreduje
    && skupina.clani.length > napreduje
  )
}

function Matrika({ skupina, napreduje, ekipno, klik, odpriKrog }: LastnostiMatrike) {
  const { clani } = skupina
  const idNapisa = `matrika-${skupina.dto.id}`
  const imaKrog = clani.some((c) => c.krog !== null)
  return (
    <div className="matrika">
      <div className="matrika__tabela" role="table" aria-labelledby={idNapisa}>
        <span id={idNapisa} className="samo-za-bralnik">
          Skupina {skupina.dto.oznaka}: vrstica je {ekipno ? 'ekipa' : 'igralec'}, stolpec nasprotnik, izid je z vidika
          vrstice
        </span>
        <div className="matrika__glava" role="row">
          <span className="matrika__glava-mesto" role="columnheader">#</span>
          <span aria-hidden="true" />
          <span role="columnheader">{ekipno ? 'Ekipa' : 'Igralec'}</span>
          <span className="matrika__glava-rating" role="columnheader">{ekipno ? '' : 'Rating'}</span>
          <span className="matrika__stolpci" role="none">
            {clani.map((c) => (
              <span key={c.idPrijave} className="matrika__stolpec" role="columnheader">
                <span className="matrika__stolpec-mesto">{c.mesto}</span>
                <span className="matrika__stolpec-ime">{c.priimek}</span>
              </span>
            ))}
          </span>
          <span aria-hidden="true" />
          <span className="matrika__glava-bilanca" role="columnheader">Z – P</span>
          <span className="matrika__glava-nizi" role="columnheader">{ekipno ? 'Tekme' : 'Nizi'}</span>
        </div>
        {clani.map((clan) => (
          <div key={clan.idPrijave} role="none">
            <div className="matrika__vrstica" role="row">
              <span className="matrika__mesto" role="cell">
                <span
                  className={`matrika__kvadrat matrika__kvadrat--${vrstaMesta(clan.mesto, skupina.stanje.stanje, napreduje)}`}
                >
                  {clan.mesto}
                </span>
              </span>
              {clan.legaVKrogu ? (
                <span className="matrika__oklepaj-celica" role="cell">
                  <button
                    type="button"
                    className={`matrika__oklepaj matrika__oklepaj--${clan.legaVKrogu}`}
                    aria-label={opisKroga(skupina, clan.idPrijave)}
                    title="Izračun kroga"
                    onClick={() => odpriKrog(skupina, clan.idPrijave)}
                  >
                    {clan.legaVKrogu === 'prvi' && (
                      <span className="matrika__oklepaj-znak" aria-hidden="true">°</span>
                    )}
                    <span className="matrika__oklepaj-crta" aria-hidden="true" />
                    <span className="matrika__oklepaj-kljuka" aria-hidden="true" />
                  </button>
                </span>
              ) : (
                <span aria-hidden="true" />
              )}
              <span className="matrika__igralec" role="rowheader">
                {imaProfil(clan, ekipno) ? (
                  <Link to={`/igralci/${clan.idIgralca}/profil`} className="matrika__ime">
                    {clan.polno}
                  </Link>
                ) : (
                  <span className="matrika__ime">{clan.polno}</span>
                )}
                {clan.podnapis && <span className="matrika__klub">{clan.podnapis}</span>}
              </span>
              <span className="matrika__rating" role="cell">
                {clan.ratingi.map((r, i) => (
                  <span key={i}>{r}</span>
                ))}
              </span>
              <span className="matrika__celice" role="none">
                {clani.map((nasprotnik) => (
                  <CelicaMatrike
                    key={nasprotnik.idPrijave}
                    celica={celicaMatrike(skupina.tekme, clan.idPrijave, nasprotnik.idPrijave)}
                    clan={clan}
                    nasprotnik={nasprotnik}
                    klik={klik}
                  />
                ))}
              </span>
              <span aria-hidden="true" />
              <span className="matrika__bilanca" role="cell" aria-label={`${clan.zmage} zmag, ${clan.porazi} porazov`}>
                <span className="matrika__z">{clan.zmage}</span>
                <span className="matrika__crtica">–</span>
                <span className="matrika__p">{clan.porazi}</span>
              </span>
              <span className="matrika__nizi" role="cell">
                {clan.niziZa}:{clan.niziProti}
              </span>
            </div>
            {imaCrto(skupina, napreduje, clan) && (
              <div
                className={'matrika__rez' + (skupina.stanje.stanje === 'koncana' ? '' : ' matrika__rez--v-teku')}
                aria-hidden="true"
              >
                <span className="matrika__rez-oznaka">{besediloNapredovanja(skupina.stanje, napreduje!, false)}</span>
                <span className="matrika__rez-crta" />
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="matrika__legenda">
        <span className="matrika__legenda-postavke">
          <Postavka znak="zmaga">Zmaga</Postavka>
          <Postavka znak="poraz">Poraz</Postavka>
          <Postavka znak="vigri">V igri</Postavka>
          <Postavka znak="ni">Še ni odigrano</Postavka>
          {napreduje !== undefined && <Postavka znak="napreduje">Napreduje</Postavka>}
          {imaKrog && (
            <span className="matrika__legenda-postavka matrika__legenda-postavka--krog">
              <span className="matrika__legenda-stopinja" aria-hidden="true">°</span>Krog — klikni modri oklepaj
            </span>
          )}
        </span>
        <span className="matrika__legenda-smer">
          Vrstica = {ekipno ? 'ekipa' : 'igralec'}, stolpec = nasprotnik
        </span>
      </div>
    </div>
  )
}

function Postavka({ znak, children }: { znak: string; children: ReactNode }) {
  return (
    <span className="matrika__legenda-postavka">
      <span className={`matrika__znak matrika__znak--${znak}`} />
      {children}
    </span>
  )
}

/* Ena celica matrike. Klikljiva je (organizatorju vnos rezultata, gledalcu točke po
   nizih) po istem pravilu kot vrstica seznama tekem (KlikTekme). */
function CelicaMatrike({
  celica,
  clan,
  nasprotnik,
  klik,
  telefon = false,
}: {
  celica: Celica
  clan: ClanSkupine
  nasprotnik: ClanSkupine
  klik?: KlikTekme
  telefon?: boolean
}) {
  const tekma = celica.vrsta === 'jaz' ? null : celica.tekma
  const vZivo = useTekmaVZivo(tekma?.id ?? -1)
  const osnova = telefon ? 'matrika-tel__celica' : 'matrika__celica'
  if (celica.vrsta === 'jaz') {
    return <span className={`${osnova} ${osnova}--jaz`} role="cell" aria-hidden="true" />
  }
  let vsebina: ReactNode
  let opis: string
  if (celica.vrsta === 'zmaga' || celica.vrsta === 'poraz') {
    vsebina = celica.izid
    opis = `${celica.izid}, ${celica.vrsta}${celica.posebni && celica.izid !== celica.posebni ? `, ${celica.posebni}` : ''}`
  } else if (celica.vrsta === 'vigri') {
    let izid: string | null = null
    if (vZivo) {
      const d = vZivo.dobljene1 !== null && vZivo.dobljene2 !== null
        ? { 1: vZivo.dobljene1, 2: vZivo.dobljene2 }
        : dobljeni(vZivo.nizi)
      izid = celica.prvi ? `${d[1]}:${d[2]}` : `${d[2]}:${d[1]}`
    }
    vsebina = telefon ? (izid ?? <span className="matrika-tel__vigri-oznaka">v igri</span>) : (
      <>
        {izid && <span className="matrika__vigri-izid">{izid}</span>}
        <span className="matrika__vigri-oznaka">v igri</span>
      </>
    )
    opis = izid ? `v igri, ${izid}` : 'v igri'
  } else {
    vsebina = '–'
    opis = 'še ni odigrano'
  }
  const klikljiva = tekma !== null && klik !== undefined && klik.klikljiva(tekma)
  return (
    <span className={`${osnova} ${osnova}--${celica.vrsta}`} role="cell">
      <span aria-hidden="true">{vsebina}</span>
      {klikljiva ? (
        <button
          type="button"
          className="matrika__celica-gumb"
          aria-label={`${clan.priimek} proti ${nasprotnik.priimek}: ${opis}`}
          title={klik.namig(tekma)}
          onClick={() => klik.naKlik(tekma)}
        />
      ) : (
        <span className="samo-za-bralnik">{`${clan.priimek} proti ${nasprotnik.priimek}: ${opis}`}</span>
      )}
    </span>
  )
}

/* ---------- Matrika (telefon) ---------- */

/* Najožja vrstica, ki še gre brez drsenja: mesto 36 + ime vsaj 64 + celice po 38 z
   razmikom 2 + Z–P 40 + trije razmiki po 8 (mora se ujemati z mrežo .matrika-tel__vrstica). */
function sirinaBrezDrsenja(stClanov: number): number {
  return 36 + 64 + stClanov * 40 - 2 + 40 + 3 * 8
}

/* Vse vrstice matrike so enako široke (sicer bi dolgo ime ali klub vrstico raztegnil in
   izidi ne bi stali pod svojo številko). Ko celice ne gredo v širino telefona, tabela
   drsi vodoravno, mesto in ime pa stojita; robova povesta, da je levo ali desno še kaj. */
function useDrsenjeMatrike(stClanov: number) {
  const tabela = useRef<HTMLDivElement>(null)
  const [stanje, nastaviStanje] = useState({ drsi: false, levo: false, desno: false })
  useLayoutEffect(() => {
    const element = tabela.current
    if (!element) return
    const posodobi = () => {
      const drsi = element.clientWidth < sirinaBrezDrsenja(stClanov)
      const levo = element.scrollLeft > 1
      const desno = element.scrollLeft + element.clientWidth < element.scrollWidth - 1
      nastaviStanje((prej) =>
        prej.drsi === drsi && prej.levo === levo && prej.desno === desno ? prej : { drsi, levo, desno },
      )
    }
    posodobi()
    /* Glava se razširi, ko se prižge drsenje (ime dobi več prostora): šele takrat je
       znano, ali je desno še kaj. */
    const opazovalec = new ResizeObserver(posodobi)
    opazovalec.observe(element)
    const glava = element.querySelector('.matrika-tel__glava')
    if (glava) opazovalec.observe(glava)
    element.addEventListener('scroll', posodobi, { passive: true })
    return () => {
      opazovalec.disconnect()
      element.removeEventListener('scroll', posodobi)
    }
  }, [stClanov])
  return [tabela, stanje] as const
}

function MatrikaTelefon({ skupina, napreduje, ekipno, klik, odpriKrog }: LastnostiMatrike) {
  const { clani } = skupina
  const idNapisa = `matrika-tel-${skupina.dto.id}`
  const imaKrog = clani.some((c) => c.krog !== null)
  const [tabela, drsenje] = useDrsenjeMatrike(clani.length)
  /* Ime in klub sta v eni vrstici odrezana; tap na igralca pokaže polno ime in cel podnapis. */
  const [odprti, nastaviOdprte] = useState<ReadonlySet<number>>(() => new Set())
  const preklopi = (idPrijave: number) =>
    nastaviOdprte((prej) => {
      const nov = new Set(prej)
      if (!nov.delete(idPrijave)) nov.add(idPrijave)
      return nov
    })
  return (
    <div className="matrika-tel">
      <div
        className={
          'matrika-tel__okvir'
          + (drsenje.levo ? ' matrika-tel__okvir--levo' : '')
          + (drsenje.desno ? ' matrika-tel__okvir--desno' : '')
        }
      >
        <div
          ref={tabela}
          className={'matrika-tel__tabela' + (drsenje.drsi ? ' matrika-tel__tabela--drsi' : '')}
          style={{ '--clanov': clani.length } as CSSProperties}
          role="table"
          aria-labelledby={idNapisa}
        >
          <span id={idNapisa} className="samo-za-bralnik">
            Skupina {skupina.dto.oznaka}: vrstica je {ekipno ? 'ekipa' : 'igralec'}, stolpec nasprotnik
          </span>
          <div className="matrika-tel__glava" role="row">
            <span className="matrika-tel__glava-mesto" role="columnheader">#</span>
            <span className="matrika-tel__glava-ime" role="columnheader">{ekipno ? 'Ekipa' : 'Igralec'}</span>
            <span className="matrika-tel__stolpci" role="none">
              {clani.map((c) => (
                <span key={c.idPrijave} className="matrika-tel__stolpec" role="columnheader" aria-label={c.priimek}>
                  {c.mesto}
                </span>
              ))}
            </span>
            <span className="matrika-tel__glava-bilanca" role="columnheader">Z–P</span>
          </div>
          {clani.map((clan) => {
            const vrsta = vrstaMesta(clan.mesto, skupina.stanje.stanje, napreduje)
            const kvadrat = (
              <span
                className={
                  `matrika-tel__kvadrat matrika-tel__kvadrat--${vrsta}`
                  + (clan.krog !== null && vrsta === 'ostali' ? ' matrika-tel__kvadrat--krog' : '')
                }
              >
                {clan.mesto}
              </span>
            )
            /* Rating stoji za klubom in se ne odreže: pri dolgem klubu se skrajša samo klub. */
            const rating = clan.ratingi.length > 0 ? clan.ratingi.join(' / ') : null
            const odprt = odprti.has(clan.idPrijave)
            return (
              <div key={clan.idPrijave} role="none">
                <div className="matrika-tel__vrstica" role="row">
                  {clan.legaVKrogu ? (
                    <button
                      type="button"
                      className={`matrika-tel__mesto matrika-tel__mesto--krog matrika-tel__mesto--${clan.legaVKrogu}`}
                      aria-label={`${clan.mesto}. mesto, ${opisKroga(skupina, clan.idPrijave)}`}
                      onClick={() => odpriKrog(skupina, clan.idPrijave)}
                    >
                      <span className="matrika-tel__crta" aria-hidden="true" />
                      <span className="matrika-tel__kljuka" aria-hidden="true" />
                      {kvadrat}
                      <span className="matrika-tel__stopinja" aria-hidden="true">°</span>
                    </button>
                  ) : (
                    <span className="matrika-tel__mesto" role="cell">{kvadrat}</span>
                  )}
                  <span className="matrika-tel__igralec" role="rowheader">
                    <button
                      type="button"
                      className={'matrika-tel__razsiri' + (odprt ? ' matrika-tel__razsiri--odprt' : '')}
                      aria-expanded={odprt}
                      onClick={() => preklopi(clan.idPrijave)}
                    >
                      <span className="matrika-tel__ime">{odprt ? clan.polno : clan.kratko}</span>
                      {(clan.podnapis || rating) && (
                        <span className="matrika-tel__pod">
                          {clan.podnapis && <span className="matrika-tel__klub">{clan.podnapis}</span>}
                          {rating && <span className="matrika-tel__rating">{clan.podnapis ? ` · ${rating}` : rating}</span>}
                        </span>
                      )}
                    </button>
                    {odprt && imaProfil(clan, ekipno) && (
                      <Link to={`/igralci/${clan.idIgralca}/profil`} className="matrika-tel__profil"
                        aria-label={`Profil: ${clan.polno}`}>
                        Profil →
                      </Link>
                    )}
                  </span>
                  <span className="matrika-tel__celice" role="none">
                    {clani.map((nasprotnik) => (
                      <CelicaMatrike
                        key={nasprotnik.idPrijave}
                        celica={celicaMatrike(skupina.tekme, clan.idPrijave, nasprotnik.idPrijave)}
                        clan={clan}
                        nasprotnik={nasprotnik}
                        klik={klik}
                        telefon
                      />
                    ))}
                  </span>
                  <span className="matrika-tel__bilanca" role="cell">
                    {clan.zmage}–{clan.porazi}
                  </span>
                </div>
                {imaCrto(skupina, napreduje, clan) && (
                  <div
                    className={'matrika-tel__rez' + (skupina.stanje.stanje === 'koncana' ? '' : ' matrika__rez--v-teku')}
                    aria-hidden="true"
                  >
                    <span className="matrika-tel__rez-oznaka">{besediloNapredovanja(skupina.stanje, napreduje!, true)}</span>
                    <span className="matrika__rez-crta" />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
      <div className="matrika-tel__legenda">
        <PostavkaTel znak="zmaga">Zmaga</PostavkaTel>
        <PostavkaTel znak="poraz">Poraz</PostavkaTel>
        <PostavkaTel znak="ni">Ni odigrano</PostavkaTel>
        {napreduje !== undefined && <PostavkaTel znak="napreduje">Napreduje</PostavkaTel>}
        {imaKrog && (
          <span className="matrika-tel__legenda-postavka matrika__legenda-postavka--krog">
            <span className="matrika-tel__legenda-stopinja" aria-hidden="true">°</span>Krog — tapni mesto
          </span>
        )}
      </div>
    </div>
  )
}

function PostavkaTel({ znak, children }: { znak: string; children: ReactNode }) {
  return (
    <span className="matrika-tel__legenda-postavka">
      <span className={`matrika__znak matrika-tel__znak matrika__znak--${znak}`} />
      {children}
    </span>
  )
}

/* ---------- Po kolih ---------- */

const OZNAKA_KOLA: Record<KoloSkupine['stanje'], string> = {
  odigrano: 'Odigrano',
  vteku: 'V teku',
  caka: 'Čaka',
}

function KolaSkupine({ skupina, klik, telefon }: { skupina: Skupina; klik?: KlikTekme; telefon: boolean }) {
  const kola = kolaSkupine(skupina.tekme, skupina.clani)
  const poId = new Map(skupina.clani.map((c) => [c.idPrijave, c]))
  return (
    <div className={'kola-skupine' + (telefon ? ' kola-skupine--telefon' : '')}>
      {kola.map((kolo) => (
        <div key={kolo.kolo} className="kola-skupine__kolo">
          <div className="kola-skupine__glava">
            <span className="kola-skupine__naslov">{kolo.kolo}. kolo</span>
            <span className={`kola-skupine__stanje kola-skupine__stanje--${kolo.stanje}`}>
              {OZNAKA_KOLA[kolo.stanje]}
            </span>
          </div>
          {kolo.tekme.map((tekma) => (
            <TekmaKola key={tekma.id} tekma={tekma} poId={poId} klik={klik} telefon={telefon} />
          ))}
          {kolo.prosti.length > 0 && (
            <div className="kola-skupine__prost">Prost: {kolo.prosti.map((c) => c.kratko).join(', ')}</div>
          )}
        </div>
      ))}
    </div>
  )
}

/* Tekma kot semafor v dveh vrsticah; klikljiv je cel blok. */
function TekmaKola({
  tekma,
  poId,
  klik,
  telefon,
}: {
  tekma: TekmaDto
  poId: Map<number, ClanSkupine>
  klik?: KlikTekme
  telefon: boolean
}) {
  const vZivo = useTekmaVZivo(tekma.id)
  const koncana = tekma.status === 'KONCANA'
  const vIgri = tekma.status === 'V_IGRI'
  let izid: [string, string] = ['–', '–']
  if (koncana) izid = [String(tekma.dobljeniNizi1), String(tekma.dobljeniNizi2)]
  else if (vIgri && vZivo) {
    const d = vZivo.dobljene1 !== null && vZivo.dobljene2 !== null
      ? { 1: vZivo.dobljene1, 2: vZivo.dobljene2 }
      : dobljeni(vZivo.nizi)
    izid = [String(d[1]), String(d[2])]
  } else if (vIgri) izid = ['', '']
  const strani = [tekma.udelezenec1, tekma.udelezenec2].map((u, i) => {
    const id = u?.idPrijave
    return {
      ime: (id !== undefined ? poId.get(id)?.polno : undefined) ?? u?.polnoIme ?? '—',
      zmagal: koncana && id !== undefined && tekma.idZmagovalcaPrijave === id,
      izgubil: koncana && id !== undefined && tekma.idZmagovalcaPrijave !== id,
      izid: izid[i],
    }
  })
  const klikljiva = klik !== undefined && klik.klikljiva(tekma)
  return (
    <div
      className={'kola-skupine__tekma' + (klikljiva ? ' kola-skupine__tekma--klikljiva' : '')}
      role={klikljiva ? 'button' : undefined}
      tabIndex={klikljiva ? 0 : undefined}
      title={klikljiva ? klik.namig(tekma) : undefined}
      onClick={klikljiva ? () => klik.naKlik(tekma) : undefined}
      onKeyDown={klikljiva ? (d) => obTipki(d, () => klik.naKlik(tekma)) : undefined}
    >
      {vIgri && !telefon && <span className="kola-skupine__znacka">V igri</span>}
      {strani.map((stran, i) => (
        <span key={i} className="kola-skupine__vrsta">
          <span
            className={
              'kola-skupine__ime'
              + (stran.zmagal ? ' kola-skupine__ime--zmaga' : stran.izgubil ? ' kola-skupine__ime--poraz' : '')
            }
          >
            {stran.ime}
          </span>
          <span
            className={
              'kola-skupine__izid'
              + (koncana ? (stran.zmagal ? ' kola-skupine__izid--zmaga' : ' kola-skupine__izid--poraz') : '')
              + (vIgri ? ' kola-skupine__izid--v-igri' : '')
              + (!koncana && !vIgri ? ' kola-skupine__izid--ni' : '')
            }
          >
            {stran.izid}
          </span>
        </span>
      ))}
    </div>
  )
}
