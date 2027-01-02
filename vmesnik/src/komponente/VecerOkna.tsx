/* Okni ligaškega večera (V91): »Vodenje s tablicami« na strani lige (odpri večer ali
   nadaljuj odprtega) in dodajanje srečanj v večer. */
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import type { LigaDto, NacinTablic, VecerDto } from '../api/tipi'
import { ligeApi, veceriApi } from '../api/zahteve'
import { danesIso, oblikujDatum, oblikujTermin } from '../pomozno/oblikovanje'
import { srecanjTekst } from '../pomozno/terminiKola'
import { useZakasnjeno } from '../pomozno/useZakasnjeno'
import { Namig } from '../pomoc/Namig'
import { ModalnoOkno } from './ModalnoOkno'
import { SporociloNapake } from './SporociloNapake'
import { StevilskoPolje } from './StevilskoPolje'

const NAJVEC_PAROV = 20

export function VodenjeSTablicamiOkno({ liga, onZapri }: { liga: LigaDto; onZapri: () => void }) {
  const navigiraj = useNavigate()
  const odjemalec = useQueryClient()
  const danes = danesIso()
  const naslednje = liga.naslednje?.datum?.slice(0, 10) ?? null
  const [datum, nastaviDatum] = useState(naslednje && naslednje >= danes ? naslednje : danes)
  const [parov, nastaviParov] = useState('')
  const veceri = useQuery({ queryKey: ['veceri'], queryFn: veceriApi.seznam })
  const odprti = veceri.data?.filter((v) => v.odprt) ?? []
  const odpri = useMutation({
    mutationFn: () => veceriApi.odpri(datum, liga.id, parov === '' ? null : Number(parov)),
    onSuccess: (v: VecerDto) => {
      odjemalec.setQueryData(['vecer', v.id], v)
      void odjemalec.invalidateQueries({ queryKey: ['veceri'] })
      navigiraj(`/veceri/${v.id}`)
    },
  })
  const nacin = useMutation({
    mutationFn: (n: NacinTablic) => ligeApi.nacinTablic(liga.id, n),
    onSuccess: (l) => odjemalec.setQueryData(['liga', liga.id], l),
  })

  function oddaj(d: FormEvent) {
    d.preventDefault()
    odpri.mutate()
  }

  return (
    <ModalnoOkno naslov="Vodenje s tablicami" nadnaslov={liga.ime} onZapri={onZapri}>
      {odprti.length > 0 && (
        <section className="vecer-okno__sklop">
          <h3 className="vecer-okno__naslov">Odprti večeri</h3>
          <ul className="vecer-okno__seznam">
            {odprti.map((v) => (
              <li key={v.id}>
                <Link to={`/veceri/${v.id}`}>{v.ime ?? 'Ligaški večer'} · {oblikujDatum(v.datum)}</Link>
                <span>{v.koncanih} / {v.srecanj} končanih</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form className="obrazec vecer-okno__sklop" onSubmit={oddaj}>
        <h3 className="vecer-okno__naslov">Nov večer <Namig clanek="liga-s-tablicami" /></h3>
        <p className="vecer-okno__opis">
          Večer pobere srečanja vseh tvojih lig s tem datumom in jih razdeli na pare miz. Razpored lahko popraviš.
        </p>
        <div className="vecer-okno__polji">
          <label>
            Datum
            <input type="date" required value={datum} onChange={(d) => nastaviDatum(d.target.value)} />
          </label>
          <label>
            Parov miz
            <StevilskoPolje vrednost={parov} naSpremembo={nastaviParov} najvec={NAJVEC_PAROV}
              placeholder="samodejno" />
          </label>
        </div>
        <SporociloNapake napaka={odpri.error ?? veceri.error} />
        <div className="obrazec__gumbi">
          <button type="submit" className="gumb gumb--glavni" disabled={odpri.isPending || parov === '0'}>
            Odpri večer
          </button>
        </div>
      </form>

      <section className="vecer-okno__sklop">
        <h3 className="vecer-okno__naslov">
          Kdo vpisuje v tej ligi <Namig clanek="liga-s-tablicami" razdelek="nacina" />
        </h3>
        <div className="izbirnik vecer-predal__izbirnik">
          {([['ZAPISNIK', 'Ekipi v zapisnik'], ['SODNIK', 'Sodnik na vsaki mizi']] as const).map(([n, napis]) => (
            <button key={n} type="button" aria-pressed={liga.nacinTablic === n} disabled={nacin.isPending}
              className={'izbirnik__gumb' + (liga.nacinTablic === n ? ' izbirnik__gumb--aktiven' : '')}
              onClick={() => nacin.mutate(n)}>
              {napis}
            </button>
          ))}
        </div>
        <p className="vecer-okno__opis">
          {liga.nacinTablic === 'ZAPISNIK'
            ? 'Ena tablica med mizama. Ekipi vpišeta postavi in nize, na koncu zapisnik obe potrdita.'
            : 'Na vsaki mizi sodnik s svojo tablico, kot na turnirju. Postavo vpišeš ti.'}
          {' '}Pri posameznem srečanju lahko izbereš drugače.
        </p>
        <SporociloNapake napaka={nacin.error} />
      </section>
    </ModalnoOkno>
  )
}

export function DodajSrecanjaOkno({ idVecer, onVecer, onZapri }: {
  idVecer: number
  onVecer: (v: VecerDto) => void
  onZapri: () => void
}) {
  const [iskano, nastaviIskano] = useState('')
  const q = useZakasnjeno(iskano.trim(), 250)
  const kandidati = useQuery({
    queryKey: ['vecer', idVecer, 'kandidati', q],
    queryFn: () => veceriApi.kandidati(idVecer, q),
  })
  const dodaj = useMutation({
    mutationFn: (id: number) => veceriApi.dodaj(idVecer, [id]),
    onSuccess: (v) => {
      onVecer(v)
      void kandidati.refetch()
    },
  })
  return (
    <ModalnoOkno naslov="Dodaj srečanje" srednje onZapri={onZapri}>
      <label className="vecer-okno__iskanje">
        Poišči ekipo ali ligo
        <input type="search" value={iskano} onChange={(d) => nastaviIskano(d.target.value)} autoComplete="off" />
      </label>
      <SporociloNapake napaka={dodaj.error ?? kandidati.error} />
      {kandidati.data?.length === 0 && (
        <p className="obvestilo">{q ? 'Ni takega srečanja.' : 'Vsa neodigrana srečanja so že v večeru.'}</p>
      )}
      <ul className="vecer-okno__seznam vecer-okno__seznam--kandidati">
        {kandidati.data?.map((k) => (
          <li key={k.idSrecanja}>
            <span>
              <b>{k.ekipa1} – {k.ekipa2}</b>
              <small>
                {k.liga} · {k.kolo}. kolo · {k.cakaNaTermin || !k.zacetek ? 'brez termina' : oblikujTermin(k.zacetek)}
              </small>
            </span>
            <button type="button" className="gumb gumb--majhen" disabled={dodaj.isPending}
              onClick={() => dodaj.mutate(k.idSrecanja)}>
              Dodaj
            </button>
          </li>
        ))}
      </ul>
      {kandidati.data && kandidati.data.length >= 30 && (
        <p className="vecer-okno__opis">Prikazanih je prvih 30 srečanj ({srecanjTekst(30)}). Poišči ekipo za ostala.</p>
      )}
    </ModalnoOkno>
  )
}
