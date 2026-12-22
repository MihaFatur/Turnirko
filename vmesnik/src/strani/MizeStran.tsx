/* Stran »Mize« (/turnirji/:id/mize; M1, M2; docs/pravila/mize.md): organizator na
   prenosniku na pultu kliče tekme na mize. Igralce pokliče na glas, aplikacija klic samo
   zabeleži (odločitev lastnika, 23. 11. 2026).

   Prenova »tloris dvorane« (24. 11. 2026, design_handoff_mize_tloris): mize so narisane kot
   tloris dvorane, tekmo povlečeš z vrste na prosto mizo (ali s klikom v oknu klica), klik na
   zasedeno mizo odpre izid, »Uredi dvorano« izklaplja, dodaja in odstranjuje mize, »Zaslon
   za igralce« je ločena stran za TV v dvorani (MizeZaslonStran).

   Kaj je prosto in v kakšnem vrstnem redu, odloči strežnik (PredlogTekem); stran se osveži
   vsake 4 s (med vlečenjem ne); ob sprostitvi mize zazveni gong, ob opozorilu naprave
   (»ni prišel«, 3. rdeči karton) kratek dvojni pisk. Izid se vpiše v istem
   oknu kot drugod (VnosRezultataOkno), vpis pa mizo sprosti sam. Vsak klic, premik in
   »Pokliči vse« se konča s sporočilom z razveljavitvijo (6 s). Telefon ima pomanjšan tloris
   (tapneš mizo, nato tekmo). */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import type {
  KandidatMizeDto,
  MizaDto,
  MizeTurnirjaDto,
  NastavitveMizVnos,
  OsebaMizeDto,
  TekmaMizeDto,
} from '../api/tipi'
import { mizeApi } from '../api/zahteve'
import { GlavaDejanja, useNazaj } from '../komponente/GlavaTelefona'
import { MeniDejanj } from '../komponente/MeniDejanj'
import {
  CrnaVrstica,
  GlavaMize,
  SporociloZRazveljavitvijo,
  Tloris,
  VrstaTekem,
  oznakaListkov,
  type DejanjaTloris,
  type KategorijaListkov,
  type SporociloMize,
} from '../komponente/MizeTloris'
import { MaliTloris, NaslovTelefon, PodrobnostiMize, VrstaTelefon } from '../komponente/MizeTelefon'
import { OknoIzida, OknoKlica, PrviZagon, type Klic, type PotrditevKlica } from '../komponente/MizeOkna'
import { ProstiZaSojenje } from '../komponente/MizeProsti'
import { OknoSkupnihMiz } from '../komponente/MizeSkupne'
import { OknoNaprav, type ZelenoObvestilo } from '../komponente/MizeNaprave'
import { useTiskListkov } from '../komponente/MizeListekTisk'
import { NapakaPoizvedbe } from '../komponente/NapakaPoizvedbe'
import { PotrditvenoOkno } from '../komponente/PotrditvenoOkno'
import { SporociloNapake } from '../komponente/SporociloNapake'
import { VnosRezultataOkno } from '../komponente/VnosRezultataOkno'
import {
  PRESKOK_MS,
  drugaMizaEkipnega,
  imenaTekme,
  kratkoImenaTekme,
  najdljeIgra,
  oznakaMize,
  privzetiSodnik,
  novaOpozorila,
  priimkiTekme,
  preklicaniKlici,
  prisliIgralci,
  prosteMize,
  prviPredlogi,
  razlogiZasedenosti,
  sOznakamiKategorij,
  sprosceneMize,
  uraIzCasa,
  veljavniPreskoki,
  type Vlecem,
} from '../pomozno/mize'
import { useNaslovStrani } from '../pomozno/naslovStrani'
import { useTelefon } from '../pomozno/telefon'

/* Osvežitev, dokler je stran vidna (skrit zavihek ne sprašuje). */
const OSVEZITEV_MS = 4000
/* Kako dolgo je sproščena miza poudarjena. */
const POUDAREK_MS = 30_000
/* Kako dolgo stoji sporočilo z razveljavitvijo. */
const SPOROCILO_MS = 6000
/* Kako dolgo stoji zeleno obvestilo pod mizo: »X je prišel« (lastnik 14. 12. 2026: kratko),
   »Ni treba k mizi« ob preklicu klica organizatorja (22. 12. 2026). */
const ZELENO_MS = 10_000
const KLJUC_PISKA = 'turnirko-mize-pisk'
const KLJUC_PRESKOKOV = 'turnirko-mize-preskoki'

/* Poklic kandidata na mizo z vlečenjem, klikom na telefonu ali »Pokliči vse«. */
interface KlicKandidata {
  kandidat: KandidatMizeDto
  miza: number
}

