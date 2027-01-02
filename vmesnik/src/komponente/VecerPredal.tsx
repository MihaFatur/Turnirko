/* Predal srečanja ligaškega večera (V91): klic ekipe, vpisane tekme, potrditev namesto ekip,
   način, premik na druge mize in dejanja, ki jih sme samo organizator. Nepovratna dejanja
   vprašajo na mestu (drugo okno čez predal bi na telefonu skrilo, o čem se odloča). */
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import type {
  DejanjeVeceraVnos, NacinTablic, SrecanjeVeceraDto, SrecanjeVeceraPodrobnoDto, StranEkipe, TekmaSrecanjaVZivoDto, VecerDto,
} from '../api/tipi'
import { igralciApi, ligeApi, srecanjaApi, veceriApi } from '../api/zahteve'
import { besediloKlica, imeStrani, izidVecera, jeZaceto, naMestu, oznakaPara, vrsteUrnika } from '../pomozno/vecer'
import { IzbirnikIgralca } from './IzbirnikIgralca'
import { ModalnoOkno } from './ModalnoOkno'
import { SporociloNapake } from './SporociloNapake'

const STRANI: StranEkipe[] = ['DOMACI', 'GOST']
export const OSVEZITEV_VECERA_MS = 4000

/* Vprašanje na mestu: dejanje se izvede šele ob drugem dotiku. */
interface Vprasanje {
  besedilo: string
  potrdi: string
  izvedi: () => void
}

