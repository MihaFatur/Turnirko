/* Eno kolo v oknu »Termini kol«: velika številka, dan in ura, srečanja v njem in
   bleda sled srečanj, ki so ga zapustila.

   Sled (»Ptuj – Velenje → 6. kolo«) je samo v tem oknu: organizator mora videti,
   kam je šlo, česar v kolu ni več. Javni razpored prestavljeno srečanje še naprej
   kaže samo v kolu, v katerem se igra. */
import type { ReactNode } from 'react'

import {
  jePrestavljeno,
  najdiKolo,
  oznakaSrecanja,
  uraSrecanja,
  type StanjeTerminov,
  type UreLige,
  type VnosKola,
  type VnosSrecanja,
} from '../pomozno/srecanjaPoKolih'
import { danDolgo, danKratica, dniTekst, kratkoDatum } from '../pomozno/terminiKola'
import { ureKolaZaIzpis, type Ritem } from '../pomozno/terminiVnos'

/* Kar vrstica srečanja potrebuje od okna; isto za kolo in za čakajoča. */
export interface OknoVrstic {
  stanje: StanjeTerminov
  ure: UreLige
  /* Srečanja s spremembo, ki še ni shranjena. */
  spremenjena: Set<number>
  /* Srečanje z odprtim urejevalnikom in nazadnje prestavljeno oziroma poiskano. */
  urejano: number | null
  zadnje: number | null
  urejevalnik: ReactNode
  naPrestavi: (s: VnosSrecanja) => void
  naPokazi: (s: VnosSrecanja) => void
}

function Znacka({ videz, children }: { videz: 'modra' | 'siva' | 'rjava' | 'obris' | 'novo'; children: ReactNode }) {
  return <span className={`termini__znacka termini__znacka--${videz}`}>{children}</span>
}

function VrsticaSrecanja({ s, okno }: { s: VnosSrecanja; okno: OknoVrstic }) {
  const { stanje, ure } = okno
  const urejano = okno.urejano === s.id
  const spremenjeno = okno.spremenjena.has(s.id)
  const prestavljeno = jePrestavljeno(s)
  const ime = oznakaSrecanja(s)
  const lastniDan = s.kolo !== null && s.datum !== null && s.datum !== najdiKolo(stanje, s.kolo)?.datum
  const pod = [
    lastniDan ? (s.datum ? `Igra se ${danDolgo(s.datum)}, ${kratkoDatum(s.datum)}` : 'Brez datuma') : '',
    prestavljeno ? s.razlog : '',
  ].filter(Boolean).join(' · ')
  const beseda = urejano ? 'Zapri' : prestavljeno ? 'Uredi' : 'Prestavi'
  return (
    <li data-srecanje={s.id}
      className={'termini__srecanje'
        + (s.odigrano ? ' termini__srecanje--odigrano' : '')
        + (spremenjeno ? ' termini__srecanje--spremenjeno' : '')
        + (urejano ? ' termini__srecanje--urejano' : '')
        + (urejano || spremenjeno || okno.zadnje === s.id ? ' termini__srecanje--poudarjeno' : '')}>
      <div className="termini__vrstica">
        <span className="termini__srecanje-ura">{s.kolo === null ? '—' : uraSrecanja(s, stanje, ure)}</span>
        <div className="termini__srecanje-opis">
          <span className="termini__srecanje-prva">
            <span className="termini__srecanje-ime">{ime}</span>
            {s.odigrano && <Znacka videz="siva">odigrano</Znacka>}
            {prestavljeno && s.kolo !== null && <Znacka videz="obris">iz {s.izvirnoKolo}. kola</Znacka>}
            {spremenjeno && <Znacka videz="novo">neshranjeno</Znacka>}
          </span>
          {pod && <span className="termini__srecanje-pod">{pod}</span>}
        </div>
        <button type="button" className="termini__prestavi" data-gumb={`srecanje-${s.id}`}
          aria-expanded={urejano} aria-label={`${beseda} ${ime}`} onClick={() => okno.naPrestavi(s)}>
          {beseda}
        </button>
      </div>
      {urejano && okno.urejevalnik}
    </li>
  )
}

function Sled({ s, naPokazi }: { s: VnosSrecanja; naPokazi: (s: VnosSrecanja) => void }) {
  return (
    <li className="termini__sled termini__vrstica">
      <span className="termini__srecanje-ura" aria-hidden="true">—</span>
      <span>
        {oznakaSrecanja(s)}{' '}
        <span className="termini__sled-kam">→ {s.kolo === null ? 'še brez termina' : `${s.kolo}. kolo`}</span>
      </span>
      <button type="button" className="termini__povezava" aria-label={`Pokaži ${oznakaSrecanja(s)}`}
        onClick={() => naPokazi(s)}>
        Pokaži
      </button>
    </li>
  )
}