export function MizeStran() {
  const { id } = useParams()
  const idTurnirja = Number(id)
  const odjemalec = useQueryClient()
  const jeTelefon = useTelefon()
  useNaslovStrani('Mize')
  useNazaj(`/turnirji/${idTurnirja}`, 'Turnir')

  const [vlecem, nastaviVlecem] = useState<Vlecem>(null)
  const [nadMizo, nastaviNadMizo] = useState<number | null>(null)
  const [urejanje, nastaviUrejanje] = useState(false)
  const [sporocilo, nastaviSporocilo] = useState<SporociloMize | null>(null)
  const [klic, nastaviKlic] = useState<Klic | null>(null)
  const [vnosIzida, nastaviVnosIzida] = useState<TekmaMizeDto | null>(null)
  const [polniVnos, nastaviPolniVnos] = useState<{ tekma: TekmaMizeDto; prvi: number; drugi: number } | null>(null)
  const [preklic, nastaviPreklic] = useState<TekmaMizeDto | null>(null)
  const [vseKartice, nastaviVseKartice] = useState(false)
  const [izbranaMiza, nastaviIzbranoMizo] = useState<number | null>(null)
  const [skupneOkno, nastaviSkupneOkno] = useState(false)
  const [napraveOkno, nastaviNapraveOkno] = useState(false)
  /* Igralec iz okenca »Prosti za sojenje«, ki čaka na izbiro mize. */
  const [izbranSodnik, nastaviIzbranegaSodnika] = useState<OsebaMizeDto | null>(null)
  const [preskoki, nastaviPreskoke] = useState(beriPreskoke)
  const [zagonStevilo, nastaviZagonStevilo] = useState(20)
  const [zagonPorazenec, nastaviZagonPorazenca] = useState(true)
  const koracnikZagona = useRef<HTMLButtonElement>(null)

  const kljuc = ['turnir', idTurnirja, 'mize']

  /* Ročni vrstni red vrste (cela vrsta, kot jo vidi organizator; prazen = samodejni). */
  const vrstniRed = useMutation({
    mutationFn: ({ red }: { red: number[]; sporocilo: SporociloMize }) => mizeApi.vrstniRed(idTurnirja, red),
    onSuccess: (_, { sporocilo }) => sporoci(sporocilo),
    onSettled: () => osvezi(),
  })

  const pregled = useQuery({
    queryKey: kljuc,
    queryFn: () => mizeApi.pregled(idTurnirja),
    /* Enako imenovane kategorije turnirjev s skupnimi mizami dobijo ime turnirja (V78). */
    select: sOznakamiKategorij,
    /* Med vlečenjem in med shranjevanjem vrstnega reda strežnik ne sprašuje: osvežitev bi
       zamenjala elemente pod kazalcem oziroma za hip vrnila stari vrstni red. */
    refetchInterval: vlecem || vrstniRed.isPending ? false : OSVEZITEV_MS,
  })

  /* Kategorije v teku za gumb »Listki za tiskanje« (stran Listki je po kategoriji): vseh
     turnirjev s skupnimi mizami, v vrstnem redu kola (V78). */
  const skupne = pregled.data?.skupne
  const povezane = (skupne?.turnirji.length ?? 0) > 1
  const kategorijeListkov: KategorijaListkov[] = (skupne?.kategorije ?? [])
    .filter((k) => k.status === 'V_TEKU')
    .map((k) => ({ id: k.idDogodka, ime: povezane ? `${k.ime} · ${k.imeTurnirja}` : k.ime, ekipno: k.ekipno }))
  /* En tisk za vse kategorije (posamične; ekipne imajo zapisnike), ko jih je vsaj dvoje. */
  const skupniTisk = kategorijeListkov.filter((k) => !k.ekipno).length > 1
    ? `/turnirji/${idTurnirja}/listki`
    : undefined

  const tisk = useTiskListkov(pregled.data?.imeTurnirja ?? '')

  const osvezi = useCallback(() => {
    void odjemalec.invalidateQueries({ queryKey: ['turnir', idTurnirja] })
    void odjemalec.invalidateQueries({ queryKey: ['dogodek'] })
  }, [odjemalec, idTurnirja])

  /* Sporočilo z razveljavitvijo izgine po 6 s; novo nadomesti staro. */
  const casovnikSporocila = useRef<number | undefined>(undefined)
  const sporoci = useCallback((s: SporociloMize) => {
    window.clearTimeout(casovnikSporocila.current)
    nastaviSporocilo(s)
    casovnikSporocila.current = window.setTimeout(() => nastaviSporocilo(null), SPOROCILO_MS)
  }, [])
  useEffect(() => () => window.clearTimeout(casovnikSporocila.current), [])

  /* Sproščene mize: gong in poudarek; novo opozorilo naprave (»ni prišel«, 3. rdeči):
     dvojni pisk (lastnik 13. 12. 2026: zvoka se morata razlikovati). Igralec, javljen kot
     »ni prišel«, je vendarle prišel: zeleno obvestilo pod mizo in isti dvojni pisk
     (lastnik 14. 12. 2026). Enako klic organizatorja: rdeče ob klicu, zeleno ob preklicu
     (lastnik 22. 12. 2026). Primerjava s prejšnjo osvežitvijo, zato stran ne zvoni, ko
     se odpre. Gong sledi tudi organizatorjevemu vnosu izida: pove, da je miza prosta, ne
     kdo jo je sprostil. */
  const [pisk, nastaviPisk] = useState(() => beriPisk())
  const zvoki = useZvokiMiz()
  const prejsnje = useRef<MizaDto[] | undefined>(undefined)
  const [poudarjene, nastaviPoudarjene] = useState<Map<number, number>>(new Map())
  const [zelena, nastaviZelena] = useState<Map<number, ZelenoObvestilo & { do: number }>>(new Map())
  useEffect(() => {
    const zdaj = pregled.data?.mize
    if (!zdaj) return
    const sproscene = sprosceneMize(prejsnje.current, zdaj)
    const opozorila = novaOpozorila(prejsnje.current, zdaj)
    const novaZelena: ZelenoObvestilo[] = [
      ...prisliIgralci(prejsnje.current, zdaj)
        .map(([miza, priimek]) => ({ miza, naslov: `${priimek} je prišel`, besedilo: null })),
      ...preklicaniKlici(prejsnje.current, zdaj)
        .map((miza) => ({ miza, naslov: `Ni treba k mizi ${miza}`, besedilo: 'Sodnik je klic preklical.' })),
    ]
    prejsnje.current = zdaj
    const piskaj = opozorila.length > 0 || novaZelena.length > 0
    if (pisk && piskaj) zvoki.pisk()
    if (novaZelena.length > 0) {
      const do_ = Date.now() + ZELENO_MS
      nastaviZelena((p) => {
        const nov = new Map(p)
        novaZelena.forEach((z) => nov.set(z.miza, { ...z, do: do_ }))
        return nov
      })
    }
    if (sproscene.length === 0) return
    // gong za piskom, da se zvoka ne prekrijeta
    if (pisk) zvoki.gong(piskaj ? 0.8 : 0)
    const do_ = Date.now() + POUDAREK_MS
    nastaviPoudarjene((p) => {
      const nov = new Map(p)
      sproscene.forEach((st) => nov.set(st, do_))
      return nov
    })
  }, [pregled.data, pisk, zvoki])
  useEffect(() => {
    if (poudarjene.size === 0) return
    const casovnik = window.setTimeout(() => {
      const zdaj = Date.now()
      nastaviPoudarjene((p) => new Map([...p].filter(([, doKdaj]) => doKdaj > zdaj)))
    }, 2000)
    return () => window.clearTimeout(casovnik)
  }, [poudarjene])
  const poudarjeneMize = useMemo(() => new Set(poudarjene.keys()), [poudarjene])
  useEffect(() => {
    if (zelena.size === 0) return
    const prvi = Math.min(...[...zelena.values()].map((x) => x.do))
    const casovnik = window.setTimeout(() => {
      const zdaj = Date.now()
      nastaviZelena((p) => new Map([...p].filter(([, x]) => x.do > zdaj)))
    }, Math.max(0, prvi - Date.now()) + 50)
    return () => window.clearTimeout(casovnik)
  }, [zelena])

  /* ---------- nastavitve dvorane ---------- */

  /* Vsaka sprememba bere stanje strežnika znova: dva hitra klika (izklop 3, izklop 7) ne
     smeta prepisati drug drugega z zastarelim seznamom izklopljenih miz. */
  const nastavi = useMutation({
    mutationFn: async (sprememba: (sveze: NastavitveMizVnos) => Partial<NastavitveMizVnos>) => {
      const sveze = await mizeApi.pregled(idTurnirja)
      const trenutne: NastavitveMizVnos = {
        steviloMiz: sveze.steviloMiz,
        izklopljeneMize: sveze.izklopljeneMize,
        porazenecSodi: sveze.porazenecSodi,
        pocitekMin: sveze.pocitekMin,
        napraveNaMizah: sveze.napraveNaMizah,
      }
      await mizeApi.nastavi(idTurnirja, { ...trenutne, ...sprememba(trenutne) })
    },
    onSuccess: osvezi,
  })

  /* Igralca ni niti po ponovnem klicu (naprave na mizah, V84): organizator ga pokliče še
     enkrat (naprava spet čaka na igralca) ali vpiše tekmo brez boja (miza se sprosti). */
  const niPrisel = useMutation({
    mutationFn: ({ t, odlocitev }: { t: TekmaMizeDto; odlocitev: 'KLIC' | 'BREZ_BOJA' }) =>
      mizeApi.niPrisel(idTurnirja, t.miza ?? 0, t.tekma.id, odlocitev),
    onSuccess: (_, { t, odlocitev }) => {
      osvezi()
      const [a, b] = priimkiTekme(t)
      const manjka = t.potek?.niPrisel === 1 ? a : b
      sporoci({
        besedilo: odlocitev === 'KLIC'
          ? `Miza ${t.miza}: ${manjka}, pokliči ga še enkrat · sodnik čaka`
          : `${manjka === a ? b : a} zmaga brez boja · miza ${t.miza} je prosta`,
      })
    },
  })

  /* ---------- klic, premik, preklic ---------- */

  const preklicKlica = useMutation({
    mutationFn: (t: TekmaMizeDto) => mizeApi.preklici(t.tekma.id),
    onSuccess: (_, t) => {
      osvezi()
      sporoci({ besedilo: `Klic preklican · ${kratkoImenaTekme(t)} je spet na vrsti` })
    },
  })

  /* Jedro vsakega klica: strežnik, sporočilo z razveljavitvijo in listek. Okno klica ga
     kliče samo (napako pokaže v oknu), vlečenje in telefon prek mutacije spodaj. */
  const izvediKlic = async (v: PotrditevKlica, kandidat?: KandidatMizeDto) => {
    const t = v.tekma
    const idSodnika = v.sodnik?.id ?? null
    await mizeApi.poklici(t.tekma.id, { miza: v.miza, miza2: v.miza2, idSodnika })
    osvezi()
    if (v.sprememba) {
      sporoci({ besedilo: `${kratkoImenaTekme(t)}: klic spremenjen` })
      return
    }
    const opozorilo = kandidat?.zaseden ? ` · pozor, ${razlogiZasedenosti(kandidat)[0] ?? 'igralec je zaseden'}` : ''
    sporoci({
      besedilo:
        `Miza ${oznakaMize({ miza: v.miza, miza2: v.miza2 })}: ${kratkoImenaTekme(t)} poklicana` +
        (v.tisk ? ' · listek v tisku' : '') +
        opozorilo,
      razveljavi: () => {
        void mizeApi.preklici(t.tekma.id).then(osvezi)
      },
    })
    if (v.tisk) {
      void tisk.natisni([{ idDogodka: t.idDogodka, idTekme: t.tekma.id, miza: v.miza, imeTurnirja: t.imeTurnirja }]).catch(() => {
        sporoci({ besedilo: 'Listka ni bilo mogoče pripraviti. Natisneš ga lahko na strani Listki.' })
      })
    }
  }

  const klicKandidata = useMutation({
    mutationFn: ({ kandidat, miza }: KlicKandidata) => {
      const podatki = pregled.data!
      const t = kandidat.tekma
      return izvediKlic(
        {
          tekma: t,
          miza,
          miza2: t.ekipno ? drugaMizaEkipnega(prosteMize(podatki.mize), miza) : null,
          sodnik: privzetiSodnik(podatki.mize.find((m) => m.stevilka === miza), t),
          /* Listki so natisnjeni vnaprej (lastnik 24. 11. 2026: tisk ob klicu ni privzet);
             listek z vpisano mizo natisne samo kljukica v oknu klica. */
          tisk: false,
          sprememba: false,
        },
        kandidat,
      )
    },
  })

  /* Tekma z mize na drugo prosto mizo: čas igre teče naprej, sodnik ostane. */
  const premik = useMutation({
    mutationFn: async ({ tekma: t, nova }: { tekma: TekmaMizeDto; nova: number }) => {
      const stara = t.miza!
      const idSodnika = t.sodnik?.id ?? null
      await mizeApi.poklici(t.tekma.id, { miza: nova, miza2: t.miza2, idSodnika })
      osvezi()
      sporoci({
        besedilo: `${kratkoImenaTekme(t)}: z mize ${stara} na mizo ${nova}`,
        razveljavi: () => {
          void mizeApi.poklici(t.tekma.id, { miza: stara, miza2: t.miza2, idSodnika }).then(osvezi)
        },
      })
    },
  })

  /* ---------- prosti za sojenje ---------- */

  /* Preskočen igralec 30 minut ni v okencu (preskocen = false: razveljavitev). */
  const preskoci = useCallback((idOsebe: number, preskocen = true) => {
    nastaviPreskoke((p) => {
      const nov = veljavniPreskoki(p, Date.now())
      if (preskocen) nov[idOsebe] = Date.now() + PRESKOK_MS
      else delete nov[idOsebe]
      zapisiPreskoke(nov)
      return nov
    })
  }, [])

  /* Sodnik, ki ga je organizator zamenjal, noče ali ne more soditi: okence ga ne sme takoj
     ponuditi, čeprav je zdaj prost. */
  const preskociZamenjanega = (prej: OsebaMizeDto | null | undefined, nov: OsebaMizeDto | null, t: TekmaMizeDto) => {
    if (prej && prej.id !== nov?.id && !t.osebe.includes(prej.id)) preskoci(prej.id)
  }

  /* Nov sodnik tekme, ki se že igra: miza in čas igre ostaneta. */
  const zamenjavaSodnika = useMutation({
    mutationFn: async ({ t, sodnik }: { t: TekmaMizeDto; sodnik: OsebaMizeDto }) => {
      const vnos = { miza: t.miza!, miza2: t.miza2 }
      const prej = t.sodnik
      await mizeApi.poklici(t.tekma.id, { ...vnos, idSodnika: sodnik.id })
      osvezi()
      preskociZamenjanega(prej, sodnik, t)
      sporoci({
        besedilo: `Miza ${oznakaMize(t)}: sodi ${sodnik.ime}` + (prej ? ` namesto ${prej.ime}` : ''),
        razveljavi: () => {
          if (prej) preskoci(prej.id, false)
          void mizeApi.poklici(t.tekma.id, { ...vnos, idSodnika: prej?.id ?? null }).then(osvezi)
        },
      })
    },
  })

  useEffect(() => {
    if (!izbranSodnik) return
    const obTipki = (d: globalThis.KeyboardEvent) => {
      if (d.key === 'Escape') nastaviIzbranegaSodnika(null)
    }
    window.addEventListener('keydown', obTipki)
    return () => window.removeEventListener('keydown', obTipki)
  }, [izbranSodnik])

  /* »Pokliči vse predloge«: zaporedni klici prvih predlogov prostih miz (vsak svoja
     preverba na strežniku); ob prvi napaki se ustavi in jo pokaže. Pred klici se stanje
     prebere znova: pokliče se samo par, ki je še vedno prvi predlog svoje mize (medtem je
     lahko drug organizator koga poklical drugam). Nič se ne tiska (lastnik 24. 11. 2026). */
  const klicVseh = useMutation({
    mutationFn: async (potrjeni: [MizaDto, KandidatMizeDto][]) => {
      const sveze = await mizeApi.pregled(idTurnirja)
      const pari = prviPredlogi(sveze.mize, sveze.kandidati).filter(([m, k]) =>
        potrjeni.some(([pm, pk]) => pm.stevilka === m.stevilka && pk.tekma.tekma.id === k.tekma.tekma.id))
      /* Druga miza ekipnega srečanja ne sme vzeti mize, ki jo čaka drug predlog. */
      const prosta = new Set(prosteMize(sveze.mize))
      const cakajoce = new Set(pari.map(([m]) => m.stevilka))
      const poklicani: { tekma: TekmaMizeDto; miza: number }[] = []
      try {
        for (const [miza, k] of pari) {
          const miza2 = k.tekma.ekipno
            ? drugaMizaEkipnega([...prosta].filter((st) => st === miza.stevilka || !cakajoce.has(st)), miza.stevilka)
            : null
          await mizeApi.poklici(k.tekma.tekma.id, {
            miza: miza.stevilka,
            miza2,
            idSodnika: privzetiSodnik(miza, k.tekma)?.id ?? null,
          })
          prosta.delete(miza.stevilka)
          if (miza2 !== null) prosta.delete(miza2)
          poklicani.push({ tekma: k.tekma, miza: miza.stevilka })
        }
      } finally {
        osvezi()
      }
      return poklicani
    },
    onSuccess: (poklicani) => {
      sporoci({
        besedilo: `Poklicanih ${poklicani.length} tekem`,
        razveljavi: () => {
          void Promise.all(poklicani.map((p) => mizeApi.preklici(p.tekma.tekma.id))).then(osvezi)
        },
      })
    },
  })

  if (pregled.isPending) return <p className="obvestilo">Nalaganje …</p>
  if (!pregled.data) return <NapakaPoizvedbe poizvedba={pregled} kaj="miz" />
  const podatki = pregled.data
  const nastavljene = podatki.steviloMiz !== null
  const kandidatPoId = new Map(podatki.kandidati.map((k) => [k.tekma.tekma.id, k]))
  const mizaPo = (st: number | null) => podatki.mize.find((m) => m.stevilka === st)
  const proste = prosteMize(podatki.mize)
  const vIgri = podatki.mize.filter((m) => m.tekma !== null).length
  const pari = prviPredlogi(podatki.mize, podatki.kandidati)
  const predlogi = new Map(pari.map(([m, k]) => [m.stevilka, k]))
  const predlagane = new Map(pari.map(([m, k]) => [k.tekma.tekma.id, m.stevilka]))
  const najdlje = najdljeIgra(podatki.mize, podatki.casStreznika)
  const najdljeBesedilo = najdlje
    ? `Najdlje igra miza ${najdlje.oznaka} (${najdlje.minute} min)`
    : ''
  const kazalniki = nastavljene ? { proste: proste.length, vIgri, naVrsti: podatki.kandidati.length } : undefined

  const vlecemTekmo = vlecem !== null && vlecem.tip !== 's'
  const preskoceni = veljavniPreskoki(preskoki, Date.now())
  const prosti = podatki.prostiSodniki.filter((p) => !(p.oseba.id in preskoceni))

  /* ---------- dejanja ---------- */

  const odpriKlic = (k: KandidatMizeDto, miza: number | null) => {
    const m = miza ?? k.tekma.miza ?? proste[0] ?? null
    if (m === null) {
      sporoci({ besedilo: 'Ni proste mize.' })
      return
    }
    nastaviKlic({ tekma: k.tekma, miza: m, sprememba: false })
  }

  /* Prosti igralec sodi na mizi: tekma v igri dobi novega sodnika takoj (z razveljavitvijo),
     na prosti mizi se odpre klic predlagane tekme z njim kot sodnikom. */
  const dolociSodnika = (oseba: OsebaMizeDto, miza: number) => {
    nastaviIzbranegaSodnika(null)
    const t = mizaPo(miza)?.tekma
    const predlog = predlogi.get(miza)
    if (t) zamenjavaSodnika.mutate({ t, sodnik: oseba })
    else if (predlog) nastaviKlic({ tekma: predlog.tekma, miza, sprememba: false, sodnik: oseba })
  }

  const spusti = (miza: number) => {
    const v = vlecem
    nastaviVlecem(null)
    nastaviNadMizo(null)
    if (!v) return
    if (v.tip === 's') {
      dolociSodnika(v.oseba, miza)
    } else if (v.tip === 'k') {
      const k = kandidatPoId.get(v.id)
      if (k) klicKandidata.mutate({ kandidat: k, miza })
    } else if (v.miza !== miza) {
      const t = mizaPo(v.miza)?.tekma
      if (t) premik.mutate({ tekma: t, nova: miza })
    }
  }

  const dejanja: DejanjaTloris = {
    poklici: odpriKlic,
    izid: nastaviVnosIzida,
    preklopiMizo: (miza, izklopi) => {
      if (nastavi.isPending) return
      nastavi.mutate((s) => ({
        izklopljeneMize: izklopi ? [...s.izklopljeneMize, miza] : s.izklopljeneMize.filter((m) => m !== miza),
      }))
    },
    zacniVlecenje: nastaviVlecem,
    konecVlecenja: () => {
      nastaviVlecem(null)
      nastaviNadMizo(null)
    },
    nadMizo: nastaviNadMizo,
    spusti,
    dolociSodnika,
    niPrisel: (t, odlocitev) => niPrisel.mutateAsync({ t, odlocitev }).catch(() => undefined),
  }

  const dodajMizo = () => {
    if (nastavi.isPending) return
    nastavi.mutate((s) => ({ steviloMiz: Math.min(99, (s.steviloMiz ?? 0) + 1) }))
  }
  const odstraniZadnjo = () => {
    if (nastavi.isPending) return
    const zadnja = podatki.mize[podatki.mize.length - 1]
    if (!zadnja || podatki.mize.length <= 1) {
      sporoci({ besedilo: 'Vsaj ena miza mora ostati.' })
    } else if (zadnja.tekma) {
      sporoci({ besedilo: 'Na zadnji mizi se igra – ne moreš je odstraniti' })
    } else {
      const n = podatki.mize.length - 1
      nastavi.mutate((s) => ({ steviloMiz: n, izklopljeneMize: s.izklopljeneMize.filter((m) => m <= n) }))
    }
  }

  const urejanjeDvorane = urejanje
    ? {
        porazenecSodi: podatki.porazenecSodi,
        pocitekMin: podatki.pocitekMin,
        napraveNaMizah: podatki.napraveNaMizah,
        naNaprave: (v: boolean) => nastavi.mutate(() => ({ napraveNaMizah: v })),
        pisk,
        zasedeno: nastavi.isPending,
        naPorazenec: (v: boolean) => nastavi.mutate(() => ({ porazenecSodi: v })),
        naPocitek: (m: number) => nastavi.mutate(() => ({ pocitekMin: Math.max(0, Math.min(30, m)) })),
        naPisk: (v: boolean) => {
          nastaviPisk(v)
          zapisiPisk(v)
        },
        odstraniZadnjo,
        naSkupne: () => nastaviSkupneOkno(true),
        konec: () => nastaviUrejanje(false),
      }
    : undefined

  /* V prvem zagonu je »Uredi dvorano« enako postavitvi dvorane: fokus na števec. */
  const uredi = () => {
    nastaviIzbranegaSodnika(null)
    if (!nastavljene) koracnikZagona.current?.focus()
    else nastaviUrejanje(true)
  }
  const pokliciVse = () => klicVseh.mutate(pari)

  /* Ročni vrstni red: vrsta se na zaslonu uredi takoj, strežnik shrani celo vrsto, kot jo
     organizator vidi. Razveljavitev vrne prejšnji red (ali samodejnega, če je bil). */
  const shraniVrsto = (red: number[], besedilo: string) => {
    const prej = podatki.rocniVrstniRed ? podatki.kandidati.map((k) => k.tekma.tekma.id) : []
    void odjemalec.cancelQueries({ queryKey: kljuc })
    if (red.length > 0) {
      odjemalec.setQueryData<MizeTurnirjaDto>(kljuc, (p) => {
        if (!p) return p
        const po = new Map(p.kandidati.map((k) => [k.tekma.tekma.id, k]))
        return { ...p, rocniVrstniRed: true, kandidati: red.flatMap((id) => (po.has(id) ? [po.get(id)!] : [])) }
      })
    }
    vrstniRed.mutate({
      red,
      sporocilo: {
        besedilo,
        razveljavi: () => {
          void mizeApi.vrstniRed(idTurnirja, prej).then(osvezi)
        },
      },
    })
  }

  const premakniVVrsti = (idTekme: number, mesto: number) => {
    const red = podatki.kandidati.map((k) => k.tekma.tekma.id)
    const i = red.indexOf(idTekme)
    if (i < 0 || vrstniRed.isPending) return
    const cilj = mesto > i ? mesto - 1 : mesto
    if (cilj === i) return
    red.splice(i, 1)
    red.splice(cilj, 0, idTekme)
    const t = podatki.kandidati[i].tekma
    shraniVrsto(red, `${kratkoImenaTekme(t)}: ${cilj + 1}. na vrsti`)
  }

  const samodejniRed = () => shraniVrsto([], 'Vrsta je spet v samodejnem vrstnem redu')

  const postavi = () =>
    nastavi.mutate(() => ({ steviloMiz: zagonStevilo, izklopljeneMize: [], porazenecSodi: zagonPorazenec }))

  const napake =
    klicKandidata.error ?? premik.error ?? klicVseh.error ?? nastavi.error ?? preklicKlica.error ?? vrstniRed.error
    ?? zamenjavaSodnika.error
    ?? niPrisel.error

  /* ---------- okna ---------- */

  const okna = (
    <>
      {klic && (
        <OknoKlica
          idTurnirja={idTurnirja}
          podatki={podatki}
          klic={klic}
          kandidat={kandidatPoId.get(klic.tekma.tekma.id)}
          onZapri={() => nastaviKlic(null)}
          onPotrdi={async (v) => {
            const prej = v.sprememba ? v.tekma.sodnik : mizaPo(v.miza)?.cakajociSodnik
            await izvediKlic(v, kandidatPoId.get(v.tekma.tekma.id))
            if (v.sodnik) preskociZamenjanega(prej, v.sodnik, v.tekma)
          }}
        />
      )}

      {vnosIzida && (
        <OknoIzida
          tekma={vnosIzida}
          casStreznika={podatki.casStreznika}
          telefon={jeTelefon}
          onZapri={() => nastaviVnosIzida(null)}
          onShrani={(izbira) => {
            const t = vnosIzida
            const zaZmago = Math.floor(t.tekma.steviloNizov / 2) + 1
            nastaviVnosIzida(null)
            nastaviPolniVnos({
              tekma: t,
              prvi: izbira.zmagovalec === 1 ? zaZmago : izbira.niziPorazenca,
              drugi: izbira.zmagovalec === 2 ? zaZmago : izbira.niziPorazenca,
            })
          }}
          onPreklic={() => {
            nastaviPreklic(vnosIzida)
            nastaviVnosIzida(null)
          }}
          onSodnik={() => {
            nastaviKlic({ tekma: vnosIzida, miza: vnosIzida.miza, sprememba: true })
            nastaviVnosIzida(null)
          }}
        />
      )}

      {polniVnos && (
        <VnosRezultataOkno
          tekma={polniVnos.tekma.tekma}
          zacetniNizi={{ prvi: polniVnos.prvi, drugi: polniVnos.drugi }}
          onZapri={() => nastaviPolniVnos(null)}
          onShranjeno={(rezultat) => {
            const t = polniVnos.tekma
            osvezi()
            sporoci({
              besedilo:
                `Miza ${oznakaMize(t)} je prosta · ${kratkoImenaTekme(t)}` +
                (rezultat ? ` ${rezultat.dobljeniNizi1}:${rezultat.dobljeniNizi2}` : ''),
            })
          }}
        />
      )}

      {preklic && (
        <PotrditvenoOkno
          naslov="Prekliči klic"
          sporocilo={`${imenaTekme(preklic)} gre z mize ${oznakaMize(preklic)} nazaj med pripravljene tekme.`}
          besedaPotrditve="Prekliči klic"
          onPotrdi={() => preklicKlica.mutate(preklic)}
          onZapri={() => nastaviPreklic(null)}
        />
      )}

      {napraveOkno && (
        <OknoNaprav
          idTurnirja={idTurnirja}
          podatki={podatki}
          onSpremenjeno={osvezi}
          onZapri={() => nastaviNapraveOkno(false)}
        />
      )}

      {skupneOkno && (
        <OknoSkupnihMiz
          idTurnirja={idTurnirja}
          podatki={podatki}
          onSpremenjeno={osvezi}
          onZapri={() => nastaviSkupneOkno(false)}
        />
      )}

      {sporocilo && <SporociloZRazveljavitvijo sporocilo={sporocilo} naZapri={() => nastaviSporocilo(null)} />}
      {tisk.izris}
    </>
  )

  /* ---------- telefon ---------- */

  if (jeTelefon) {
    const izb = izbranaMiza !== null && mizaPo(izbranaMiza) && !mizaPo(izbranaMiza)!.izklopljena
      ? izbranaMiza
      : (proste[0] ?? null)
    const mizaIzb = izb === null ? undefined : mizaPo(izb)
    const cilj = mizaIzb && !mizaIzb.tekma ? mizaIzb.stevilka : null
    return (
      <>
        <GlavaDejanja>
          {pari.length > 0 && (
            <button type="button" className="glava-telefon__gumb" disabled={klicVseh.isPending} onClick={pokliciVse}>
              Pokliči vse · {pari.length}
            </button>
          )}
          {kategorijeListkov.length > 0 && (
            <MeniDejanj naslov="Dejanja strani Mize">
              {(zapri) => [
                ...(skupniTisk
                  ? [
                      <Link
                        key="vse"
                        to={skupniTisk}
                        role="menuitem"
                        className="uporabnik-meni__postavka"
                        onClick={zapri}
                      >
                        Listki vseh kategorij
                      </Link>,
                    ]
                  : []),
                ...kategorijeListkov.map((k) => (
                  <Link
                    key={k.id}
                    to={`/dogodki/${k.id}/listki`}
                    role="menuitem"
                    className="uporabnik-meni__postavka"
                    onClick={zapri}
                  >
                    {oznakaListkov(k)}
                    {kategorijeListkov.length > 1 ? ` · ${k.ime}` : ''}
                  </Link>
                )),
              ]}
            </MeniDejanj>
          )}
        </GlavaDejanja>
        <section className="mize mize--telefon">
          <NaslovTelefon kazalniki={kazalniki} />
          {napake && (
            <div className="mize-tel__napaka">
              <SporociloNapake napaka={napake} />
            </div>
          )}
          {!nastavljene ? (
            <PrviZagon
              telefon
              stevilo={zagonStevilo}
              naStevilo={nastaviZagonStevilo}
              porazenecSodi={zagonPorazenec}
              naPorazenec={nastaviZagonPorazenca}
              naPostavi={postavi}
              zasedeno={nastavi.isPending}
              napaka={null}
            />
          ) : (
            <>
              <MaliTloris podatki={podatki} izbrana={izb} poudarjene={poudarjeneMize} naIzbiro={nastaviIzbranoMizo} />
              <PodrobnostiMize
                miza={mizaIzb}
                podatki={podatki}
                predlog={mizaIzb ? predlogi.get(mizaIzb.stevilka) : undefined}
                najdlje={najdljeBesedilo}
                onPoklici={(k, miza) => klicKandidata.mutate({ kandidat: k, miza })}
                onIzid={nastaviVnosIzida}
              />
              <VrstaTelefon
                kandidati={podatki.kandidati}
                predlagane={predlagane}
                cilj={cilj}
                prva={proste[0] ?? null}
                vse={vseKartice}
                onNaMizo={(k, miza) => klicKandidata.mutate({ kandidat: k, miza })}
                naPreklopVseh={() => nastaviVseKartice(!vseKartice)}
              />
            </>
          )}
        </section>
        {okna}
      </>
    )
  }

  /* ---------- namizje ---------- */

  return (
    <section className="mize">
      <GlavaMize
        idTurnirja={idTurnirja}
        imeTurnirja={podatki.skupne.turnirji.map((t) => t.ime).join(' + ')}
        ura={uraIzCasa(podatki.casStreznika)}
        kazalniki={kazalniki}
        listki={kategorijeListkov}
        skupniTisk={skupniTisk}
      />
      {pregled.error && (
        <div className="mize__napake">
          <NapakaPoizvedbe poizvedba={pregled} kaj="miz" />
        </div>
      )}
      {napake && (
        <div className="mize__napake">
          <SporociloNapake napaka={napake} />
        </div>
      )}

      <CrnaVrstica
        urejanje={urejanjeDvorane}
        vlecem={vlecemTekmo}
        predlogov={pari.length}
        vseZasedeno={nastavljene && proste.length === 0}
        najdlje={najdljeBesedilo}
        onUredi={uredi}
        onPoklicVseh={pokliciVse}
        poklicVsehNalaga={klicVseh.isPending}
        onNaprave={podatki.napraveNaMizah ? () => nastaviNapraveOkno(true) : undefined}
      />

      {!nastavljene ? (
        <PrviZagon
          telefon={false}
          stevilo={zagonStevilo}
          naStevilo={nastaviZagonStevilo}
          porazenecSodi={zagonPorazenec}
          naPorazenec={nastaviZagonPorazenca}
          naPostavi={postavi}
          zasedeno={nastavi.isPending}
          napaka={null}
          koracnik={koracnikZagona}
        />
      ) : (
        <div className="mize__telo">
          <Tloris
            podatki={podatki}
            predlogi={predlogi}
            poudarjene={poudarjeneMize}
            zelena={zelena}
            urejanje={urejanje}
            vlecem={vlecemTekmo}
            nadMizo={nadMizo}
            sodnik={urejanje ? null : vlecem?.tip === 's' ? vlecem.oseba : izbranSodnik}
            dejanja={dejanja}
            naDodaj={dodajMizo}
          />
          <VrstaTekem
            kandidati={podatki.kandidati}
            predlagane={predlagane}
            vse={vseKartice}
            dejanja={dejanja}
            naPreklopVseh={() => nastaviVseKartice(!vseKartice)}
            dogodkiVTeku={podatki.dogodkiVTeku}
            vlecem={vlecem}
            rocniRed={podatki.rocniVrstniRed}
            naPremik={premakniVVrsti}
            naSamodejno={samodejniRed}
            nadVrsto={
              podatki.dogodkiVTeku && !urejanje && (
                <ProstiZaSojenje
                  prosti={prosti}
                  izbran={izbranSodnik}
                  naIzbiro={nastaviIzbranegaSodnika}
                  naPreskok={(oseba) => {
                    if (izbranSodnik?.id === oseba.id) nastaviIzbranegaSodnika(null)
                    preskoci(oseba.id)
                    sporoci({
                      besedilo: `${oseba.ime}: preskok za 30 minut`,
                      razveljavi: () => preskoci(oseba.id, false),
                    })
                  }}
                  dejanja={dejanja}
                />
              )
            }
          />
        </div>
      )}

      {okna}
    </section>
  )
}