export function VecerPredal({ vecer, srecanje: s, onVecer, onZapri }: {
  vecer: VecerDto
  srecanje: SrecanjeVeceraDto
  onVecer: (v: VecerDto) => void
  onZapri: () => void
}) {
  const odjemalec = useQueryClient()
  const kljuc = ['vecer', vecer.id, 'srecanje', s.idSrecanja]
  const podrobno = useQuery({
    queryKey: kljuc,
    queryFn: () => veceriApi.srecanje(vecer.id, s.idSrecanja),
    refetchInterval: vecer.odprt ? OSVEZITEV_VECERA_MS : false,
  })
  const [vprasanje, nastaviVprasanje] = useState<Vprasanje | null>(null)
  const [nacinPredaje, nastaviNacinPredaje] = useState(false)

  const osvezi = () => {
    void odjemalec.invalidateQueries({ queryKey: ['vecer', vecer.id] })
    void odjemalec.invalidateQueries({ queryKey: ['srecanje', s.idSrecanja] })
    void odjemalec.invalidateQueries({ queryKey: ['srecanja', s.idLiga] })
    void odjemalec.invalidateQueries({ queryKey: ['lestvica', s.idLiga] })
  }
  const dejanje = useMutation({
    mutationFn: (vnos: DejanjeVeceraVnos) => veceriApi.dejanje(vecer.id, s.idSrecanja, vnos),
    onSuccess: (p: SrecanjeVeceraPodrobnoDto) => {
      odjemalec.setQueryData(kljuc, p)
      osvezi()
    },
  })
  const premakni = useMutation({
    mutationFn: (m: { par: number | null; vrsta: number | null; nacin: NacinTablic }) =>
      veceriApi.premakni(vecer.id, s.idSrecanja, m.par, m.vrsta, m.nacin),
    onSuccess: onVecer,
  })
  const odstrani = useMutation({
    mutationFn: () => veceriApi.odstrani(vecer.id, s.idSrecanja),
    onSuccess: (v) => {
      onVecer(v)
      onZapri()
    },
  })
  const brezBoja = useMutation({
    mutationFn: (zmagovalec: StranEkipe) => srecanjaApi.brezBoja(s.idSrecanja, zmagovalec),
    onSuccess: osvezi,
  })

  const tece = dejanje.isPending || premakni.isPending || odstrani.isPending || brezBoja.isPending
  const zaceto = jeZaceto(s)
  const teceNaTablici = s.nacin === 'ZAPISNIK' && (s.stanje === 'IGRA' || s.stanje === 'POTRDITEV')
  const tekme = podrobno.data?.tekme ?? []
  const vprasaj = (v: Vprasanje) => nastaviVprasanje({
    ...v,
    izvedi: () => {
      nastaviVprasanje(null)
      v.izvedi()
    },
  })

  return (
    <ModalnoOkno
      naslov={`${s.ekipa1} ${izidVecera(s)} ${s.ekipa2}`}
      nadnaslov={`${s.liga} · ${s.koncnica ? 'končnica' : `${s.kolo}. kolo`}${s.par ? ` · mizi ${oznakaPara(s.par)}` : ''}`}
      predal
      spodaj
      razred="modal--vecer"
      onZapri={onZapri}
    >
      <SporociloNapake napaka={dejanje.error ?? premakni.error ?? odstrani.error ?? brezBoja.error ?? podrobno.error} />

      {s.klic && vecer.odprt && (
        <Klic s={s} tece={tece} onOpravljeno={() => dejanje.mutate({ vrsta: 'KLIC_OPRAVLJEN' })} onDodan={osvezi}
          onPredaja={teceNaTablici ? () => nastaviNacinPredaje(true) : undefined} />
      )}

      {s.stanje === 'POTRDITEV' && vecer.odprt && (
        <div className="vecer-predal__sklop vecer-predal__sklop--potrditev">
          <p>
            {s.potrditev1 || s.potrditev2
              ? <><b>Potrjeno: {s.potrditev1 ? s.ekipa1 : s.ekipa2}.</b> Čaka še {s.potrditev1 ? s.ekipa2 : s.ekipa1}.</>
              : <><b>Vse tekme so vpisane.</b> Zapisnik čaka na potrditev obeh ekip.</>}
          </p>
          <button type="button" className="gumb" disabled={tece} onClick={() => dejanje.mutate({ vrsta: 'POTRDI' })}>
            Potrdi namesto ekip
          </button>
        </div>
      )}

      {tekme.length > 0 && (
        <Tekme tekme={tekme} s={s} predaja={nacinPredaje} tece={tece}
          onPreklici={(idTekme) => dejanje.mutate({ vrsta: 'PREKLIC', idTekme })}
          onOdloci={(vnos) => {
            dejanje.mutate(vnos)
            nastaviNacinPredaje(false)
          }} />
      )}

      {vecer.odprt && !zaceto && (
        <Mesto vecer={vecer} s={s} tece={tece}
          onPremakni={(par, vrsta, nacin) => premakni.mutate({ par, vrsta, nacin })} />
      )}

      {vprasanje ? (
        <div className="vecer-predal__sklop vecer-predal__sklop--vprasanje" role="alert">
          <p>{vprasanje.besedilo}</p>
          <span className="vecer-predal__gumbi">
            <button type="button" className="gumb gumb--nevaren" disabled={tece} onClick={vprasanje.izvedi}>
              {vprasanje.potrdi}
            </button>
            <button type="button" className="gumb" onClick={() => nastaviVprasanje(null)}>Prekliči</button>
          </span>
        </div>
      ) : (
        <div className="vecer-predal__dejanja">
          <Link className="gumb" to={`/srecanja/${s.idSrecanja}`}>Odpri zapisnik</Link>
          {teceNaTablici && vecer.odprt && (
            <>
              <button type="button" className="gumb" aria-pressed={nacinPredaje}
                onClick={() => nastaviNacinPredaje(!nacinPredaje)}>
                Predaja v tekmi
              </button>
              <button type="button" className="gumb gumb--nevaren" onClick={() => vprasaj({
                besedilo: 'Končane tekme s tablice postanejo uradne, ostalo vpišeš na strani srečanja. '
                  + 'Tablica gre na naslednje srečanje.',
                potrdi: 'Prevzemi zapisnik',
                izvedi: () => dejanje.mutate({ vrsta: 'PREVZEMI' }),
              })}>
                Prevzemi zapisnik
              </button>
            </>
          )}
          {!zaceto && STRANI.map((stran) => (
            <button key={stran} type="button" className="gumb gumb--nevaren" onClick={() => vprasaj({
              besedilo: `${imeStrani(s, stran)} ni na tekmi? Srečanje dobi ${imeStrani(s, stran === 'DOMACI' ? 'GOST' : 'DOMACI')} brez boja. Izid velja takoj.`,
              potrdi: 'Vpiši brez boja',
              izvedi: () => brezBoja.mutate(stran === 'DOMACI' ? 'GOST' : 'DOMACI'),
            })}>
              Ni ekipe {imeStrani(s, stran)}
            </button>
          ))}
          {!zaceto && vecer.odprt && (
            <button type="button" className="gumb" disabled={tece} onClick={() => odstrani.mutate()}>
              Odstrani iz večera
            </button>
          )}
        </div>
      )}
    </ModalnoOkno>
  )
}

