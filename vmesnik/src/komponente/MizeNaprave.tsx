/* Naprave na mizah na strani Mize (digitalno vodenje, V81; docs/NACRT-DIGITALNO-VODENJE.md):
   okno za povezovanje tablic in telefonov z mizami (QR s kodo), stanje naprave in potek
   tekme na tlorisu (nizi, točke, časovnik, kartoni ob imenih, »ni prišel« z odločitvijo
   organizatorja, klic organizatorja k mizi). */
import { useEffect, useMemo, useReducer, useState, type ReactNode } from 'react'
import { useMutation } from '@tanstack/react-query'

import { opisNapake } from '../api/odjemalec'
import type { NapravaKodaDto, NapravaMizeDto, PotekDto, TekmaMizeDto } from '../api/tipi'
import { jeNizka } from '../pomozno/baterijaNaprave'
import { potQr } from '../pomozno/kodaListka'
import { kliciOrganizatorja } from '../pomozno/mize'
import { cakaOdlocitev, dobljeni, javljenNiPrisel, kdoServira, mmss } from '../pomozno/naprava'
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
   zaklenjena (Turnirko v zavihku brskalnika). Časi so razlike dveh ur strežnika, zato
   pas UTC tu ne moti. */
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

/* Baterija povezane naprave (V87). Naprava, ki se ne oglaša, ima zadnji znani odstotek:
   nizek pove, da se je najbrž izpraznila. Brez podatka (Firefox, iPhone) ni ničesar. */
function BaterijaNaprave({ n, casStreznika }: { n: NapravaMizeDto; casStreznika: string }) {
  if (n.baterija === null) return null
  const s = sekundOd(n.zadnjiStikOb, casStreznika)
  const nazadnje = s !== null && s > BREZ_STIKA_S
  const polniSe = n.polniSe === true && !nazadnje
  return (
    <span className={'mize-naprave__baterija'
      + (jeNizka({ odstotek: n.baterija, polniSe }) ? ' mize-naprave__baterija--nizka' : '')}>
      Baterija {nazadnje && 'nazadnje '}{n.baterija} %{polniSe && ' · se polni'}
    </span>
  )
}

export const napravaAktivna = (m: { naprava: NapravaMizeDto | null } | undefined) => m?.naprava?.stanje === 'POVEZANA'

/* Zamik ure strežnika proti uri prenosnika. Časovniki naprav so v milisekundah ure
   strežnika; strežnik teče v UTC, zato velja samo casStreznikaMs (casStreznika bi
   vmesnik prebral kot slovenski čas in odšteval od 60:59). Zamik se izračuna ob
   prejemu podatkov, ne ob vsakem izrisu, sicer bi časovnik stal do naslednje osvežitve. */
export function useZamikUre(casStreznikaMs: number): number {
  return useMemo(() => casStreznikaMs - Date.now(), [casStreznikaMs])
}

/* ---------- kartoni ob imenih ---------- */

export type KartonIgralca = { barva: 'rumen' | 'rdec'; rdecih: number } | null

/* Najtežji karton strani (po ITTF je pred rdečim vedno rumeni, zato se kaže samo rdeči). */
export function kartonStrani(p: PotekDto | null, s: 1 | 2): KartonIgralca {
  if (!p) return null
  const r = s === 1 ? p.rdeci1 : p.rdeci2
  if (r > 0) return { barva: 'rdec', rdecih: r }
  return (s === 1 ? p.rumeni1 : p.rumeni2) ? { barva: 'rumen', rdecih: 0 } : null
}

/* Ploščica kartona v njegovi barvi (izjema od DESIGN.md, kot na napravi); pri več rdečih
   število na ploščici. */
export function KartonPloscica({ k, priimek }: { k: NonNullable<KartonIgralca>; priimek: string }) {
  const opis = k.barva === 'rumen' ? 'rumeni karton' : k.rdecih > 1 ? `${k.rdecih} rdeči kartoni` : 'rdeči karton'
  return (
    <span className={`mize__karton mize__karton--${k.barva}`} role="img" aria-label={`${priimek}: ${opis}`}
      title={`${priimek}: ${opis}`}>
      {k.rdecih > 1 ? k.rdecih : ''}
    </span>
  )
}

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

const priimekTekme = (t: TekmaMizeDto, s: 1 | 2) => (s === 1 ? t.tekma.udelezenec1 : t.tekma.udelezenec2)?.priimek ?? '?'

