/* Naprave na mizah na strani Mize (digitalno vodenje, V81; docs/NACRT-DIGITALNO-VODENJE.md):
   okno za povezovanje tablic in telefonov z mizami (QR s kodo), stanje naprave in potek
   tekme na tlorisu (nizi, točke, časovnik, kartoni, »ni prišel«). */
import { useEffect, useReducer, useState } from 'react'
import { useMutation } from '@tanstack/react-query'

import { opisNapake } from '../api/odjemalec'
import type { MizaDto, MizeTurnirjaDto, NapravaKodaDto, NapravaMizeDto, PotekDto, TekmaMizeDto } from '../api/tipi'
import { mizeApi } from '../api/zahteve'
import { potQr } from '../pomozno/kodaListka'
import { dobljeni, kdoServira, mmss } from '../pomozno/naprava'
import { ModalnoOkno } from './ModalnoOkno'

/* Naprava, ki se toliko časa ni oglasila, je »brez povezave« (sprašuje na 3 s). */
const BREZ_STIKA_S = 30

function sekundOd(cas: string | null, casStreznika: string): number | null {
  if (!cas) return null
  return Math.max(0, Math.round((Date.parse(casStreznika) - Date.parse(cas)) / 1000))
}

const trajanje = (s: number) => (s < 120 ? `${s} s` : `${Math.round(s / 60)} min`)

/* Stanje naprave mize za tloris in okno naprav. Najprej, kar zahteva organizatorja
   takoj: sodnik je zapustil Turnirko (V82), naprava se ne oglaša; nato tablica, ki ni
   zaklenjena (Turnirko v zavihku brskalnika). */
export function stanjeNaprave(n: NapravaMizeDto | null, casStreznika: string): {
  besedilo: string
  razred: 'povezana' | 'brez-stika' | 'koda' | 'brez' | 'skrita' | 'brskalnik'
} {
  if (!n) return { besedilo: 'Brez naprave', razred: 'brez' }
  if (n.stanje === 'KODA') return { besedilo: 'Koda čaka na napravo', razred: 'koda' }
  const skrita = sekundOd(n.skritaOb, casStreznika)
  if (skrita !== null) return { besedilo: `Turnirko ni na zaslonu · ${trajanje(skrita)}`, razred: 'skrita' }
  const s = sekundOd(n.zadnjiStikOb, casStreznika)
  if (s !== null && s > BREZ_STIKA_S) {
    return { besedilo: `Naprava brez povezave · ${trajanje(s)}`, razred: 'brez-stika' }
  }
  if (n.prikaz === 'BRSKALNIK') return { besedilo: 'Naprava v brskalniku (ni zaklenjena)', razred: 'brskalnik' }
  return { besedilo: n.prikaz === 'CEL_ZASLON' ? 'Naprava · aplikacija' : 'Naprava', razred: 'povezana' }
}

export const napravaAktivna = (m: MizaDto | undefined) => m?.naprava?.stanje === 'POVEZANA'

/* ---------- potek na tlorisu ---------- */

const OPIS_CASOVNIKA: Record<string, string> = {
  OGREVANJE: 'Ogrevanje',
  ODMOR: 'Odmor',
  TIMEOUT_1: 'Time-out',
  TIMEOUT_2: 'Time-out',
}

function useOstane(c: PotekDto['casovnik'], zamik: number): number | null {
  const [, osvezi] = useReducer((x: number) => x + 1, 0)
  useEffect(() => {
    if (!c) return
    const id = window.setInterval(osvezi, 1000)
    return () => window.clearInterval(id)
  }, [c])
  if (!c) return null
  return Math.max(0, Math.ceil(c.trajanje - (Date.now() + zamik - c.zacetekOb) / 1000))
}

/* Izid, časovnik in opozorila tekme v igri, ki jo vodi naprava mize. */
export function PotekNaMizi({ t, casStreznika }: { t: TekmaMizeDto; casStreznika: string }) {
  return (
    <PotekTekme p={t.potek} casStreznika={casStreznika}
      priimek={(s) => (s === 1 ? t.tekma.udelezenec1 : t.tekma.udelezenec2)?.priimek ?? '?'} />
  )
}

/* Ekipno srečanje na tlorisu (V82): dobljene tekme in tekme, ki jih zdaj vodijo naprave
   miz (vsaka s svojim izidom, časovnikom in kartoni). */
