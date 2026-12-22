/* Prepis v Stupo (V85): končane tekme turnirja, ki se vodi ob Stupi, za človeka, ki izide
   prepisuje v uradni sistem. Igralca stojita v vrstnem redu Stupe in točke v stolpcih po nizih -
   kot jih vpraša njen obrazec. Kljukica velja za izid: popravljena tekma se sama vrne na seznam. */
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { stupaApi } from '../api/zahteve'
import type { PrepisStupaDto, PreverbaPrepisa, TekmaPrepisa } from '../api/tipi'
import { useNazaj } from '../komponente/GlavaTelefona'
import { NapakaPoizvedbe } from '../komponente/NapakaPoizvedbe'
import { SporociloNapake } from '../komponente/SporociloNapake'
import { Namig } from '../pomoc/Namig'
import { useNaslovStrani } from '../pomozno/naslovStrani'
import { useTelefon } from '../pomozno/telefon'

const OSVEZI_MS = 10_000

export function PrepisStupaStran() {
  const { id } = useParams()
  const idTurnirja = Number(id)
  const jeTelefon = useTelefon()
  const odjemalec = useQueryClient()
  const kljuc = ['prepis-stupa', idTurnirja, 'seznam']
  const [vse, nastaviVse] = useState(false)
  const [idKategorije, nastaviKategorijo] = useState<number | null>(null)
  /* Pravkar odkljukane ostanejo na mestu (posivijo), dokler stran ni osvežena ali filter
     zamenjan: vrstica, ki izgine pod prstom, bi naslednjo podtaknila na njeno mesto. */
  const [pravkar, nastaviPravkar] = useState<number[]>([])
  const [preverba, nastaviPreverbo] = useState<PreverbaPrepisa | null>(null)

  const seznam = useQuery({
    queryKey: kljuc,
    queryFn: () => stupaApi.prepis(idTurnirja),
    refetchInterval: OSVEZI_MS,
  })
  useNaslovStrani(seznam.data ? `Prepis v Stupo · ${seznam.data.imeTurnirja}` : 'Prepis v Stupo')
  useNazaj(`/turnirji/${idTurnirja}`, 'Turnir')

  const oznaci = useMutation({
    mutationFn: (v: { tekma: TekmaPrepisa; vpisano: boolean }) =>
      stupaApi.oznaciVpisano(idTurnirja, v.tekma.id, v.vpisano, v.tekma.odtis),
    onMutate: async (v) => {
      await odjemalec.cancelQueries({ queryKey: kljuc })
      if (v.vpisano) nastaviPravkar((p) => [...p, v.tekma.id])
      odjemalec.setQueryData<PrepisStupaDto>(kljuc, (s) => s && {
        ...s,
        kategorije: s.kategorije.map((k) => ({
          ...k,
          tekme: k.tekme.map((t) =>
            t.id === v.tekma.id ? { ...t, vpisano: v.vpisano, popravljen: false } : t),
        })),
      })
    },
    onSettled: () => odjemalec.invalidateQueries({ queryKey: ['prepis-stupa', idTurnirja] }),
  })
  const preveri = useMutation({
    mutationFn: () => stupaApi.preveriPrepis(idTurnirja),
    onSuccess: (p) => {
      nastaviPreverbo(p)
      nastaviPravkar([])
      odjemalec.setQueryData(kljuc, p.seznam)
    },
  })

  const kategorije = seznam.data?.kategorije ?? []
  const preostalih = (k: { tekme: TekmaPrepisa[] }) => k.tekme.filter((t) => !t.vpisano).length
  const skupaj = kategorije.reduce((v, k) => v + preostalih(k), 0)
  const prikazane = kategorije
    .filter((k) => idKategorije === null || k.idDogodek === idKategorije)
    .map((k) => ({ ...k, tekme: k.tekme.filter((t) => vse || !t.vpisano || pravkar.includes(t.id)) }))
    .filter((k) => k.tekme.length > 0)

  const stolpcev = Math.max(0, ...prikazane.flatMap((k) => k.tekme.map((t) => t.tocke.length)))

  return (
    <section className="prepis">
      {!jeTelefon && (
        <Link to={`/turnirji/${idTurnirja}`} className="povezava-nazaj">← Nazaj na turnir</Link>
      )}
      <div className="stran-glava stran-glava--dejanja">
        <div>
          <h1 className={jeTelefon ? 'naslov-mobi' : 'naslov-strani naslov-strani--podstran'}>
            <span className="naslov-strani__glavni">Prepis v Stupo</span>
          </h1>
          <p className="uvod">{seznam.data?.imeTurnirja}</p>
        </div>
        <div className="naslovna-vrstica__desno">
          <button type="button" className="gumb" disabled={preveri.isPending} onClick={() => preveri.mutate()}>
            {preveri.isPending ? 'Preverjam …' : 'Preveri v Stupi'}
          </button>
          <Namig clanek="prepis-stupa" />
        </div>
      </div>

      <NapakaPoizvedbe poizvedba={seznam} kaj="seznama za prepis" />
      <SporociloNapake napaka={preveri.error ?? oznaci.error} />
      {preverba && <IzidPreverbe preverba={preverba} onZapri={() => nastaviPreverbo(null)} />}

      {seznam.data && (
        <>
          <p className="prepis__stanje" aria-live="polite">
            {skupaj === 0 ? 'Vse končane tekme so vpisane.' : <>Za vpis še <strong>{skupaj}</strong></>}
          </p>
          <div className="prepis__filtri">
            {kategorije.length > 1 && (
              <div className="izbirnik">
                {[{ idDogodek: null, ime: 'Vse kategorije', n: skupaj },
                  ...kategorije.map((k) => ({ idDogodek: k.idDogodek, ime: k.ime, n: preostalih(k) }))].map((k) => (
                  <button
                    key={k.idDogodek ?? 'vse'}
                    type="button"
                    className={'izbirnik__gumb' + (idKategorije === k.idDogodek ? ' izbirnik__gumb--aktiven' : '')}
                    aria-pressed={idKategorije === k.idDogodek}
                    onClick={() => nastaviKategorijo(k.idDogodek)}
                  >
                    {k.ime} ({k.n})
                  </button>
                ))}
              </div>
            )}
            <label className="obrazec__potrditev">
              <input
                type="checkbox"
                checked={vse}
                onChange={(e) => {
                  nastaviVse(e.target.checked)
                  nastaviPravkar([])
                }}
              />
              <span>Pokaži tudi vpisane</span>
            </label>
          </div>

          {skupaj > 0 && prikazane.length === 0 && (
            <p className="obvestilo">V tej kategoriji so vse končane tekme vpisane.</p>
          )}
          {prikazane.map((k) => (
            <div key={k.idDogodek} className="prepis__kategorija">
              <h2 className="sekcija__naslov--manjsi">{k.ime}</h2>
              {[...new Set(k.tekme.map((t) => t.sklop))].map((sklop) => (
                <div key={sklop}>
                  <h3 className="kolo-skupina__naslov">{sklop}</h3>
                  <ul className="prepis__tekme">
                    {k.tekme.filter((t) => t.sklop === sklop).map((t) => (
                      <Tekma key={t.id} tekma={t} stolpcev={stolpcev} onOznaci={(vpisano) => oznaci.mutate({ tekma: t, vpisano })} />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ))}
        </>
      )}
    </section>
  )
}

function Tekma({ tekma: t, stolpcev, onOznaci }: {
  tekma: TekmaPrepisa
  /** Najdaljša tekma na seznamu: krajše dobijo prazne stolpce, da prvi niz povsod stoji na istem mestu. */
  stolpcev: number
  onOznaci: (vpisano: boolean) => void
}) {
  const posebno = t.izidTip === 'BREZ_BOJA' ? 'brez boja' : t.izidTip === 'DISKVALIFIKACIJA' ? 'diskvalifikacija'
    : t.izidTip === 'PREDAJA' ? 'predaja' : null
  return (
    <li className={'prepis__tekma' + (t.vpisano ? ' prepis__tekma--vpisana' : '')}>
      <label className="prepis__kljukica">
        <input
          type="checkbox"
          checked={t.vpisano}
          onChange={(e) => onOznaci(e.target.checked)}
          aria-label={`Vpisano v Stupo: ${t.igralec1} – ${t.igralec2}`}
        />
        <span className="prepis__vsebina">
          {([1, 2] as const).map((stran) => (
            <span key={stran} className={'prepis__igralec' + (t.zmagovalecStran === stran ? ' prepis__igralec--zmaga' : '')}>
              <span className="prepis__ime">{stran === 1 ? t.igralec1 : t.igralec2}</span>
              <span className="prepis__nizi">{stran === 1 ? t.nizi1 : t.nizi2}</span>
              {Array.from({ length: stolpcev }, (_, i) => t.tocke[i]).map((n, i) => (
                <span key={i} className="prepis__tocke">{n && (stran === 1 ? n.tocke1 : n.tocke2)}</span>
              ))}
            </span>
          ))}
          {(posebno || t.popravljen || (t.tocke.length === 0 && !posebno)) && (
            <span className="prepis__opomba">
              {[
                posebno,
                t.popravljen ? 'izid je popravljen, v Stupi je še star' : null,
                t.tocke.length === 0 && !posebno ? 'brez točk po nizih' : null,
              ].filter(Boolean).join(' · ')}
            </span>
          )}
        </span>
      </label>
    </li>
  )
}

function IzidPreverbe({ preverba, onZapri }: { preverba: PreverbaPrepisa; onZapri: () => void }) {
  const ok = preverba.razlike.length === 0
  return (
    <div className={'uvoz__stanje' + (ok ? ' uvoz__stanje--ok' : ' uvoz__stanje--ne')} role="status">
      <strong>
        {ok ? 'Vse, kar je v Stupi, se ujema s Turnirkom.'
          : preverba.razlike.length === 1 ? 'En izid se v Stupi ne ujema:'
            : `Izidov, ki se v Stupi ne ujemajo: ${preverba.razlike.length}`}
      </strong>
      {preverba.razlike.length > 0 && (
        <ul className="prepis__razlike">
          {preverba.razlike.map((r) => (
            <li key={r.idTekma}>
              {r.igralec1} – {r.igralec2}
              <span className="uvoz__pod">{r.kategorija} · {r.sklop}</span>
              <span className="uvoz__mono">Turnirko {r.turnirko}</span>
              <span className="uvoz__mono">Stupa {r.stupa}</span>
            </li>
          ))}
        </ul>
      )}
      {preverba.potrjenih > 0 && <span className="uvoz__pod">Samodejno odkljukanih: {preverba.potrjenih}</span>}
      <button type="button" className="povezava-gumb" onClick={onZapri}>Skrij</button>
    </div>
  )
}
