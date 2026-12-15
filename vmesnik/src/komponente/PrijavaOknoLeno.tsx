/* Okno prijave in registracije, ki se prenese šele, ko ga gledalec odpre: s
   celotnim čarovnikom registracije je eden največjih delov vmesnika, odpre pa ga
   le kdor se prijavlja. Uporabljaj TO komponento; PrijavaOkno neposredno uvozi
   vse nazaj v glavni paket. */
import { lenaKomponenta } from './lenaKomponenta'
import { ModalnoOkno } from './ModalnoOkno'

export const PrijavaOkno = lenaKomponenta(
  () => import('./PrijavaOkno').then((m) => m.PrijavaOkno),
  {
    obNapaki: (ponovi, { onZapri }) => (
      <ModalnoOkno naslov="Okna ni bilo mogoče odpreti" onZapri={onZapri}>
        <p className="obvestilo">Povezava s strežnikom je prekinjena.</p>
        <div className="obrazec__gumbi">
          <button type="button" className="gumb gumb--glavni" onClick={ponovi}>
            Poskusi znova
          </button>
        </div>
      </ModalnoOkno>
    ),
  },
)
