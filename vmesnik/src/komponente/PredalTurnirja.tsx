/* Predal »Uredi turnir« (DESIGN.md 4f): vsa dejanja turnirja, ki niso glavno
   dejanje trenutne faze, razdeljena v štiri skupine. Na namizju stoji ob
   desnem robu, na telefonu je spodnji list (ModalnoOkno predal spodaj).

   Kaj je na voljo, odloči stran: postavka, ki je ne dobi (undefined), se ne
   izriše, skupina brez postavk prav tako ne. Kar je zaklenjeno, pa ostane vidno
   in pove razlog - gumb, ki izgine, organizatorju ne pove, zakaj ga ni. */
import { Fragment, useId, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { Namig } from '../pomoc/Namig'
import { ModalnoOkno } from './ModalnoOkno'

interface Lastnosti {
  onZapri: () => void
  /* Dejanje se izvede šele, ko je predal že zaprt (glej izPredala v TurnirStran). */
  osnovniPodatki?: { zaklenjeni: boolean; raven: string; odpri: () => void }
  naLogotip?: () => void
  naPokrovitelje?: () => void
  naOrganizatorje?: () => void
  /* Poti strani za tisk in listke. */
  potZrebaSkupin?: string
  potIzlocilnegaZreba?: string
  potBranjaListkov?: string
  prepisStupa?: { pot: string; preostalih: number }
  naPrenosZreba?: () => void
  /* `zapora`: zakaj zaključek še ni mogoč, po vrsticah (zaporaZakljucka); prazno = mogoč. */
  zakljucek?: { zapora: string[]; onemogocen: boolean; odpri: () => void }
}

export function PredalTurnirja({
  onZapri,
  osnovniPodatki,
  naLogotip,
  naPokrovitelje,
  naOrganizatorje,
  potZrebaSkupin,
  potIzlocilnegaZreba,
  potBranjaListkov,
  prepisStupa,
  naPrenosZreba,
  zakljucek,
}: Lastnosti) {
  return (
    <ModalnoOkno naslov="Uredi turnir" predal spodaj onZapri={onZapri}>
      {(osnovniPodatki || naLogotip || naPokrovitelje || naOrganizatorje) && (
        <Skupina naslov="Podatki in videz">
          {osnovniPodatki && (
            <Postavka
              oznaka="Osnovni podatki"
              onemogocena={osnovniPodatki.zaklenjeni}
              naKlik={osnovniPodatki.odpri}
              pojasnilo={
                (osnovniPodatki.zaklenjeni ? 'Zaklenjeno, ker je žreb narejen. ' : '') +
                `${osnovniPodatki.raven}.`
              }
            />
          )}
          {naLogotip && <Postavka oznaka="Logotip" naKlik={naLogotip} />}
          {naPokrovitelje && <Postavka oznaka="Pokrovitelji" naKlik={naPokrovitelje} />}
          {naOrganizatorje && <Postavka oznaka="Organizatorji" naKlik={naOrganizatorje} />}
        </Skupina>
      )}

      {(potZrebaSkupin || potIzlocilnegaZreba || potBranjaListkov) && (
        <Skupina naslov="Tisk in listki">
          {potZrebaSkupin && (
            <Povezava oznaka="Žreb skupin za tiskanje" pot={potZrebaSkupin} naKlik={onZapri} />
          )}
          {potIzlocilnegaZreba && (
            <Povezava oznaka="Izločilni žreb za tiskanje" pot={potIzlocilnegaZreba} naKlik={onZapri} />
          )}
          {potBranjaListkov && (
            <Povezava oznaka="Branje listkov" pot={potBranjaListkov} naKlik={onZapri} />
          )}
        </Skupina>
      )}

      {(prepisStupa || naPrenosZreba) && (
        <Skupina naslov="Stupa">
          {prepisStupa && (
            <Povezava
              oznaka="Prepis v Stupo"
              pot={prepisStupa.pot}
              naKlik={onZapri}
              stevec={prepisStupa.preostalih > 0 ? `${prepisStupa.preostalih} čaka` : undefined}
            />
          )}
          {naPrenosZreba && <Postavka oznaka="Prenesi žreb iz Stupe" naKlik={naPrenosZreba} />}
        </Skupina>
      )}

      {zakljucek && (
        <Skupina naslov="Konec turnirja">
          <Postavka
            oznaka="Zaključi turnir"
            onemogocena={zakljucek.zapora.length > 0 || zakljucek.onemogocen}
            naKlik={zakljucek.odpri}
            pojasnilo={
              zakljucek.zapora.length > 0
                ? zakljucek.zapora.map((vrstica, i) => (
                    <Fragment key={vrstica}>
                      {/* Presledek loči povedi tudi v opisu za bralnik zaslona. */}
                      {i > 0 && <> <br /></>}
                      {vrstica}
                    </Fragment>
                  ))
                : undefined
            }
            namig={<Namig clanek="zakljucek-turnirja" />}
          />
        </Skupina>
      )}
    </ModalnoOkno>
  )
}

function Skupina({ naslov, children }: { naslov: string; children: ReactNode }) {
  const idNaslova = useId()
  return (
    <section className="predal-turnirja__skupina" aria-labelledby={idNaslova}>
      <h3 id={idNaslova}>{naslov}</h3>
      {children}
    </section>
  )
}

function Postavka({
  oznaka,
  naKlik,
  onemogocena = false,
  pojasnilo,
  namig,
}: {
  oznaka: string
  naKlik: () => void
  onemogocena?: boolean
  pojasnilo?: ReactNode
  /* Gumb »?« stoji ob pojasnilu in ne v gumbu postavke: gumb v gumbu ni veljaven,
     ob onemogočenem pa ga ne bi bilo mogoče klikniti. */
  namig?: ReactNode
}) {
  const idPojasnila = useId()
  return (
    <>
      <button
        type="button"
        className={
          'predal-turnirja__postavka' +
          (pojasnilo ? ' predal-turnirja__postavka--s-pojasnilom' : '')
        }
        disabled={onemogocena}
        aria-describedby={pojasnilo ? idPojasnila : undefined}
        onClick={naKlik}
      >
        <span>{oznaka}</span>
      </button>
      {pojasnilo && (
        <p className="predal-turnirja__pojasnilo">
          {/* Opis gumba je samo besedilo, brez imena gumba »?« ob njem. */}
          <span id={idPojasnila}>{pojasnilo}</span>
          {namig}
        </p>
      )}
    </>
  )
}

function Povezava({
  oznaka,
  pot,
  naKlik,
  stevec,
}: {
  oznaka: string
  pot: string
  naKlik: () => void
  stevec?: string
}) {
  return (
    <Link to={pot} className="predal-turnirja__postavka" onClick={naKlik}>
      <span>{oznaka}</span>
      {stevec && <span className="predal-turnirja__stevec">{stevec}</span>}
    </Link>
  )
}