/* Ekipa kliče. Novega igralca organizator doda v kader tu, tablica ga pokaže sama. */
function Klic({ s, tece, onOpravljeno, onDodan, onPredaja }: {
  s: SrecanjeVeceraDto
  tece: boolean
  onOpravljeno: () => void
  onDodan: () => void
  onPredaja?: () => void
}) {
  const [stran, nastaviStran] = useState<StranEkipe>(s.klic?.stran ?? 'DOMACI')
  const odjemalec = useQueryClient()
  const novIgralec = s.klic?.vrsta === 'IGRALEC'
  const igralci = useQuery({ queryKey: ['igralci'], queryFn: igralciApi.seznam, enabled: novIgralec })
  const dodaj = useMutation({
    mutationFn: (idIgralec: number) =>
      ligeApi.dodajVKader(stran === 'DOMACI' ? s.idEkipa1 : s.idEkipa2, { idIgralec, vrstniRed: null }),
    onSuccess: () => {
      void odjemalec.invalidateQueries({ queryKey: ['kader'] })
      onDodan()
      onOpravljeno()
    },
  })
  return (
    <div className="vecer-predal__sklop vecer-predal__sklop--klic" role="alert">
      <p><b>Ekipa te kliče.</b> {besediloKlica(s)}</p>
      {novIgralec && (
        <>
          {s.klic?.stran === null && <IzbiraStrani s={s} stran={stran} onIzberi={nastaviStran} />}
          <IzbirnikIgralca oznaka={`Dodaj v kader: ${imeStrani(s, stran)}`} vidnaOznaka namig="Vpiši ime igralca"
            igralci={igralci.data ?? []} izkljuci="" naSpremembo={(id) => dodaj.mutate(id)} />
          <p className="vecer-predal__drobno">
            Igralca ni v Turnirku? <Link to="/igralci">Dodaj ga na strani Igralci</Link> in ga nato izberi tu.
          </p>
          <SporociloNapake napaka={dodaj.error} />
        </>
      )}
      <span className="vecer-predal__gumbi">
        {s.klic?.vrsta === 'PREDAJA' && onPredaja && (
          <button type="button" className="gumb" onClick={onPredaja}>Vpiši predajo</button>
        )}
        <button type="button" className="gumb" disabled={tece || dodaj.isPending} onClick={onOpravljeno}>
          Opravljeno
        </button>
      </span>
    </div>
  )
}

function IzbiraStrani({ s, stran, onIzberi }: {
  s: { ekipa1: string; ekipa2: string }; stran: StranEkipe | null; onIzberi: (s: StranEkipe) => void
}) {
  return (
    <div className="izbirnik vecer-predal__izbirnik">
      {STRANI.map((x) => (
        <button key={x} type="button" aria-pressed={stran === x}
          className={'izbirnik__gumb' + (stran === x ? ' izbirnik__gumb--aktiven' : '')} onClick={() => onIzberi(x)}>
          {imeStrani(s, x)}
        </button>
      ))}
    </div>
  )
}