export function EkipnoNaMizi({ t, casStreznika }: { t: TekmaMizeDto; casStreznika: string }) {
  const e = t.ekipnoNaMizah
  if (!e) return null
  return (
    <div className="mize__ekipno-potek">
      <span className="mize__potek-izid">Tekme {e.dobljene1} : {e.dobljene2}</span>
      {e.igre.map((i) => (
        <div key={`${i.miza}-${i.oznaka}`} className="mize__ekipno-igra">
          <span className="mize__ekipno-igra-oznaka">Miza {i.miza} · {i.oznaka} · {i.priimek1} – {i.priimek2}</span>
          <PotekTekme p={i.potek} casStreznika={casStreznika} priimek={(s) => (s === 1 ? i.priimek1 : i.priimek2)} />
        </div>
      ))}
    </div>
  )
}

function PotekTekme({ p, casStreznika, priimek }: {
  p: PotekDto | null; casStreznika: string; priimek: (s: 1 | 2) => string
}) {
  /* ura strežnika proti uri prenosnika: časovnik teče v uri strežnika */
  const zamik = Date.parse(casStreznika) - Date.now()
  const ostane = useOstane(p?.casovnik ?? null, zamik)
  if (!p) return null
  const d = dobljeni(p.nizi)
  const servira = kdoServira(p)
  const opozorila: string[] = []
  if (p.niPrisel) opozorila.push(`${priimek(p.niPrisel)} ni prišel`)
  for (const s of [1, 2] as const) {
    const r = s === 1 ? p.rdeci1 : p.rdeci2
    if (r >= 3) opozorila.push(`${priimek(s)}: ${r}. rdeči – pojdi k mizi`)
  }
  const kartoni: { s: 1 | 2; barva: 'rumen' | 'rdec'; besedilo: string }[] = []
  for (const s of [1, 2] as const) {
    const r = s === 1 ? p.rdeci1 : p.rdeci2
    if (r > 0) kartoni.push({ s, barva: 'rdec', besedilo: `${priimek(s)}${r > 1 ? ` ×${r}` : ''}` })
    else if (s === 1 ? p.rumeni1 : p.rumeni2) kartoni.push({ s, barva: 'rumen', besedilo: priimek(s) })
  }
  return (
    <div className="mize__potek">
      <span className="mize__potek-izid">
        {d[1]} : {d[2]}
        {p.tocke && (
          <span className="mize__potek-tocke">
            {' · '}
            {servira === 1 && '•'}{p.tocke.tocke1} : {p.tocke.tocke2}{servira === 2 && '•'}
          </span>
        )}
      </span>
      {p.casovnik && ostane !== null && (
        <span className={'mize__potek-casovnik' + (ostane === 0 ? ' mize__potek-casovnik--potekel' : '')}>
          {OPIS_CASOVNIKA[p.casovnik.vrsta]} {mmss(ostane)}
        </span>
      )}
      {kartoni.map((k) => (
        <span key={`${k.s}${k.barva}`} className="mize__potek-karton">
          <span className={`mize__potek-ploscica mize__potek-ploscica--${k.barva}`} aria-hidden="true" />
          {k.barva === 'rumen' ? 'Rumeni' : 'Rdeči'} {k.besedilo}
        </span>
      ))}
      {opozorila.map((o) => (
        <span key={o} className="mize__potek-opozorilo" role="alert">{o}</span>
      ))}
    </div>
  )
}

/* ---------- okno naprav ---------- */

