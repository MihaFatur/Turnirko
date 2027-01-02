/* Ligaški večer (V91): organizator razporedi srečanja ene ali več lig na pare miz, poveže
   tablice in spremlja potek. Ekipe vpisujejo na tablicah same (docs/NACRT-LIGA-TABLICE.md,
   predlog »Urnik«); organizator ukrepa, ko ga pokličejo. */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import type { SrecanjeVeceraDto, VecerDto } from '../api/tipi'
import { veceriApi } from '../api/zahteve'
import { GlavaDejanja, useNazaj } from '../komponente/GlavaTelefona'
import { MeniDejanj } from '../komponente/MeniDejanj'
import { OknoNaprav } from '../komponente/MizeNaprave'
import { ModalnoOkno } from '../komponente/ModalnoOkno'
import { NapakaPoizvedbe } from '../komponente/NapakaPoizvedbe'
import { PotrditvenoOkno } from '../komponente/PotrditvenoOkno'
import { SporociloNapake } from '../komponente/SporociloNapake'
import { StevilskoPolje } from '../komponente/StevilskoPolje'
import { DodajSrecanjaOkno } from '../komponente/VecerOkna'
import { OSVEZITEV_VECERA_MS, VecerPredal } from '../komponente/VecerPredal'
import { KarticaSrecanja, VecerUrnik } from '../komponente/VecerUrnik'
import { Namig } from '../pomoc/Namig'
import { useNaslovStrani } from '../pomozno/naslovStrani'
import { oblikujDatum } from '../pomozno/oblikovanje'
import { useTelefon } from '../pomozno/telefon'
import { danDolgo } from '../pomozno/terminiKola'
import { besediloKlica, jeZaceto, mizePara, oznakaPara, stevciVecera } from '../pomozno/vecer'
import { useZvokiMiz } from '../pomozno/zvokiMiz'

type Okno = null | 'dodaj' | 'uredi' | 'zakljuci' | 'izbrisi' | 'predlog' | { tablica?: number } | { par: number; vrsta: number }