/* ---------- preskočeni v okencu »Prosti za sojenje« ---------- */

/* Preskok velja na tem prenosniku (lastnik 22. 12. 2026) in preživi osvežitev strani. */
function beriPreskoke(): Record<number, number> {
  try {
    const p: unknown = JSON.parse(localStorage.getItem(KLJUC_PRESKOKOV) ?? '{}')
    return p && typeof p === 'object' ? veljavniPreskoki(p as Record<number, number>, Date.now()) : {}
  } catch {
    return {}
  }
}

function zapisiPreskoke(preskoki: Record<number, number>) {
  try {
    localStorage.setItem(KLJUC_PRESKOKOV, JSON.stringify(preskoki))
  } catch {
    // brez shrambe velja preskok do osvežitve strani
  }
}

/* ---------- pisk ---------- */

/* Nastavitev piska je udobje tega prenosnika: hrani se v brskalniku, privzeto vklopljena. */
function beriPisk(): boolean {
  try {
    return localStorage.getItem(KLJUC_PISKA) !== 'ne'
  } catch {
    return true
  }
}

function zapisiPisk(vklopljen: boolean) {
  try {
    localStorage.setItem(KLJUC_PISKA, vklopljen ? 'da' : 'ne')
  } catch {
    // zasebno okno ali prepovedana shramba: nastavitev velja do osvežitve
  }
}

