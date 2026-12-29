/* Naprava mize: deli preizkusa sojenja (lastnik 27. 12. 2026). Izmišljena tekma teče na
   istih zaslonih kot prava (NapravaStran, NapravaListek); tu so samo stvari, ki jih prava
   tekma nima: povabilo na zaslonu čakanja, pas čez vrh in konec, ki pove, da izid ni nikamor
   vpisan. Logika je v pomozno/preizkusSojenja.ts. */
import type { ReactNode } from 'react'

import { dobljeni, druga, priimek } from '../pomozno/naprava'
import type { KonecPreizkusa, PreizkusSojenja } from '../pomozno/preizkusSojenja'

/* Okvir vsakega zaslona naprave. Pas preizkusa stoji ZUNAJ vsebnika »naprava«: zaslon
   sojenja se izmeri po preostali višini (cqh) in se zato pod pasom ne odreže. »Končaj
   preizkus« je levo, ker je desno tik pod pasom gumb Več. onKoncaj = null: pas brez gumba. */
export function OkvirNaprave({ preizkus, onKoncaj = null, children }: {
  preizkus: boolean; onKoncaj?: (() => void) | null; children: ReactNode
}) {
  const okvir = (
    <div className="np-okvir">
      <div className="np">{children}</div>
    </div>
  )
  if (!preizkus) return okvir
  return (
    <div className="np-preizkus">
      <div className="np-preizkus__pas" role="status">
        {onKoncaj && (
          <button type="button" className="np-preizkus__koncaj" onClick={onKoncaj}>Končaj preizkus</button>
        )}
        <span className="np-preizkus__opis">
          <strong>Preizkus</strong> · nič se ne vpiše
        </span>
      </div>
      {okvir}
    </div>
  )
}

/* Na zaslonu čakanja, dokler miza danes še ni imela tekme (kot Priprava tablice). */
export function PovabiloPreizkusa({ onZacni }: { onZacni: () => void }) {
  return (
    <div className="np-cz__preizkus">
      <p>Prvič sodiš s tablico? Odsodi izmišljeno tekmo.</p>
      <button type="button" className="np-gumb np-gumb--glavni" onClick={onZacni}>Preizkusi sojenje</button>
    </div>
  )
}

function opisKonca(x: PreizkusSojenja, k: KonecPreizkusa) {
  const t = x.tekma.tekma
  const nizi = x.tekma.potek.nizi
  const d = dobljeni(nizi)
  const zmagovalec = druga(k.porazenec)
  const poraz = priimek(t, k.porazenec)
  const zmaga = priimek(t, zmagovalec)
  const poNizih = nizi.map((n) => `${n.tocke1} : ${n.tocke2}`).join('   ·   ')
  if (k.vrsta === 'BREZ_BOJA') {
    return { naslov: `${zmaga} zmaga brez boja`, izid: `${poraz} ni prišel. Tako je odločil organizator.` }
  }
  if (k.vrsta === 'PREDAJA') {
    return { naslov: `Zmaga ${zmaga}`, izid: `${poraz} preda tekmo${poNizih ? ` · ${poNizih}` : ''}` }
  }
  return { naslov: `Zmaga ${zmaga} ${d[zmagovalec]} : ${d[k.porazenec]}`, izid: poNizih }
}

export function PreizkusKonec({ x, konec, onZnova, onKoncaj }: {
  x: PreizkusSojenja; konec: KonecPreizkusa; onZnova: () => void; onKoncaj: () => void
}) {
  const { naslov, izid } = opisKonca(x, konec)
  return (
    <div className="np-caka">
      <p className="np-oznaka">Preizkus je končan</p>
      <p className="np-caka__besedilo">{naslov}</p>
      <p className="np-preizkus__izid">{izid}</p>
      <p className="np-preizkus__pojasnilo">
        Izid ni bil nikamor vpisan. V pravi tekmi bi zdaj veljal, popravil bi ga lahko samo organizator.
      </p>
      <div className="np-preizkus__gumba">
        <button type="button" className="np-gumb np-gumb--velik" onClick={onZnova}>Preizkusi še enkrat</button>
        <button type="button" className="np-gumb np-gumb--glavni np-gumb--velik" onClick={onKoncaj}>
          Končaj preizkus
        </button>
      </div>
    </div>
  )
}