/* Izid in časovnik tekme v igri, ki jo vodi naprava mize (kartoni so ob imenih na mizi,
   »ni prišel« pod mizo). */
export function PotekNaMizi({ t, zamikUre }: { t: TekmaMizeDto; zamikUre: number }) {
  return <PotekTekme p={t.potek} zamikUre={zamikUre} priimek={(s) => priimekTekme(t, s)} />
}

/* Ekipno srečanje na tlorisu (V82): dobljene tekme in tekme, ki jih zdaj vodijo naprave
   miz (vsaka s svojim izidom, časovnikom in kartoni ob priimkih). */
export function EkipnoNaMizi({ t, zamikUre }: { t: TekmaMizeDto; zamikUre: number }) {
  const e = t.ekipnoNaMizah
  if (!e) return null
  return (
    <div className="mize__ekipno-potek">
      <span className="mize__potek-izid">Tekme {e.dobljene1} : {e.dobljene2}</span>
      {e.igre.map((i) => {
        const k1 = kartonStrani(i.potek, 1)
        const k2 = kartonStrani(i.potek, 2)
        return (
          <div key={`${i.miza}-${i.oznaka}`} className="mize__ekipno-igra">
            <span className="mize__ekipno-igra-oznaka">
              Miza {i.miza} · {i.oznaka} · {k1 && <KartonPloscica k={k1} priimek={i.priimek1} />}{i.priimek1}
              {' – '}{k2 && <KartonPloscica k={k2} priimek={i.priimek2} />}{i.priimek2}
            </span>
            <PotekTekme p={i.potek} zamikUre={zamikUre} priimek={(s) => (s === 1 ? i.priimek1 : i.priimek2)} ekipno />
          </div>
        )
      })}
    </div>
  )
}

function PotekTekme({ p, zamikUre, priimek, ekipno = false }: {
  p: PotekDto | null; zamikUre: number; priimek: (s: 1 | 2) => string; ekipno?: boolean
}) {
  const ostane = useOstane(p?.casovnik ?? null, zamikUre)
  if (!p) return <div className="mize__potek mize__potek--caka">Čaka na začetek</div>
  const d = dobljeni(p.nizi)
  const servira = kdoServira(p)
  const zacela = p.zacetekOb !== null || p.nizi.length > 0
  const opozorila: string[] = []
  // pri tekmi srečanja »ni prišel« uredi organizator v zapisniku srečanja (brez odločitve na mizi)
  if (ekipno && p.niPrisel) opozorila.push(`${priimek(p.niPrisel)} ni prišel · uredi v zapisniku`)
  for (const s of [1, 2] as const) {
    const r = s === 1 ? p.rdeci1 : p.rdeci2
    if (r >= 3) opozorila.push(`${priimek(s)}: ${r}. rdeči · pojdi k mizi`)
  }
  const casovnik = p.casovnik && ostane !== null && (
    <span className={'mize__potek-casovnik' + (ostane === 0 ? ' mize__potek-casovnik--potekel' : '')}>
      {OPIS_CASOVNIKA[p.casovnik.vrsta]}
      {p.casovnik.vrsta === 'TIMEOUT_1' || p.casovnik.vrsta === 'TIMEOUT_2'
        ? ` ${priimek(p.casovnik.vrsta === 'TIMEOUT_1' ? 1 : 2)}` : ''}
      {' '}{mmss(ostane)}
    </span>
  )
  return (
    <div className="mize__potek">
      {zacela ? (
        <span className="mize__potek-izid">
          {d[1]} : {d[2]}
          {p.tocke && (
            <span className="mize__potek-tocke">
              {' · '}
              {servira === 1 && '•'}{p.tocke.tocke1} : {p.tocke.tocke2}{servira === 2 && '•'}
            </span>
          )}
        </span>
      ) : (
        !casovnik && <span className="mize__potek--caka">Čaka na začetek</span>
      )}
      {casovnik}
      {opozorila.map((o) => (
        <span key={o} className="mize__potek-opozorilo" role="alert">{o}</span>
      ))}
    </div>
  )
}

/* ---------- javljanja sodnika pod mizo ---------- */

/* Kratko zeleno obvestilo pod mizo (stran ga po nekaj sekundah odstrani): igralec je
   vendarle prišel, klic organizatorja je preklican. */
export interface ZelenoObvestilo {
  miza: number
  naslov: string
  besedilo: string | null
}