/* Tekme srečanja; v načinu predaje organizator izbere tekmo, vrsto in zmagovalca. */
function Tekme({ tekme, s, predaja, tece, onPreklici, onOdloci }: {
  tekme: TekmaSrecanjaVZivoDto[]
  s: SrecanjeVeceraDto
  predaja: boolean
  tece: boolean
  onPreklici: (idTekme: number) => void
  onOdloci: (vnos: DejanjeVeceraVnos) => void
}) {
  const [izbrana, nastaviIzbrano] = useState<number | null>(null)
  const [vrsta, nastaviVrsto] = useState<'PREDAJA' | 'BREZ_BOJA'>('PREDAJA')
  const [zmaga, nastaviZmago] = useState<StranEkipe | null>(null)
  const t = predaja ? tekme.find((x) => x.id === izbrana) : undefined
  return (
    <div>
      {predaja && <p className="vecer-predal__navodilo">Katero tekmo igralec predaja?</p>}
      <ul className="vecer-predal__tekme">
        {tekme.map((x) => {
          const koncana = x.stanje === 'KONCANA'
          const odlocitev = !x.uradna && x.izid !== null
          const vsebina = (
            <>
              <span className="vecer-predal__oznaka">{x.dvojice ? 'Par' : x.oznaka}</span>
              <span>{x.ime1} – {x.ime2}</span>
              <b>
                {x.stanje === 'CAKA' || x.stanje === 'NEODIGRANA' ? '' : `${x.nizi1} : ${x.nizi2}`}
                {x.izid === 'PREDAJA' ? ' pr.' : x.izid === 'BREZ_BOJA' ? ' b. b.' : ''}
              </b>
            </>
          )
          return (
            <li key={x.id} className={'vecer-predal__tekma' + (koncana ? ' vecer-predal__tekma--koncana' : '')}>
              {predaja && !x.uradna ? (
                <button type="button" aria-pressed={izbrana === x.id} onClick={() => nastaviIzbrano(x.id)}>{vsebina}</button>
              ) : <div>{vsebina}</div>}
              {odlocitev && (
                <button type="button" className="vecer-predal__preklic" disabled={tece} onClick={() => onPreklici(x.id)}>
                  Prekliči {x.izid === 'PREDAJA' ? 'predajo' : 'brez boja'}
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {t && (
        <div className="vecer-predal__sklop vecer-predal__sklop--klic">
          <div className="izbirnik vecer-predal__izbirnik">
            {([['PREDAJA', 'Predaja'], ['BREZ_BOJA', 'Ni prišel']] as const).map(([v, napis]) => (
              <button key={v} type="button" aria-pressed={vrsta === v} onClick={() => nastaviVrsto(v)}
                className={'izbirnik__gumb' + (vrsta === v ? ' izbirnik__gumb--aktiven' : '')}>{napis}</button>
            ))}
          </div>
          <p>Kdo tekmo <b>dobi</b>?</p>
          <IzbiraStrani s={s} stran={zmaga} onIzberi={nastaviZmago} />
          <button type="button" className="gumb gumb--nevaren" disabled={tece || zmaga === null}
            onClick={() => zmaga && onOdloci({ vrsta, idTekme: t.id, zmagovalec: zmaga })}>
            Vpiši
          </button>
        </div>
      )}
    </div>
  )
}

/* Način in mesto srečanja, ki se še ni začelo. */
function Mesto({ vecer, s, tece, onPremakni }: {
  vecer: VecerDto
  s: SrecanjeVeceraDto
  tece: boolean
  onPremakni: (par: number | null, vrsta: number | null, nacin: NacinTablic) => void
}) {
  const vrste = vrsteUrnika(vecer.srecanja)
  const vse = [...vrste, { vrsta: vrste.length + 1, ura: null, srecanj: 0 }]
  return (
    <>
      <Polje oznaka="Kdo vpisuje">
        <div className="izbirnik vecer-predal__izbirnik">
          {([['ZAPISNIK', 'Ekipi v zapisnik'], ['SODNIK', 'Sodnik na mizi']] as const).map(([n, napis]) => (
            <button key={n} type="button" aria-pressed={s.nacin === n} disabled={tece}
              className={'izbirnik__gumb' + (s.nacin === n ? ' izbirnik__gumb--aktiven' : '')}
              onClick={() => s.nacin !== n && onPremakni(s.par, s.par === null ? null : s.vrstniRed, n)}>
              {napis}
            </button>
          ))}
        </div>
        {s.nacin === 'SODNIK' && !s.postava1 && (
          <p className="vecer-predal__drobno">Postavo vpišeš ti na strani srečanja, preden se igra začne.</p>
        )}
      </Polje>
      <Polje oznaka="Mizi in vrstni red">
        <div className="vecer-predal__mesto">
          <select aria-label="Mizi" value={s.par ?? ''} disabled={tece}
            onChange={(d) => onPremakni(d.target.value === '' ? null : Number(d.target.value), s.vrstniRed, s.nacin)}>
            <option value="">Brez miz</option>
            {Array.from({ length: vecer.steviloParov }, (_, i) => i + 1).map((p) => (
              <option key={p} value={p} disabled={zasedeno(vecer, p, s.vrstniRed)}>Mizi {oznakaPara(p)}</option>
            ))}
          </select>
          {s.par !== null && (
            <select aria-label="Vrstni red" value={s.vrstniRed} disabled={tece}
              onChange={(d) => onPremakni(s.par, Number(d.target.value), s.nacin)}>
              {vse.map((v) => (
                <option key={v.vrsta} value={v.vrsta} disabled={zasedeno(vecer, s.par!, v.vrsta)}>
                  {v.vrsta}. na vrsti{v.ura ? ` · ${v.ura}` : ''}
                </option>
              ))}
            </select>
          )}
        </div>
      </Polje>
    </>
  )
}

/* Začetega srečanja ni mogoče zamenjati. */
function zasedeno(v: VecerDto, par: number, vrsta: number): boolean {
  const x = naMestu(v.srecanja, par, vrsta)
  return x !== null && jeZaceto(x)
}

function Polje({ oznaka, children }: { oznaka: string; children: ReactNode }) {
  return (
    <div className="vecer-predal__polje">
      <span className="vecer-predal__oznaka">{oznaka}</span>
      {children}
    </div>
  )
}