/* Zvoka strani Mize (lastnik 13. 12. 2026): gong razglasa (visok–nizek, dvakrat) =
   miza je prosta; kratek dvojni pisk = opozorilo naprave, ki čaka organizatorja.
   Brskalnik dovoli zvok šele po dejanju uporabnika, zato se zvočni kontekst ustvari
   ob prvem kliku ali tipki na strani (organizator na strani klika). */
function useZvokiMiz(): { gong: (zamik?: number) => void; pisk: () => void } {
  const kontekst = useRef<AudioContext | null>(null)
  useEffect(() => {
    const obDotiku = () => {
      try {
        if (!kontekst.current) kontekst.current = new AudioContext()
        else void kontekst.current.resume()
      } catch {
        // brez zvoka
      }
    }
    window.addEventListener('pointerdown', obDotiku)
    window.addEventListener('keydown', obDotiku)
    return () => {
      window.removeEventListener('pointerdown', obDotiku)
      window.removeEventListener('keydown', obDotiku)
    }
  }, [])
  return useMemo(() => {
    /* En ton: hiter nastop, nato bodisi enakomerno (pisk) bodisi izzveni (gong). */
    const ton = (frekvenca: number, zacetek: number, trajanje: number, jakost: number, izzveni: boolean) => {
      const k = kontekst.current
      if (!k) return
      const o = k.createOscillator()
      const g = k.createGain()
      o.frequency.value = frekvenca
      const t = k.currentTime + zacetek
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(jakost, t + 0.01)
      if (!izzveni) g.gain.setValueAtTime(jakost, t + trajanje - 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + trajanje)
      o.connect(g).connect(k.destination)
      o.start(t)
      o.stop(t + trajanje + 0.02)
    }
    return {
      gong: (zamik = 0) => {
        for (const r of [zamik, zamik + 1.3]) {
          ton(659, r, 0.6, 0.35, true)
          ton(523, r + 0.45, 0.8, 0.35, true)
        }
      },
      pisk: () => {
        for (const z of [0, 0.25]) ton(880, z, 0.15, 0.15, false)
      },
    }
  }, [])
}
