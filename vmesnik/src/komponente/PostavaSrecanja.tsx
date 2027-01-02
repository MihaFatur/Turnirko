/* Postava srečanja, ki jo vpiše organizator: posamični igralci po mestih in posebej oba
   igralca za dvojice. Shranjena postava sestavi tekme. */
import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'

import type { SrecanjePodrobnoDto } from '../api/tipi'
import { srecanjaApi } from '../api/zahteve'
import { napakaPostave, veljavniPar, vnosPostave, zapisanaPostava, type IzbiraPostave } from '../pomozno/postava'
import { Namig } from '../pomoc/Namig'
import { SporociloNapake } from './SporociloNapake'

export function PostavaSrecanja({ podrobno }: { podrobno: SrecanjePodrobnoDto }) {
  const odjemalec = useQueryClient()
  const s = podrobno.srecanje
  const [domaci, nastaviDomaci] = useState(() => zapisanaPostava(podrobno, 'DOMACI'))
  const [gost, nastaviGost] = useState(() => zapisanaPostava(podrobno, 'GOST'))
  const shrani = useMutation({
    mutationFn: () => srecanjaApi.nastaviPostavo(s.id, vnosPostave(podrobno, domaci, gost)),
    onSuccess: () => odjemalec.invalidateQueries({ queryKey: ['srecanje', s.id] }),
  })

  const napake = [napakaPostave(podrobno, 'DOMACI', domaci), napakaPostave(podrobno, 'GOST', gost)]
  /* Shranjena postava tekme sestavi znova, zato vpisane menjave odpadejo. */
  const imaMenjave = podrobno.tekme.some((t) => t.menjavaDomaci || t.menjavaGost)

  return (
    <div>
      <div className="naslovna-vrstica">
        <h2>
          Postava
          <Namig clanek="zapisnik-srecanja" razdelek="postava" />
        </h2>
        <span className="sekcija__meta">Določi jo pred prvim rezultatom</span>
      </div>
      <div className="postava">
        <StranPostava naslov={s.domaci} pozicije={podrobno.pozicijeDomaci} kader={podrobno.kaderDomaci}
          izbira={domaci} par={podrobno.stVDvojici > 0 ? veljavniPar(podrobno, 'DOMACI', domaci) : null}
          naSpremembo={nastaviDomaci} />
        <StranPostava naslov={s.gost} pozicije={podrobno.pozicijeGost} kader={podrobno.kaderGost}
          izbira={gost} par={podrobno.stVDvojici > 0 ? veljavniPar(podrobno, 'GOST', gost) : null}
          naSpremembo={nastaviGost} />
      </div>
      {podrobno.stVDvojici > 0 && (
        <p className="namig">Dvojice lahko igrata tudi igralca, ki nista v posamičnih tekmah.</p>
      )}
      {imaMenjave && (
        <p className="namig">
          Ponovna shranitev postave tekme sestavi znova, zato vpisane menjave odpadejo.
        </p>
      )}
      {napake.includes('par') && <div className="napaka">Par sestavljata dva različna igralca.</div>}
      <SporociloNapake napaka={shrani.error} />
      <div className="obrazec__gumbi">
        <button type="button" className="gumb gumb--glavni" disabled={napake.some((n) => n !== null) || shrani.isPending}
          onClick={() => shrani.mutate()}>
          Shrani postavo in generiraj tekme
        </button>
      </div>
    </div>
  )
}

interface Clan { idIgralec: number; polnoIme: string }

function StranPostava({ naslov, pozicije, kader, izbira, par, naSpremembo }: {
  naslov: string
  pozicije: string[]
  kader: Clan[]
  izbira: IzbiraPostave
  par: [string, string] | null
  naSpremembo: (i: IzbiraPostave) => void
}) {
  return (
    <div className="postava__stran">
      <h3>{naslov}</h3>
      {pozicije.map((poz) => (
        <Mesto key={poz} oznaka={poz} ime={`${naslov}, igralec ${poz}`} kader={kader} vrednost={izbira.mesta[poz] ?? ''}
          naSpremembo={(id) => naSpremembo({ ...izbira, mesta: { ...izbira.mesta, [poz]: id } })} />
      ))}
      {par && (
        <div className="postava__par">
          <h4>Dvojice</h4>
          <Mesto oznaka="1" ime={`${naslov}, dvojice, 1. igralec`} kader={kader} vrednost={par[0]}
            naSpremembo={(id) => naSpremembo({ ...izbira, par: [id, par[1]] })} />
          <Mesto oznaka="2" ime={`${naslov}, dvojice, 2. igralec`} kader={kader} vrednost={par[1]}
            naSpremembo={(id) => naSpremembo({ ...izbira, par: [par[0], id] })} />
        </div>
      )}
      {kader.length === 0 && <p className="namig">Kader je prazen. Dodaj igralce v ekipo.</p>}
    </div>
  )
}

function Mesto({ oznaka, ime, kader, vrednost, naSpremembo }: {
  oznaka: string
  ime: string
  kader: Clan[]
  vrednost: string
  naSpremembo: (id: string) => void
}) {
  return (
    <div className="postava__mesto">
      <span className="postava__oznaka">{oznaka}</span>
      <select aria-label={ime} value={vrednost} onChange={(d) => naSpremembo(d.target.value)}>
        <option value="">— igralec —</option>
        {kader.map((k) => <option key={k.idIgralec} value={k.idIgralec}>{k.polnoIme}</option>)}
      </select>
    </div>
  )
}