/* Po uri; srečanja brez vpisane ure na koncu, ker zanje vrstnega reda ne vemo. */
function poUri(a: VnosSrecanja, b: VnosSrecanja, stanje: StanjeTerminov, ure: UreLige): number {
  const ua = uraSrecanja(a, stanje, ure) || '99'
  const ub = uraSrecanja(b, stanje, ure) || '99'
  return ua.localeCompare(ub) || a.id - b.id
}

interface LastnostiKola {
  kolo: VnosKola
  /* Kolo ob odprtju okna; brez njega je dodano zdaj. */
  prej: VnosKola | undefined
  spremenjeno: boolean
  odigrano: boolean
  naslednje: boolean
  ritem: Ritem
  /* Vidna srečanja kola in tista, ki so ga zapustila (oboje po filtru). */
  srecanja: VnosSrecanja[]
  odsla: VnosSrecanja[]
  praznoBesedilo: string
  urejevalnikKola: ReactNode
  naDatum: () => void
  okno: OknoVrstic
}

export function KoloTerminov({
  kolo: k, prej, spremenjeno, odigrano, naslednje, ritem, srecanja, odsla, praznoBesedilo,
  urejevalnikKola, naDatum, okno,
}: LastnostiKola) {
  const { stanje, ure } = okno
  const odstopaDan = k.datum !== '' && ritem.dan !== null && danKratica(k.datum) !== ritem.dan
  const razmik = ritem.razmikPrej.get(k.kolo)
  const urejano = Boolean(urejevalnikKola)
  return (
    <section className={'termini__odsek' + (odigrano ? ' termini__odsek--odigrano' : '')}
      data-kolo={k.kolo} aria-label={`${k.kolo}. kolo`}>
      <div className="termini__stevilka">
        <strong>{k.kolo}</strong>
        <span>kolo</span>
      </div>
      <div className="termini__odsek-telo">
        <div className="termini__odsek-glava">
          {prej && spremenjeno && prej.datum !== k.datum && (
            <s className="termini__prej">
              {prej.datum ? `${danKratica(prej.datum)} ${kratkoDatum(prej.datum)}` : 'brez datuma'}
            </s>
          )}
          <span className={'termini__datum' + (spremenjeno ? ' termini__datum--spremenjen' : '')}>
            {k.datum ? `${danDolgo(k.datum)}, ${kratkoDatum(k.datum)}` : 'brez datuma'}
          </span>
          {k.datum && <span className="termini__ura">{ureKolaZaIzpis(stanje, k.kolo, ure).join(' · ')}</span>}
          {naslednje && <Znacka videz="modra">naslednje</Znacka>}
          {odigrano && <Znacka videz="siva">odigrano</Znacka>}
          {odstopaDan && <Znacka videz="rjava">{danDolgo(k.datum)}</Znacka>}
          {razmik !== undefined && ritem.razmik !== null && razmik !== ritem.razmik && (
            <Znacka videz="rjava">razmik {razmik < 0 ? '−' : ''}{dniTekst(razmik)}</Znacka>
          )}
          {k.dodano && <Znacka videz="obris">dodano kolo</Znacka>}
          {spremenjeno && <Znacka videz="novo">neshranjeno</Znacka>}
          <button type="button" className="termini__povezava termini__datum-gumb" data-gumb={`kolo-${k.kolo}`}
            aria-expanded={urejano}
            aria-label={urejano ? `Zapri datum ${k.kolo}. kola` : `Datum ${k.kolo}. kola`} onClick={naDatum}>
            {urejano ? 'Zapri' : <>Datum<span className="termini__samo-namizje"> kola</span></>}
          </button>
        </div>
        {urejevalnikKola}
        {srecanja.length + odsla.length > 0 ? (
          <ul className="termini__srecanja">
            {[...srecanja].sort((a, b) => poUri(a, b, stanje, ure))
              .map((s) => <VrsticaSrecanja key={s.id} s={s} okno={okno} />)}
            {odsla.map((s) => <Sled key={s.id} s={s} naPokazi={okno.naPokazi} />)}
          </ul>
        ) : (
          <p className="termini__prazno">{praznoBesedilo}</p>
        )}
      </div>
    </section>
  )
}

/* Srečanja brez termina: v nobenem kolu, zato na koncu seznama pod »?«. */
export function CakajocaSrecanja({ srecanja, okno }: { srecanja: VnosSrecanja[]; okno: OknoVrstic }) {
  return (
    <section className="termini__odsek termini__odsek--caka" aria-label="Termin še ni znan">
      <div className="termini__stevilka" aria-hidden="true">
        <strong>?</strong>
        <span>brez</span>
      </div>
      <div className="termini__odsek-telo">
        <div className="termini__odsek-glava">
          <span className="termini__datum">Termin še ni znan</span>
        </div>
        <ul className="termini__srecanja">
          {srecanja.map((s) => <VrsticaSrecanja key={s.id} s={s} okno={okno} />)}
        </ul>
      </div>
    </section>
  )
}