/* Vse, kar je sodnik javil z naprave: rdeče »ni prišel« in klic organizatorja, na istem
   mestu zeleno. Novo rdeče na mizi ima prednost pred zelenim. */
export function JavljanjaPodMizo({ t, zelena, zamikUre, onNiPrisel }: {
  t: TekmaMizeDto
  zelena: ZelenoObvestilo[]
  zamikUre: number
  onNiPrisel: (odlocitev: 'KLIC' | 'BREZ_BOJA') => Promise<unknown>
}) {
  const klici = kliciOrganizatorja(t)
  const rdece = new Set(klici.map(([miza]) => miza))
  if (t.potek?.niPrisel && t.miza !== null) rdece.add(t.miza)
  return (
    <>
      <NiPriselNaMizi t={t} zamikUre={zamikUre} onOdloci={onNiPrisel} />
      {klici.map(([miza, ob]) => (
        <div key={miza} className="mize__ni-prisel" role="alert">
          <GlavaJavljanja naslov={`Pridi k mizi ${miza}`} ob={ob} zamikUre={zamikUre} />
          <span className="mize__ni-prisel-besedilo">Sodnik kliče organizatorja in čaka.</span>
        </div>
      ))}
      {zelena.filter((z) => !rdece.has(z.miza)).map((z) => (
        <div key={`z${z.miza}`} className="mize__prisel" role="status">
          <span className="mize__ni-prisel-naslov">{z.naslov}</span>
          {z.besedilo && <span className="mize__ni-prisel-besedilo">{z.besedilo}</span>}
        </div>
      ))}
    </>
  )
}

/* Naslov javljanja, desno koliko minut sodnik že čaka (od zadnjega javljanja). */
function GlavaJavljanja({ naslov, ob, zamikUre }: { naslov: string; ob: number | null; zamikUre: number }) {
  return (
    <span className="mize__ni-prisel-glava">
      <span className="mize__ni-prisel-naslov">{naslov}</span>
      {ob !== null && (
        <span className="mize__ni-prisel-cas" title="Sodnik čaka že toliko minut">
          {Math.max(0, Math.floor((Date.now() + zamikUre - ob) / 60000))}′
        </span>
      )}
    </span>
  )
}

/* ---------- igralec ni prišel (V84) ---------- */

/* Pod mizo: sodnik je javil, da igralec ni prišel. Prvič (ali po ponovnem klicu) naj ga
   organizator pokliče in sodnik čaka; ko ga tudi po klicu ni, organizator odloči tukaj:
   pokliče ga še enkrat ali vpiše tekmo brez boja (zmaga nasprotnik). Ekipne tekme tu
   ni: tam »ni prišel« uredi organizator v zapisniku srečanja. */
function NiPriselNaMizi({ t, zamikUre, onOdloci }: {
  t: TekmaMizeDto
  zamikUre: number
  onOdloci: (odlocitev: 'KLIC' | 'BREZ_BOJA') => Promise<unknown>
}) {
  const [potrdi, nastaviPotrdi] = useState(false)
  const [tece, nastaviTece] = useState(false)
  const p = t.potek
  if (!p?.niPrisel || t.ekipno) return null
  const s = p.niPrisel
  const ime = priimekTekme(t, s)
  const nasprotnik = priimekTekme(t, s === 1 ? 2 : 1)
  const odlocitev = cakaOdlocitev(p, t.ponovniKlici)
  const glava = (naslov: string) => <GlavaJavljanja naslov={naslov} ob={p.niPriselOb ?? null} zamikUre={zamikUre} />

  const odloci = (o: 'KLIC' | 'BREZ_BOJA') => {
    nastaviTece(true)
    void onOdloci(o).finally(() => {
      nastaviTece(false)
      nastaviPotrdi(false)
    })
  }

  if (!odlocitev) {
    return (
      <div className="mize__ni-prisel" role="status">
        {glava(`${ime} ni prišel`)}
        <span className="mize__ni-prisel-besedilo">
          {javljenNiPrisel(p) > 1 ? 'Poklican je še enkrat. Sodnik čaka.' : 'Pokliči ga še enkrat. Sodnik čaka.'}
        </span>
      </div>
    )
  }
  return (
    <div className="mize__ni-prisel mize__ni-prisel--odlocitev" role="alert">
      {glava(`${ime} ni prišel niti po klicu`)}
      {potrdi ? (
        <>
          <span className="mize__ni-prisel-besedilo">Zmaga {nasprotnik} brez boja? Izid velja takoj, miza se sprosti.</span>
          <span className="mize__ni-prisel-gumbi">
            <button type="button" className="gumb gumb--majhen gumb--nevaren" disabled={tece}
              onClick={() => odloci('BREZ_BOJA')}>
              Da, brez boja
            </button>
            <button type="button" className="gumb gumb--majhen" disabled={tece} onClick={() => nastaviPotrdi(false)}>
              Ne
            </button>
          </span>
        </>
      ) : (
        <>
          <span className="mize__ni-prisel-besedilo">Pokliči ga še enkrat ali vpiši tekmo brez boja (zmaga {nasprotnik}).</span>
          <span className="mize__ni-prisel-gumbi">
            <button type="button" className="gumb gumb--majhen" disabled={tece} onClick={() => odloci('KLIC')}>
              Pokliči še enkrat
            </button>
            <button type="button" className="gumb gumb--majhen gumb--nevaren" disabled={tece}
              onClick={() => nastaviPotrdi(true)}>
              Brez boja
            </button>
          </span>
        </>
      )}
    </div>
  )
}