export function OknoNaprav({
  idTurnirja,
  podatki,
  onSpremenjeno,
  onZapri,
}: {
  idTurnirja: number
  podatki: MizeTurnirjaDto
  onSpremenjeno: () => void
  onZapri: () => void
}) {
  const [koda, nastaviKodo] = useState<NapravaKodaDto | null>(null)
  const [napaka, nastaviNapako] = useState<string | null>(null)

  const novaKoda = useMutation({
    mutationFn: (miza: number) => mizeApi.kodaNaprave(idTurnirja, miza),
    onSuccess: (k) => {
      nastaviKodo(k)
      nastaviNapako(null)
      onSpremenjeno()
    },
    onError: (e) => nastaviNapako(opisNapake(e)),
  })
  const odklopi = useMutation({
    mutationFn: (miza: number) => mizeApi.odklopiNapravo(idTurnirja, miza),
    onSuccess: (_, miza) => {
      if (koda?.miza === miza) nastaviKodo(null)
      onSpremenjeno()
    },
    onError: (e) => nastaviNapako(opisNapake(e)),
  })

  /* Ko se naprava s kodo poveže, okno pokaže naslednjo mizo brez naprave. */
  const mizaKode = koda ? podatki.mize.find((m) => m.stevilka === koda.miza) : undefined
  const povezana = koda && napravaAktivna(mizaKode) && mizaKode?.naprava?.kodaVeljaDo === null
  const naslov = koda ? `${window.location.origin}/n/${koda.koda}` : null
  const qr = naslov ? potQr(naslov, false) : null
  const mize = podatki.mize.filter((m) => !m.izklopljena)
  const brez = mize.filter((m) => !napravaAktivna(m)).length

  return (
    <ModalnoOkno naslov="Naprave na mizah" siroko onZapri={onZapri}>
      <p className="mize-naprave__uvod">
        Na vsaki mizi je tablica ali telefon sodnika. Tekma, ki jo pokličeš na mizo, se pokaže na njeni napravi; ob
        koncu tekme izid velja takoj in miza se sprosti. Miza brez naprave dobi ob klicu listek.
      </p>
      <p className="mize-naprave__uvod">
        <strong>Priprava tablic:</strong> na povezani tablici odpri »Priprava tablice« (na zaslonu čakanja), namesti
        aplikacijo »Turnirko sodnik« in tablico pripni s PIN-om. Tako sodnik po pomoti ne more iz Turnirka. Če gre
        kljub temu ven, vidiš tukaj in na tlorisu »Turnirko ni na zaslonu«.
      </p>
      {koda && qr && (
        <div className="mize-naprave__koda" aria-live="polite">
          <svg className="mize-naprave__qr" viewBox={`-2 -2 ${qr.velikost + 4} ${qr.velikost + 4}`}
            role="img" aria-label={`Koda QR za mizo ${koda.miza}`}>
            <rect x={-2} y={-2} width={qr.velikost + 4} height={qr.velikost + 4} fill="#fff" />
            <path d={qr.pot} fill="#000" />
          </svg>
          <div className="mize-naprave__koda-besedilo">
            <span className="mize-naprave__nad">Miza {koda.miza}</span>
            {povezana ? (
              <p className="mize-naprave__povezano">Naprava je povezana.</p>
            ) : (
              <>
                <p>Na tablici ali telefonu odpri kamero in slikaj kodo, ali v brskalniku odpri</p>
                <p className="mize-naprave__naslov">{window.location.host}/naprava</p>
                <p>in vpiši kodo</p>
                <p className="mize-naprave__vpis">{koda.koda.slice(0, 4)}-{koda.koda.slice(4)}</p>
                <p className="mize-naprave__drobno">
                  Koda velja do {new Date(koda.veljaDo).toLocaleTimeString('sl-SI', { hour: '2-digit', minute: '2-digit' })} in samo enkrat.
                </p>
              </>
            )}
          </div>
        </div>
      )}
      {napaka && <p className="obvestilo obvestilo--opozorilo">{napaka}</p>}
      <p className="mize-naprave__povzetek">
        {brez === 0 ? 'Vse mize imajo napravo.' : `Brez naprave: ${brez} od ${mize.length} miz.`}
      </p>
      <ul className="mize-naprave__seznam">
        {mize.map((m) => {
          const s = stanjeNaprave(m.naprava, podatki.casStreznika)
          const aktivna = napravaAktivna(m)
          return (
            <li key={m.stevilka} className={`mize-naprave__vrstica mize-naprave__vrstica--${s.razred}`}>
              <span className="mize-naprave__miza">{m.stevilka}</span>
              <span className="mize-naprave__stanje">
                {s.besedilo}
                {aktivna && m.naprava?.opis && <span className="mize-naprave__opis"> · {m.naprava.opis}</span>}
              </span>
              <span className="mize-naprave__gumbi">
                <button type="button" className="gumb gumb--majhen" disabled={novaKoda.isPending}
                  onClick={() => novaKoda.mutate(m.stevilka)}>
                  {aktivna ? 'Zamenjaj napravo' : 'Poveži napravo'}
                </button>
                {m.naprava && (
                  <button type="button" className="gumb gumb--majhen gumb--nevaren" disabled={odklopi.isPending}
                    onClick={() => odklopi.mutate(m.stevilka)}>
                    Odklopi
                  </button>
                )}
              </span>
            </li>
          )
        })}
      </ul>
    </ModalnoOkno>
  )
}