export function VecerStran() {
  const idVecer = Number(useParams().id)
  const odjemalec = useQueryClient()
  const navigiraj = useNavigate()
  const jeTelefon = useTelefon()
  const [vlecem, nastaviVlecem] = useState<number | null>(null)
  const [odprto, nastaviOdprto] = useState<number | null>(null)
  const [okno, nastaviOkno] = useState<Okno>(null)
  useNaslovStrani('Ligaški večer')

  const kljuc = ['vecer', idVecer]
  const nastaviVecer = (v: VecerDto) => odjemalec.setQueryData(kljuc, v)
  const premakni = useMutation({
    mutationFn: (m: { s: SrecanjeVeceraDto; par: number; vrsta: number }) =>
      veceriApi.premakni(idVecer, m.s.idSrecanja, m.par, m.vrsta, m.s.nacin),
    onSuccess: nastaviVecer,
  })
  const pregled = useQuery({
    queryKey: kljuc,
    queryFn: () => veceriApi.vecer(idVecer),
    /* Med vlečenjem in shranjevanjem premika bi osvežitev zamenjala kartice pod kazalcem. */
    refetchInterval: (q) =>
      vlecem !== null || premakni.isPending || q.state.data?.odprt === false ? false : OSVEZITEV_VECERA_MS,
  })
  const poVeceru = (v: VecerDto) => {
    nastaviVecer(v)
    void odjemalec.invalidateQueries({ queryKey: ['veceri'] })
  }
  const zakljuci = useMutation({ mutationFn: () => veceriApi.zakljuci(idVecer), onSuccess: poVeceru })
  const predlagaj = useMutation({ mutationFn: () => veceriApi.predlagaj(idVecer), onSuccess: poVeceru })
  const izbrisi = useMutation({
    mutationFn: () => veceriApi.izbrisi(idVecer),
    onSuccess: () => {
      void odjemalec.invalidateQueries({ queryKey: ['veceri'] })
      navigiraj(nazaj.pot, { replace: true })
    },
  })

  const v = pregled.data
  const lige = [...new Map((v?.srecanja ?? []).map((s) => [s.idLiga, s.liga])).entries()]
  const nazaj = lige.length === 1 ? { pot: `/lige/${lige[0][0]}`, oznaka: 'Liga' } : { pot: '/lige', oznaka: 'Lige' }
  useNazaj(nazaj.pot, nazaj.oznaka)

  const klici = (v?.srecanja ?? []).filter((s) => s.klic)
  usePiskObKlicu(klici.map((s) => `${s.idSrecanja}:${s.klic!.obMs}`), v !== undefined)

  if (!v) {
    return pregled.isError
      ? <NapakaPoizvedbe poizvedba={pregled} kaj="večera" />
      : <p className="obvestilo nalaganje-strani" role="status">Nalaganje …</p>
  }

  const premakniNa = (id: number, par: number, vrsta: number) => {
    const s = v.srecanja.find((x) => x.idSrecanja === id)
    if (s) premakni.mutate({ s, par, vrsta })
  }
  const brezMiz = v.srecanja.filter((s) => s.par === null)
  const izbrano = v.srecanja.find((s) => s.idSrecanja === odprto)
  const zaceto = v.srecanja.some(jeZaceto)
  const sTablico = v.naprave.some((n) => n.stanje === 'POVEZANA')
  const meni = (
    <MeniDejanj naslov="Dejanja večera">
      {(zapri) => {
        const postavka = (napis: string, kaj: Okno, pojasnilo?: string) => (
          <button type="button" role="menuitem" className="uporabnik-meni__postavka" disabled={pojasnilo !== undefined}
            onClick={() => {
              zapri()
              nastaviOkno(kaj)
            }}>
            {napis}
            {pojasnilo && <span className="uporabnik-meni__pojasnilo">{pojasnilo}</span>}
          </button>
        )
        return (
          <>
            {postavka('Ime in število miz', 'uredi')}
            {postavka('Razporedi samodejno', 'predlog')}
            {postavka('Zaključi večer', 'zakljuci')}
            {postavka('Izbriši večer', 'izbrisi', zaceto ? 'Srečanja so se že začela' : undefined)}
          </>
        )
      }}
    </MeniDejanj>
  )

  return (
    <section className="vecer">
      {jeTelefon && v.odprt && <GlavaDejanja>{meni}</GlavaDejanja>}
      <header className="vecer__glava">
        <div className="vecer__naslov">
          {!jeTelefon && <Link className="vecer__nazaj" to={nazaj.pot}>← {nazaj.oznaka}</Link>}
          <h1>{v.ime ?? 'Ligaški večer'} <Namig clanek="liga-s-tablicami" razdelek="med-vecerom" /></h1>
          <p>{[`${danDolgo(v.datum)}, ${oblikujDatum(v.datum)}`, lige.map(([, ime]) => ime).join(', ')]
            .filter(Boolean).join(' · ')}</p>
        </div>
        <dl className="vecer__stevci">
          {stevciVecera(v).map((x) => (
            <div key={x.oznaka}>
              <dd>{x.stevilo}</dd>
              <dt>{x.oznaka}</dt>
            </div>
          ))}
        </dl>
        {v.odprt && (
          <div className="vecer__gumbi">
            <button type="button" className="gumb" onClick={() => nastaviOkno('dodaj')}>Dodaj srečanje</button>
            <button type="button" className={'gumb' + (sTablico ? '' : ' gumb--glavni')} onClick={() => nastaviOkno({})}>
              {sTablico ? 'Tablice' : 'Poveži tablice'}
            </button>
            {!jeTelefon && meni}
          </div>
        )}
      </header>

      {!v.odprt && <p className="obvestilo">Večer je zaključen. Tablice so odklopljene.</p>}
      <SporociloNapake napaka={premakni.error ?? zakljuci.error ?? izbrisi.error ?? predlagaj.error} />

      {klici.map((s) => (
        <div key={s.idSrecanja} className="vecer__klic" role="alert">
          <span><b>{s.par ? `Mizi ${oznakaPara(s.par)} kličeta.` : 'Kliče ekipa.'}</b> {s.ekipa1} – {s.ekipa2}: {besediloKlica(s)}</span>
          <button type="button" className="gumb gumb--nevaren" onClick={() => nastaviOdprto(s.idSrecanja)}>Odpri</button>
        </div>
      ))}

      {v.srecanja.length === 0 && (
        <p className="obvestilo">Na ta dan ni srečanj tvojih lig. Dodaj jih z gumbom »Dodaj srečanje«.</p>
      )}

      {brezMiz.length > 0 && (
        <section className="vecer__brez-miz">
          <h2>Brez miz: {brezMiz.length}</h2>
          <div>
            {brezMiz.map((s) => (
              <KarticaSrecanja key={s.idSrecanja} s={s} zUro premicna={v.odprt && !jeZaceto(s)} vlecem={vlecem}
                onVleci={nastaviVlecem} onOdpri={nastaviOdprto} />
            ))}
          </div>
        </section>
      )}

      <VecerUrnik v={v} jeTelefon={jeTelefon} vlecem={vlecem} onVleci={nastaviVlecem} onOdpri={nastaviOdprto}
        onPremakni={premakniNa}
        onProsto={(par, vrsta) => nastaviOkno({ par, vrsta })}
        onTablica={(miza) => nastaviOkno({ tablica: miza })} />

      {izbrano && (
        <VecerPredal vecer={v} srecanje={izbrano} onVecer={poVeceru} onZapri={() => nastaviOdprto(null)} />
      )}
      {okno === 'dodaj' && <DodajSrecanjaOkno idVecer={v.id} onVecer={poVeceru} onZapri={() => nastaviOkno(null)} />}
      {okno === 'uredi' && <UrediVecerOkno v={v} onVecer={poVeceru} onZapri={() => nastaviOkno(null)} />}
      {okno === 'predlog' && (
        <PotrditvenoOkno naslov="Razporedi samodejno" besedaPotrditve="Razporedi"
          sporocilo="Srečanja, ki se še niso začela, dobijo nova mesta po uri in ligah. Tvoj razpored se pri njih prepiše."
          onPotrdi={() => predlagaj.mutate()} onZapri={() => nastaviOkno(null)} />
      )}
      {okno === 'zakljuci' && (
        <PotrditvenoOkno naslov="Zaključi večer" besedaPotrditve="Zaključi"
          sporocilo="Tablice se odklopijo. Neodigrana srečanja ostanejo v ligi in jih lahko dodaš v drug večer."
          onPotrdi={() => zakljuci.mutate()} onZapri={() => nastaviOkno(null)} />
      )}
      {okno === 'izbrisi' && (
        <PotrditvenoOkno naslov="Izbriši večer" besedaPotrditve="Izbriši"
          sporocilo="Izbriše se razpored po mizah in tablice se odklopijo. Srečanja ostanejo v ligi."
          onPotrdi={() => izbrisi.mutate()} onZapri={() => nastaviOkno(null)} />
      )}
      {okno !== null && typeof okno === 'object' && 'par' in okno && (
        <IzberiSrecanjeOkno v={v} par={okno.par} onZapri={() => nastaviOkno(null)}
          onIzberi={(id) => {
            premakniNa(id, okno.par, okno.vrsta)
            nastaviOkno(null)
          }} />
      )}
      {okno !== null && typeof okno === 'object' && !('par' in okno) && (
        <OknoNaprav
          naslov="Tablice na mizah"
          mize={mizeZaTablice(v)}
          casStreznika={v.casStreznika}
          zacetnaMiza={okno.tablica}
          novaKoda={(miza) => veceriApi.kodaNaprave(v.id, miza)}
          odklopi={(miza) => veceriApi.odklopiNapravo(v.id, miza)}
          navodila={<NavodilaTablic />}
          onSpremenjeno={() => void odjemalec.invalidateQueries({ queryKey: kljuc })}
          onZapri={() => nastaviOkno(null)}
        />
      )}
    </section>
  )
}

