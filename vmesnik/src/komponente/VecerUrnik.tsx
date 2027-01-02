/* Urnik ligaškega večera (V91): vrstica je par miz, stolpec srečanje po vrsti. Srečanje se
   z miško povleče na drug prostor; na dotik se premakne v predalu (vlečenje HTML na
   tablici in telefonu ne deluje), prazen prostor pa ob dotiku ponudi srečanja. */
import { useState, type DragEvent } from 'react'

import type { SrecanjeVeceraDto, VecerDto } from '../api/tipi'
import { jeNizka } from '../pomozno/baterijaNaprave'
import { srecanjTekst } from '../pomozno/terminiKola'
import {
  izidVecera, jeZaceto, mizePara, naMestu, opisStanja, oznakaPara, razredStanja, tablicePara, uraTermina, vrsteUrnika,
} from '../pomozno/vecer'
import { stanjeNaprave } from './MizeNaprave'

interface Vlecenje {
  vlecem: number | null
  onVleci: (idSrecanja: number | null) => void
}

export function KarticaSrecanja({ s, zUro, premicna, vlecem, onVleci, onOdpri, nad = false }: Vlecenje & {
  s: SrecanjeVeceraDto
  /* na telefonu ni glave z urami, zato jo nosi kartica */
  zUro: boolean
  premicna: boolean
  onOdpri: (idSrecanja: number) => void
  nad?: boolean
}) {
  const ura = uraTermina(s.zacetek)
  return (
    <button
      type="button"
      className={`vecer-kartica vecer-kartica--${razredStanja(s)}`
        + (nad ? ' vecer-kartica--nad' : '') + (vlecem === s.idSrecanja ? ' vecer-kartica--vlecena' : '')}
      draggable={premicna}
      onDragStart={(d) => {
        d.dataTransfer.effectAllowed = 'move'
        d.dataTransfer.setData('text/plain', String(s.idSrecanja))
        onVleci(s.idSrecanja)
      }}
      onDragEnd={() => onVleci(null)}
      onClick={() => onOdpri(s.idSrecanja)}
    >
      <span className="vecer-kartica__vrh">
        <span>{zUro && ura ? `${ura} · ` : ''}{s.liga}</span>
        <span className="vecer-kartica__stanje">{opisStanja(s)}</span>
      </span>
      <span className="vecer-kartica__domaci">{s.ekipa1}</span>
      <span className="vecer-kartica__izid">{izidVecera(s)}</span>
      <span className="vecer-kartica__gost">{s.ekipa2}</span>
    </button>
  )
}

export function VecerUrnik({ v, jeTelefon, vlecem, onVleci, onOdpri, onPremakni, onProsto, onTablica }: Vlecenje & {
  v: VecerDto
  jeTelefon: boolean
  onOdpri: (idSrecanja: number) => void
  onPremakni: (idSrecanja: number, par: number, vrsta: number) => void
  onProsto: (par: number, vrsta: number) => void
  onTablica: (miza: number) => void
}) {
  const [nad, nastaviNad] = useState<string | null>(null)
  const vrste = vrsteUrnika(v.srecanja)
  const pari = Array.from({ length: v.steviloParov }, (_, i) => i + 1)

  const cilj = (par: number, vrsta: number, dovoljeno: boolean) => {
    const k = `${par}:${vrsta}`
    return {
      onDragOver: (d: DragEvent) => {
        if (vlecem === null || !dovoljeno) return
        d.preventDefault()
        if (nad !== k) nastaviNad(k)
      },
      onDragLeave: () => nastaviNad((prej) => (prej === k ? null : prej)),
      onDrop: (d: DragEvent) => {
        d.preventDefault()
        nastaviNad(null)
        const s = naMestu(v.srecanja, par, vrsta)
        if (vlecem !== null && vlecem !== s?.idSrecanja) onPremakni(vlecem, par, vrsta)
        onVleci(null)
      },
    }
  }

  return (
    <div className="vecer-urnik__okvir">
      <div className="vecer-urnik" style={{ '--vrst': vrste.length } as React.CSSProperties}>
        <div className="vecer-urnik__glava vecer-urnik__glava--mizi">Mizi</div>
        {vrste.map((x) => (
          <div key={x.vrsta} className="vecer-urnik__glava">
            <b>{x.ura ?? `${x.vrsta}. na vrsti`}</b>
            <span>{x.srecanj} {srecanjTekst(x.srecanj)}</span>
          </div>
        ))}
        {pari.map((par) => (
          <ParMiz key={par} v={v} par={par} onTablica={onTablica}>
            {vrste.map((x) => {
              const s = naMestu(v.srecanja, par, x.vrsta)
              const dovoljeno = v.odprt && (s === null || !jeZaceto(s))
              return (
                <div key={x.vrsta} className="vecer-urnik__celica" {...cilj(par, x.vrsta, dovoljeno)}>
                  {s ? (
                    <KarticaSrecanja s={s} zUro={jeTelefon} premicna={v.odprt && !jeZaceto(s)} vlecem={vlecem}
                      onVleci={onVleci} onOdpri={onOdpri} nad={nad === `${par}:${x.vrsta}` && vlecem !== s.idSrecanja} />
                  ) : (
                    <button type="button" disabled={!v.odprt} onClick={() => onProsto(par, x.vrsta)}
                      className={'vecer-urnik__prosto'
                        + (nad === `${par}:${x.vrsta}` ? ' vecer-urnik__prosto--nad' : '')}>
                      {jeTelefon && x.ura ? `${x.ura} · ` : ''}Prosto
                    </button>
                  )}
                </div>
              )
            })}
          </ParMiz>
        ))}
      </div>
    </div>
  )
}

/* Par miz s stanjem tablice: pri zapisniku zadošča ena, pri sodnikih po ena na mizi. */
function ParMiz({ v, par, onTablica, children }: {
  v: VecerDto; par: number; onTablica: (miza: number) => void; children: React.ReactNode
}) {
  const { povezane, manjka } = tablicePara(v, par)
  const [prva] = mizePara(par)
  /* ko je par opravil, sme biti tablica ugasnjena */
  const seIgra = v.srecanja.some((s) => s.par === par && s.stanje !== 'KONCANO' && s.stanje !== 'PREVZETO')
  return (
    <>
      <div className={'vecer-urnik__par' + (povezane.length === 0 ? ' vecer-urnik__par--brez' : '')}>
        <b>{oznakaPara(par)}</b>
        {povezane.map((n) => {
          const stanje = stanjeNaprave(n, v.casStreznika)
          const tezava = seIgra && (stanje.razred === 'brez-stika' || stanje.razred === 'skrita')
          const ime = `Tablica${povezane.length > 1 || n.miza !== prva ? ` ${n.miza}` : ''}`
          const nizka = seIgra && n.baterija !== null && jeNizka({ odstotek: n.baterija, polniSe: n.polniSe === true })
          return (
            <span key={n.miza}
              className={'vecer-urnik__tablica' + (tezava || nizka ? ' vecer-urnik__tablica--tezava' : '')}>
              {tezava ? `${ime} ${stanje.razred === 'skrita' ? 'ni na zaslonu' : 'brez povezave'}`
                : `${ime}${n.baterija === null ? '' : ` ${n.baterija} %`}`}
            </span>
          )
        })}
        {manjka !== null && v.odprt && (
          <button type="button" className="vecer-urnik__povezi" onClick={() => onTablica(manjka)}>
            {povezane.length ? `Poveži mizo ${manjka}` : 'Poveži tablico'}
          </button>
        )}
      </div>
      {children}
    </>
  )
}
