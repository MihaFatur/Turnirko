/* Okno »Prenesi žreb iz Stupe« (V85, samo admin): uradni žreb zveze v turnir, ki se vodi v
   Turnirku.

   1. DOGODEK - ob prvem prenosu izbere dogodek Stupe (predlagan po imenu in datumu); pozneje
      je povezava stalna in okno začne kar s pregledom.
   2. PREGLED - strežnik naredi posnetek, prenos poskusno zapiše in razveljavi: kaj je novo, kaj
      spremenjeno, koga ne pozna.
   3. PRENOS - nad istim posnetkom. Vsaka kategorija je vse ali nič, zato ena s težavo drugih ne
      ustavi. */
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { stupaApi } from '../api/zahteve'
import type {
  DelZreba,
  KategorijaPrenosa,
  OdlocitevUvoza,
  PrenosZrebaDto,
  StanjeDelaZreba,
  VrstaDelaZreba,
} from '../api/tipi'
import { ModalnoOkno } from './ModalnoOkno'
import { NapakaPoizvedbe } from './NapakaPoizvedbe'
import { OdlocitevOsebe } from './OdlocitevOsebe'
import { SporociloNapake } from './SporociloNapake'
import { Namig } from '../pomoc/Namig'
import { oblikujDatum, oblikujObdobje } from '../pomozno/oblikovanje'
import { odlocitevPopolna } from '../pomozno/odlocitveUvoza'

const IMENA_DELOV: Record<VrstaDelaZreba, string> = {
  SKUPINE: 'Skupine',
  VSAK_Z_VSAKIM: 'Vsak z vsakim',
  MREZA: 'Izločilna mreža',
  FINALNE_SKUPINE: 'Finalne skupine',
  VRSTNI_RED: 'Uradni vrstni red',
}

/* Beseda stanja pred prenosom in po njem; barva je samo dodatek. */
const STANJA: Record<StanjeDelaZreba, { prej: string; potem: string; razred: string }> = {
  NOVO: { prej: 'nov žreb', potem: 'preneseno', razred: 'ok' },
  SPREMENJENO: { prej: 'spremenjen', potem: 'nadomeščeno', razred: 'ok' },
  ENAKO: { prej: 'že preneseno', potem: 'že preneseno', razred: 'razlika' },
  ZAKLENJENO: { prej: 'zaklenjeno', potem: 'zaklenjeno', razred: 'ne' },
  CAKA_IZIDE: { prej: 'čaka na izide', potem: 'čaka na izide', razred: 'ne' },
}

function obsegDela(d: DelZreba): string {
  if (d.vrsta === 'VRSTNI_RED') return 'izenačene razvrsti zveza'
  return [
    `igralcev ${d.igralcev}`,
    d.vrsta !== 'VSAK_Z_VSAKIM' && d.skupin > 0 ? `skupin ${d.skupin}` : null,
    `tekem ${d.tekem}`,
  ].filter(Boolean).join(' · ')
}

function imaNovo(k: KategorijaPrenosa): boolean {
  return k.deli.some((d) => d.stanje === 'NOVO' || d.stanje === 'SPREMENJENO')
}