/* ---------- okno naprav ---------- */

/* Mize turnirja ali ligaškega večera (V91): katere so in kako se naprava poveže, pove
   stran. oznaka = napis namesto številke (»1 + 2« pri ligi), navodila = desni stolpec. */
export function OknoNaprav({
  mize,
  casStreznika,
  novaKoda: zahtevajKodo,
  odklopi: odklopiNapravo,
  zacetnaMiza,
  naslov: naslovOkna = 'Naprave na mizah',
  navodila,
  onSpremenjeno,
  onZapri,
}: {
  mize: { stevilka: number; naprava: NapravaMizeDto | null; oznaka?: string }[]
  casStreznika: string
  novaKoda: (miza: number) => Promise<NapravaKodaDto>
  odklopi: (miza: number) => Promise<unknown>
  /* miza, katere kodo okno pokaže takoj (gumb »Poveži tablico« ob paru miz) */
  zacetnaMiza?: number
  naslov?: string
  navodila?: ReactNode
  onSpremenjeno: () => void
  onZapri: () => void
}) {
  const [koda, nastaviKodo] = useState<NapravaKodaDto | null>(null)
  const [napaka, nastaviNapako] = useState<string | null>(null)

  const novaKoda = useMutation({
    mutationFn: zahtevajKodo,
    onSuccess: (k) => {
      nastaviKodo(k)
      nastaviNapako(null)
      onSpremenjeno()
    },
    onError: (e) => nastaviNapako(opisNapake(e)),
  })
  const odklopi = useMutation({
    mutationFn: odklopiNapravo,
    onSuccess: (_, miza) => {
      if (koda?.miza === miza) nastaviKodo(null)
      onSpremenjeno()
    },
    onError: (e) => nastaviNapako(opisNapake(e)),
  })

  const pokaziZacetno = novaKoda.mutate
  useEffect(() => {
    if (zacetnaMiza !== undefined) pokaziZacetno(zacetnaMiza)
  }, [zacetnaMiza, pokaziZacetno])

  /* Ko se naprava s kodo poveže, okno pokaže naslednjo mizo brez naprave. */
  const mizaKode = koda ? mize.find((m) => m.stevilka === koda.miza) : undefined
  const povezana = koda && napravaAktivna(mizaKode) && mizaKode?.naprava?.kodaVeljaDo === null
  const naslov = koda ? `${window.location.origin}/n/${koda.koda}` : null
  const qr = naslov ? potQr(naslov, false) : null
  const brez = mize.filter((m) => !napravaAktivna(m)).length
  /* Ligaški večer: ena tablica na dve mizi, oznaka »3 + 4« potrebuje širši stolpec. */
  const jePar = mize.some((m) => m.oznaka?.includes('+'))
  /* Strežnik teče v UTC: uro izpiši iz milisekund (veljaDo bi brskalnik prebral kot
     slovenski čas in pokazal uro prej). */
  const veljaDo = koda
    ? new Date(koda.veljaDoMs).toLocaleTimeString('sl-SI', { hour: '2-digit', minute: '2-digit' })
    : null

  return (
    <ModalnoOkno naslov={naslovOkna} siroko razred="modal--naprave" onZapri={onZapri}>
      <div className="mize-naprave">
        <div className="mize-naprave__glavno">
          {koda && qr && (
            <div className="mize-naprave__koda" aria-live="polite">
              <svg className="mize-naprave__qr" viewBox={`-2 -2 ${qr.velikost + 4} ${qr.velikost + 4}`}
                role="img" aria-label={`Koda QR za mizo ${koda.miza}`}>
                <rect x={-2} y={-2} width={qr.velikost + 4} height={qr.velikost + 4} fill="#fff" />
                <path d={qr.pot} fill="#000" />
              </svg>
              <div className="mize-naprave__koda-besedilo">
                <span className="mize-naprave__nad">{mizaKode?.oznaka ? `Mizi ${mizaKode.oznaka}` : `Miza ${koda.miza}`}</span>
                {povezana ? (
                  <p className="mize-naprave__povezano">Naprava je povezana.</p>
                ) : (
                  <>
                    <p>Na tablici odpri kamero in slikaj kodo. Ali v brskalniku odpri</p>
                    <p className="mize-naprave__naslov">{window.location.host}/naprava</p>
                    <p>in vpiši kodo</p>
                    <p className="mize-naprave__vpis">{koda.koda.slice(0, 4)}-{koda.koda.slice(4)}</p>
                    <p className="mize-naprave__drobno">Velja do {veljaDo} in samo enkrat.</p>
                  </>
                )}
              </div>
            </div>
          )}
          {napaka && <p className="obvestilo obvestilo--opozorilo">{napaka}</p>}
          <p className="mize-naprave__povzetek">
            {brez === 0 ? 'Vse mize imajo napravo' : `Brez naprave: ${brez} od ${mize.length} miz`}
          </p>
          <ul className="mize-naprave__seznam">
            {mize.map((m) => {
              const s = stanjeNaprave(m.naprava, casStreznika)
              const aktivna = napravaAktivna(m)
              return (
                <li key={m.stevilka} className={`mize-naprave__vrstica mize-naprave__vrstica--${s.razred}`
                  + (jePar ? ' mize-naprave__vrstica--par' : '')}>
                  <span className="mize-naprave__miza">{m.oznaka ?? m.stevilka}</span>
                  <span className="mize-naprave__stanje">
                    {s.besedilo}
                    {aktivna && m.naprava?.opis && <span className="mize-naprave__opis"> · {m.naprava.opis}</span>}
                    {aktivna && m.naprava && <BaterijaNaprave n={m.naprava} casStreznika={casStreznika} />}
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
        </div>

        <aside className="mize-naprave__navodila" aria-label="Kako delujejo naprave na mizah">
          {navodila ?? (
          <section className="mize-naprave__sklop">
            <h3 className="mize-naprave__sklop-naslov">Kako deluje</h3>
            <ol className="mize-naprave__koraki">
              <li>
                <strong>Poveži</strong> tablico ali telefon sodnika z mizo: <em>Poveži napravo</em>, nato na napravi
                slikaj kodo QR.
              </li>
              <li>
                <strong>Pokliči</strong> tekmo na mizo kot doslej. Pokaže se na napravi te mize; miza brez naprave
                dobi listek.
              </li>
              <li>
                <strong>Izid velja takoj</strong>, ko sodnik konča tekmo, in miza se sprosti sama.
              </li>
            </ol>
          </section>
          )}
          <section className="mize-naprave__sklop">
            <h3 className="mize-naprave__sklop-naslov">Priprava tablice · enkrat</h3>
            <ol className="mize-naprave__koraki">
              <li>Na povezani tablici tapni <em>Priprava tablice</em> (spodaj na zaslonu čakanja).</li>
              <li>Namesti aplikacijo <em>Turnirko sodnik</em>.</li>
              <li>Tablico pripni s PIN-om. Tako sodnik po pomoti ne more zapreti Turnirka.</li>
              <li>
                Sodnik naj pred prvo tekmo tapne <em>Preizkusi sojenje</em> in odsodi izmišljeno
                tekmo. Nič se ne vpiše.
              </li>
            </ol>
          </section>
          <p className="mize-naprave__opomba">
            Če sodnik vseeno zapusti Turnirko, je miza tukaj in na tlorisu rdeča:
            <span className="mize-naprave__primer">Turnirko ni na zaslonu</span>
          </p>
        </aside>
      </div>
    </ModalnoOkno>
  )
}