/* Nov klic piskne dvakrat; ob odprtju strani ne (klici so lahko stari). */
function usePiskObKlicu(kljuci: string[], nalozeno: boolean) {
  const { pisk } = useZvokiMiz()
  const znani = useRef<Set<string> | null>(null)
  const podpis = kljuci.join(',')
  useEffect(() => {
    if (!nalozeno) return
    const zdaj = new Set(podpis ? podpis.split(',') : [])
    const prej = znani.current
    znani.current = zdaj
    if (prej && [...zdaj].some((k) => !prej.has(k))) pisk()
  }, [podpis, nalozeno, pisk])
}

/* Par z zapisnikom ima eno tablico (liha miza), par s sodniki po eno na mizi. Povezana
   tablica sode mize ostane na seznamu, tudi ko je par samo za zapisnike. */
function mizeZaTablice(v: VecerDto) {
  return Array.from({ length: v.steviloParov }, (_, i) => i + 1).flatMap((par) => {
    const sodniki = v.srecanja.some((s) => s.par === par && s.nacin === 'SODNIK' && s.stanje !== 'KONCANO')
    return mizePara(par)
      .map((stevilka) => ({ stevilka, naprava: v.naprave.find((n) => n.miza === stevilka) ?? null }))
      .filter((m, i) => sodniki || i === 0 || m.naprava !== null)
      .map((m, _, vse) => (sodniki || vse.length > 1 ? m : { ...m, oznaka: oznakaPara(par) }))
  })
}

