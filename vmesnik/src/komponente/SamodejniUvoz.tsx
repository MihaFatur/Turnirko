/* Samodejni uvoz iz Stupe na strani /uvoz (samo administrator): kdaj teče, ročni zagon
   in poročilo zadnjega zagona.

   Uvoz teče na strežniku v ozadju (nekaj sekund do nekaj minut), zato se stanje med tekom
   osvežuje; po koncu se osveži vse, ker so se spremenila tekmovanja in rating. Kar čaka
   na odločitev, je vedno odprto - to je edini del poročila, ki zahteva admina. */
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { uvozApi } from '../api/zahteve'
import type { PorociloSamodejnegaUvoza } from '../api/tipi'
import { vrsticePorocila, type SklopPorocila } from '../pomozno/samodejniUvoz'
import { oblikujDatum } from '../pomozno/oblikovanje'
import { NapakaPoizvedbe } from './NapakaPoizvedbe'
import { SporociloNapake } from './SporociloNapake'

/* "2026-12-28T00:00:00" -> "28. 12. 2026 · 00.00" */
function oblikujCas(iso: string): string {
  const [datum, cas] = iso.split('T')
  return `${oblikujDatum(datum)}${cas ? ` · ${cas.slice(0, 5).replace(':', '.')}` : ''}`
}

export function SamodejniUvoz() {
  const odjemalec = useQueryClient()
  const stanje = useQuery({
    queryKey: ['uvoz-samodejno'],
    queryFn: uvozApi.samodejno,
    refetchInterval: (p) => (p.state.data?.tece ? 3000 : false),
  })
  const zagon = useMutation({
    mutationFn: uvozApi.zazeniSamodejnega,
    onSuccess: (s) => odjemalec.setQueryData(['uvoz-samodejno'], s),
  })

  const tece = stanje.data?.tece ?? false
  const jeTekel = useRef(false)
  useEffect(() => {
    if (jeTekel.current && !tece) odjemalec.invalidateQueries()
    jeTekel.current = tece
  }, [tece, odjemalec])

  const s = stanje.data
  return (
    <div className="uvoz__samodejni">
      <div className="naslovna-vrstica">
        <h2>Samodejni uvoz</h2>
        <div className="naslovna-vrstica__desno">
          {s && (
            <span className={'znacka' + (s.vklopljen ? ' znacka--uspeh' : '')}>
              {tece ? 'teče' : s.vklopljen ? 'vklopljen' : 'izklopljen'}
            </span>
          )}
          <button
            type="button"
            className="gumb gumb--majhen"
            disabled={!s || tece || zagon.isPending}
            onClick={() => zagon.mutate(true)}
          >
            Poskusni zagon
          </button>
          <button
            type="button"
            className="gumb gumb--majhen gumb--glavni"
            disabled={!s || tece || zagon.isPending}
            onClick={() => zagon.mutate(false)}
          >
            Zaženi zdaj
          </button>
        </div>
      </div>
      <NapakaPoizvedbe poizvedba={stanje} kaj="stanja samodejnega uvoza" />
      <SporociloNapake napaka={zagon.error} />
      {s && (
        <p className="namig">
          Izide lig SNTL in končane turnirje zveze prenese sam.{' '}
          {s.naslednji
            ? `Naslednji zagon: ${oblikujCas(s.naslednji)}; poročilo pride po e-pošti.`
            : 'Urnik je tu izklopljen, ročni zagon dela.'}{' '}
          Poskusni zagon vse preveri in ne zapiše ničesar.
        </p>
      )}
      {tece && <p className="obvestilo">Uvoz teče. S preračunom ratinga lahko traja nekaj minut; stran lahko zapreš.</p>}
      {!tece && s?.zadnji && <Porocilo porocilo={s.zadnji} />}
    </div>
  )
}

function Porocilo({ porocilo }: { porocilo: PorociloSamodejnegaUvoza }) {
  const { povzetek, dobro, sklopi } = vrsticePorocila(porocilo)
  return (
    <>
      <div className={'uvoz__stanje' + (dobro ? ' uvoz__stanje--ok' : ' uvoz__stanje--ne')}>
        <strong>{povzetek}</strong>
        <span className="uvoz__pod">
          {porocilo.poskus ? 'Poskusni zagon' : 'Zadnji zagon'} {oblikujCas(porocilo.zacetek)}
          {porocilo.izvedel === 'samodejno' ? ' · po urniku' : porocilo.izvedel ? ` · ${porocilo.izvedel}` : ''}
          {porocilo.napaka && ` · ${porocilo.napaka}`}
        </span>
      </div>
      {sklopi.map((sklop) => (
        <Sklop key={sklop.naslov} sklop={sklop} />
      ))}
    </>
  )
}

function Sklop({ sklop }: { sklop: SklopPorocila }) {
  const [odprto, nastaviOdprto] = useState(sklop.odprt)
  return (
    <div className="uvoz__sklop">
      <button
        type="button"
        className="zlozljiva__glava uvoz__zlozljiva"
        aria-expanded={odprto}
        onClick={() => nastaviOdprto(!odprto)}
      >
        <span className={'zlozljiva__naslov' + (sklop.odprt ? ' uvoz__naslov-napak' : '')}>{sklop.naslov}</span>
        <span className="zlozljiva__meta">
          {sklop.vrstice.length}
          <span className="zlozljiva__znak" aria-hidden="true">{odprto ? '▴' : '▾'}</span>
        </span>
      </button>
      {odprto && (
        <ul className="uvoz__ugotovitve">
          {sklop.vrstice.map((v, i) => (
            <li key={i}>
              <span className="uvoz__ugotovitev">{v.pot ? <Link to={v.pot}>{v.kaj}</Link> : v.kaj}</span>
              {v.pripis && <span className="uvoz__pod">{v.pripis}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