export function PrenosZrebaOkno({
  idTurnirja,
  ime,
  onZapri,
}: {
  idTurnirja: number
  ime: string
  onZapri: () => void
}) {
  const odjemalec = useQueryClient()
  const povezava = useQuery({
    queryKey: ['prenos-zreba', idTurnirja],
    queryFn: () => stupaApi.povezava(idTurnirja),
    staleTime: 0,
  })
  const [izbran, nastaviIzbran] = useState<number | null>(null)
  const [odlocitve, nastaviOdlocitve] = useState<Record<number, OdlocitevUvoza>>({})
  const [prevzemi, nastaviPrevzemi] = useState<number[]>([])
  const [pregled, nastaviPregled] = useState<PrenosZrebaDto | null>(null)
  const [izid, nastaviIzid] = useState<PrenosZrebaDto | null>(null)

  const povezan = povezava.data?.idDogodkaStupe ?? null
  const kandidati = povezava.data?.kandidati ?? []
  const dogodek = povezan ?? izbran ?? kandidati.find((k) => k.predlagan)?.id ?? null

  const pregledZahteva = useMutation({
    mutationFn: (id: number) =>
      stupaApi.predogledZreba(idTurnirja, {
        idDogodkaStupe: id, posnetek: null, odlocitve: Object.values(odlocitve), kategorije: null, prevzemiIzide: null,
      }),
    onSuccess: (p) => {
      nastaviPregled(p)
      nastaviIzid(null)
      nastaviPrevzemi([])
    },
  })
  const prenos = useMutation({
    mutationFn: (p: PrenosZrebaDto) =>
      stupaApi.prenesiZreb(idTurnirja, {
        idDogodkaStupe: p.idDogodkaStupe,
        posnetek: p.posnetek,
        odlocitve: Object.values(odlocitve),
        kategorije: null,
        prevzemiIzide: prevzemi,
      }),
    onSuccess: (r) => {
      nastaviIzid(r)
      // prenos spremeni kategorije, igralce, mize in lestvice - osveži se vse
      odjemalec.invalidateQueries()
    },
  })

  /* Povezan turnir nima česa izbirati, zato pregled steče sam. Enkrat: vsak je nov posnetek
     pri viru (StrictMode požene učinek dvakrat). */
  const zagnan = useRef(false)
  useEffect(() => {
    // po prvem prenosu povezava šele nastane - pregled je takrat že bil
    if (povezan === null || zagnan.current || pregled !== null) return
    zagnan.current = true
    pregledZahteva.mutate(povezan)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [povezan])

  const prikaz = izid ?? pregled
  const neodlocenih = (prikaz?.odlocitve ?? []).filter((o) => !odlocitevPopolna(o, odlocitve[o.idOsebe])).length
  const cakaOdlocitve = (prikaz?.odlocitve.length ?? 0) > 0
  const jePrenos = pregled !== null && pregled.kategorije.some((k) => k.zadrzek === null && (imaNovo(k) || k.cakaOdlocitev))
  const delno = izid !== null && izid.kategorije.some((k) => k.cakaOdlocitev)

  return (
    <ModalnoOkno siroko naslov="Prenesi žreb iz Stupe" podnaslov={ime} onZapri={onZapri}>
      <div className="modal-pomoc"><Namig clanek="admin-prenos-zreba" /></div>
      <div className="obrazec">
        <NapakaPoizvedbe poizvedba={povezava} kaj="dogodkov Stupe" />
        {povezava.isPending && <p className="obvestilo">Berem dogodke iz Stupe …</p>}

        {povezava.data && povezan === null && prikaz === null && (
          <fieldset className="prenos__dogodki" disabled={pregledZahteva.isPending}>
            <legend className="uvoz__oseba-ime">Kateri dogodek v Stupi je to?</legend>
            {kandidati.length === 0 && (
              <p className="obvestilo">V Stupi okoli datuma tega turnirja ni nobenega dogodka.</p>
            )}
            {kandidati.map((k) => (
              <label key={k.id} className="uvoz__moznost">
                <input
                  type="radio"
                  name="dogodek-stupe"
                  disabled={k.zaseden !== null}
                  checked={dogodek === k.id}
                  onChange={() => nastaviIzbran(k.id)}
                />
                <span>
                  {k.ime}
                  {k.predlagan && <>{' '}<span className="znacka znacka--uspeh">predlog</span></>}
                  <span className="uvoz__pod">
                    {[
                      oblikujObdobje(k.zacetek, k.konec),
                      `Stupa ${k.id}`,
                      k.objavljen ? null : 'ni objavljen',
                      k.zaseden !== null ? 'že v Turnirku' : null,
                    ].filter(Boolean).join(' · ')}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
        )}

        {pregledZahteva.isPending && (
          <p className="obvestilo">Berem žreb iz Stupe in ga primerjam s Turnirkom. Traja nekaj sekund.</p>
        )}
        <SporociloNapake napaka={pregledZahteva.error} />

        {prikaz && !pregledZahteva.isPending && (
          <>
            <p className="prenos__vir">
              {prikaz.imeStupe} <span className="uvoz__mono">Stupa {prikaz.idDogodkaStupe}</span>
            </p>
            {prikaz.kategorije.length === 0 && <p className="obvestilo">Dogodek v Stupi še nima kategorij.</p>}
            <ul className="prenos__kategorije">
              {prikaz.kategorije.map((k) => (
                <Kategorija
                  key={k.idKategorije}
                  kategorija={k}
                  poPrenosu={izid !== null}
                  prevzame={prevzemi.includes(k.idKategorije)}
                  onPrevzem={(da) =>
                    nastaviPrevzemi((p) => (da ? [...p, k.idKategorije] : p.filter((x) => x !== k.idKategorije)))}
                />
              ))}
            </ul>

            {cakaOdlocitve && (
              <div className="uvoz__sklop">
                <div className="naslovna-vrstica naslovna-vrstica--manjsa">
                  <h3>Kdo je to?</h3>
                  <span className="sekcija__meta">
                    {prikaz.odlocitve.length - neodlocenih} od {prikaz.odlocitve.length} odločenih
                  </span>
                </div>
                <p className="namig">
                  Teh igralcev ne znam varno povezati z registrom. Dokler niso določeni, njihova kategorija čaka.
                </p>
                {prikaz.odlocitve.map((o) => (
                  <OdlocitevOsebe
                    key={o.idOsebe}
                    oseba={o}
                    vrednost={odlocitve[o.idOsebe]}
                    onSprememba={(v) =>
                      nastaviOdlocitve((prej) => {
                        const nove = { ...prej }
                        if (v === null) delete nove[o.idOsebe]
                        else nove[o.idOsebe] = v
                        return nove
                      })}
                  />
                ))}
              </div>
            )}

            {prikaz.noviIgralci.length > 0 && (
              <details className="prenos__novi">
                <summary>
                  {izid ? 'Dodani v register' : 'V register bodo dodani'}: {prikaz.noviIgralci.length}
                </summary>
                <ul className="uvoz__novi">
                  {prikaz.noviIgralci.map((n) => (
                    <li key={n.idOsebe} className="prenos__nov">
                      <strong>{n.ime} {n.priimek}</strong>
                      <span className="uvoz__pod">
                        {[
                          n.rojstvo ? `r. ${oblikujDatum(n.rojstvo)}` : null,
                          n.licenca ? `licenca ${n.licenca}` : null,
                          n.klub,
                          n.zanesljivo ? null : 'preveri, kaj je ime in kaj priimek',
                        ].filter(Boolean).join(' · ')}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}

        <SporociloNapake napaka={prenos.error} />
        <div className="uvoz__dejanja">
          {prikaz === null && povezan === null && (
            <button
              type="button"
              className="gumb gumb--glavni"
              disabled={dogodek === null || pregledZahteva.isPending}
              onClick={() => dogodek !== null && pregledZahteva.mutate(dogodek)}
            >
              {pregledZahteva.isPending ? 'Berem …' : 'Preglej žreb'}
            </button>
          )}
          {pregled !== null && (izid === null || delno) && (
            <button
              type="button"
              className="gumb gumb--zreb"
              disabled={!jePrenos || prenos.isPending || pregledZahteva.isPending
                || (delno && neodlocenih > 0)}
              onClick={() => prenos.mutate(pregled)}
            >
              {prenos.isPending ? 'Prenašam …' : 'Prenesi'}
            </button>
          )}
          {(prikaz !== null || pregledZahteva.isError) && dogodek !== null && (
            <button
              type="button"
              className="gumb"
              disabled={prenos.isPending || pregledZahteva.isPending}
              onClick={() => pregledZahteva.mutate(dogodek)}
            >
              Znova preberi Stupo
            </button>
          )}
          {izid !== null && (
            <button type="button" className="gumb" onClick={onZapri}>Zapri</button>
          )}
        </div>
        {pregled !== null && izid === null && !jePrenos && !pregledZahteva.isPending && (
          <p className="namig">Novega žreba v Stupi ni. Ko ga objavijo, ga preberi znova.</p>
        )}
      </div>
    </ModalnoOkno>
  )
}

function Kategorija({
  kategorija: k,
  poPrenosu,
  prevzame,
  onPrevzem,
}: {
  kategorija: KategorijaPrenosa
  poPrenosu: boolean
  prevzame: boolean
  onPrevzem: (da: boolean) => void
}) {
  /* Ob pregledu strežnik prevzem izidov preizkusi: če bi mreža nato nastala, jih Stupa ima vse. */
  const caka = k.deli.some((d) => d.stanje === 'CAKA_IZIDE')
  const zaPrevzem = !poPrenosu && k.manjkajociIzidi.length > 0 && !caka
  const neznani = k.manjkajociIzidi.filter((m) => m.izid === null)
  return (
    <li className="prenos__kategorija">
      <h3 className="prenos__ime">
        {k.idDogodek !== null && poPrenosu ? <Link to={`/dogodki/${k.idDogodek}`}>{k.ime}</Link> : k.ime}
      </h3>
      {k.zadrzek && <p className="prenos__zadrzek">{k.zadrzek}</p>}
      {k.cakaOdlocitev && <p className="prenos__zadrzek">Čaka, da spodaj določiš igralce.</p>}
      {k.zadrzek === null && k.deli.map((d) => {
        // mreža brez potrjenega prevzema izidov še ne bo prenesena
        const stanje = zaPrevzem && !prevzame && (d.vrsta === 'MREZA' || d.vrsta === 'FINALNE_SKUPINE')
          ? 'CAKA_IZIDE' : d.stanje
        return (
          <div key={d.vrsta} className="prenos__del">
            <span className={`uvoz__preverba-stanje uvoz__preverba-stanje--${STANJA[stanje].razred}`}>
              {k.zapisano ? STANJA[stanje].potem : STANJA[stanje].prej}
            </span>
            <span>
              {IMENA_DELOV[d.vrsta]}
              <span className="uvoz__pod">{obsegDela(d)}</span>
              {stanje === 'ZAKLENJENO' && (
                <span className="uvoz__pod">Žreb v Stupi je drugačen, a se je tu že igralo, zato ostane.</span>
              )}
              {!k.zapisano && d.spremembe.length > 0 && (
                <ul className="uvoz__primeri">
                  {d.spremembe.map((s) => <li key={s}>{s}</li>)}
                </ul>
              )}
            </span>
          </div>
        )
      })}
      {k.manjkajociIzidi.length > 0 && (!poPrenosu || caka) && (
        <div className="prenos__manjka">
          <p>
            Manjkajoči izidi skupin v Turnirku: {k.manjkajociIzidi.length}
            {neznani.length > 0 && ` (od tega jih tudi Stupa nima: ${neznani.length})`}.
          </p>
          <ul className="uvoz__primeri">
            {(neznani.length > 0 ? neznani : k.manjkajociIzidi).slice(0, 8).map((m, i) => (
              <li key={i}>
                {m.skupina && `Skupina ${m.skupina}: `}{m.igralec1} – {m.igralec2}{m.izid && ` ${m.izid}`}
              </li>
            ))}
          </ul>
          {zaPrevzem && (
            <label className="obrazec__potrditev">
              <input type="checkbox" checked={prevzame} onChange={(e) => onPrevzem(e.target.checked)} />
              <span>Prevzemi manjkajoče izide iz Stupe in prenesi mrežo</span>
            </label>
          )}
        </div>
      )}
      {k.opozorila.length > 0 && (
        <ul className="prenos__opozorila">
          {k.opozorila.map((o) => <li key={o}>{o}</li>)}
        </ul>
      )}
    </li>
  )
}
