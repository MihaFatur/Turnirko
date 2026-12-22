/* Okence »Prosti za sojenje« nad vrsto »Na vrsti« (lastnik 22. 12. 2026;
   docs/pravila/mize.md): dva igralca, ki imata do svoje naslednje tekme največ časa.
   Organizator enega pokliče, kadar poraženec noče soditi. Klik na ime in nato na mizo
   (ali vlečenje imena na mizo) ga zapiše kot sodnika, × ga za 30 minut preskoči.

   Kdo je prost in koliko časa ima, oceni strežnik (ProstiSodniki). Višina okenca je
   stalna, da se vrsta pod njim ob osvežitvah in med izbiro mize ne premika. */
import type { OsebaMizeDto, ProstSodnikDto } from '../api/tipi'
import type { DejanjaTloris } from './MizeTloris'

export const PROSTIH_V_OKENCU = 2

export function ProstiZaSojenje({
  prosti,
  izbran,
  naIzbiro,
  naPreskok,
  dejanja,
}: {
  /* Brez preskočenih, po vrsti; okence pokaže prva dva. */
  prosti: ProstSodnikDto[]
  /* Igralec, za katerega organizator izbira mizo. */
  izbran: OsebaMizeDto | null
  naIzbiro: (oseba: OsebaMizeDto | null) => void
  naPreskok: (oseba: OsebaMizeDto) => void
  dejanja: DejanjaTloris
}) {
  const vidni = prosti.slice(0, PROSTIH_V_OKENCU)
  /* Med izbiro mize lahko osvežitev izbranega izrine iz prvih dveh: ostane viden. */
  if (izbran && !vidni.some((p) => p.oseba.id === izbran.id)) {
    vidni[Math.min(vidni.length, PROSTIH_V_OKENCU - 1)] =
      prosti.find((p) => p.oseba.id === izbran.id) ?? { oseba: izbran, prostMinut: null }
  }
  return (
    <section className="mize__prosti" aria-labelledby="mize-prosti-naslov">
      <h2 className="mize__prosti-naslov" id="mize-prosti-naslov">
        Prosti za sojenje
      </h2>
      {vidni.length === 0 ? (
        <p className="mize__prosti-prazno">Zdaj nima nihče dovolj časa za eno sojenje.</p>
      ) : (
        <ul className="mize__prosti-seznam">
          {vidni.map((p) => {
            const jeIzbran = izbran?.id === p.oseba.id
            const cas = p.prostMinut === null ? 'končal' : `~${p.prostMinut}′`
            return (
              <li key={p.oseba.id} className={'mize__prost' + (jeIzbran ? ' mize__prost--izbran' : '')}>
                <button
                  type="button"
                  className="mize__prost-ime"
                  aria-pressed={jeIzbran}
                  title={
                    p.prostMinut === null
                      ? 'Nima več tekem, morda je že odšel'
                      : `Do naslednje tekme ima približno ${p.prostMinut} min`
                  }
                  draggable
                  onDragStart={(d) => {
                    d.dataTransfer.setData('text/plain', p.oseba.ime)
                    d.dataTransfer.effectAllowed = 'move'
                    dejanja.zacniVlecenje({ tip: 's', oseba: p.oseba })
                  }}
                  onDragEnd={dejanja.konecVlecenja}
                  onClick={() => naIzbiro(jeIzbran ? null : p.oseba)}
                >
                  <span className="mize__prost-besedilo">{p.oseba.ime}</span>
                  <span className="mize__prost-cas">{cas}</span>
                </button>
                <button
                  type="button"
                  className="mize__prost-preskok"
                  aria-label={`Preskoči za 30 minut: ${p.oseba.ime}`}
                  title="Preskoči za 30 minut"
                  onClick={() => naPreskok(p.oseba)}
                >
                  ×
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <p className="mize__prosti-namig" role="status">
        {izbran ? 'Klikni mizo, kjer naj sodi. Esc prekliče.' : 'Klikni ime in nato mizo.'}
      </p>
    </section>
  )
}