function NavodilaTablic() {
  return (
    <section className="mize-naprave__sklop">
      <h3 className="mize-naprave__sklop-naslov">Na večeru</h3>
      <ol className="mize-naprave__koraki">
        <li>Izberi mizi in s kamero tablice poskeniraj kodo.</li>
        <li>Tablico položi med mizi. Sama pokaže srečanje, ki je na vrsti.</li>
        <li>Ekipi vpišeta postavi in rezultate, na koncu zapisnik potrdita.</li>
        <li>Ko je srečanje končano, tablica pokaže naslednje.</li>
      </ol>
    </section>
  )
}

/* Prosto mesto ob dotiku: srečanja, ki se še niso začela, najprej tista brez miz. */
function IzberiSrecanjeOkno({ v, par, onIzberi, onZapri }: {
  v: VecerDto; par: number; onIzberi: (idSrecanja: number) => void; onZapri: () => void
}) {
  const moznosti = v.srecanja.filter((s) => !jeZaceto(s)).sort((a, b) => Number(a.par !== null) - Number(b.par !== null))
  return (
    <ModalnoOkno naslov={`Srečanje na mizi ${oznakaPara(par)}`} srednje onZapri={onZapri}>
      {moznosti.length === 0
        ? <p className="obvestilo">Vsa srečanja so se že začela. Dodaj novo z gumbom »Dodaj srečanje«.</p>
        : (
          <ul className="vecer-okno__seznam vecer-okno__seznam--kandidati">
            {moznosti.map((s) => (
              <li key={s.idSrecanja}>
                <span>
                  <b>{s.ekipa1} – {s.ekipa2}</b>
                  <small>{s.liga} · {s.par === null ? 'brez miz' : `zdaj mizi ${oznakaPara(s.par)}, ${s.vrstniRed}. na vrsti`}</small>
                </span>
                <button type="button" className="gumb gumb--majhen" onClick={() => onIzberi(s.idSrecanja)}>Izberi</button>
              </li>
            ))}
          </ul>
        )}
    </ModalnoOkno>
  )
}

function UrediVecerOkno({ v, onVecer, onZapri }: { v: VecerDto; onVecer: (v: VecerDto) => void; onZapri: () => void }) {
  const [ime, nastaviIme] = useState(v.ime ?? '')
  const [parov, nastaviParov] = useState(String(v.steviloParov))
  const shrani = useMutation({
    mutationFn: () => veceriApi.uredi(v.id, ime.trim() || null, Number(parov)),
    onSuccess: (novo) => {
      onVecer(novo)
      onZapri()
    },
  })
  function oddaj(d: FormEvent) {
    d.preventDefault()
    shrani.mutate()
  }
  return (
    <ModalnoOkno naslov="Ime in število miz" onZapri={onZapri}>
      <form className="obrazec" onSubmit={oddaj}>
        <label>
          Ime večera
          <input value={ime} maxLength={120} placeholder="Ligaški večer" onChange={(d) => nastaviIme(d.target.value)} />
        </label>
        <label>
          Parov miz (srečanje igra na dveh mizah)
          <StevilskoPolje vrednost={parov} naSpremembo={nastaviParov} najvec={20} />
        </label>
        <SporociloNapake napaka={shrani.error} />
        <div className="obrazec__gumbi">
          <button type="button" className="gumb" onClick={onZapri}>Prekliči</button>
          <button type="submit" className="gumb gumb--glavni" disabled={shrani.isPending || Number(parov) < 1}>Shrani</button>
        </div>
      </form>
    </ModalnoOkno>
  )
}
