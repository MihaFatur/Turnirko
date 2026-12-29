/* Stanja glave turnirja za razvojno pot /dev/glava-turnirja in za test strani
   (strani/TurnirStran.test.tsx). Imena, števila in opomba so prepis predaje
   design_handoff_glava_turnirja, da se posnetek lahko primerja z njenim. */
import type {
  DogodekDto,
  MrezaDto,
  StatusTekmovanja,
  TurnirDto,
  UporabnikDto,
} from '../api/tipi'

export const ID_TURNIRJA = 1
const ID_LASTNIKA = 7

export interface StanjeGlave {
  vloga: 'GOST' | 'ORGANIZATOR' | 'ADMIN'
  turnir: TurnirDto
  /* 'nalaganje' in 'napaka': poizvedba po dogodkih se ne konča oz. spodleti. */
  dogodki: DogodekDto[] | 'nalaganje' | 'napaka'
  prepis: { povezan: boolean; preostalih: number }
  /* Predal »Uredi turnir« se odpre s pravim klikom. */
  predal?: boolean
}

function dogodek(id: number, polja: Partial<DogodekDto>): DogodekDto {
  return {
    id,
    idTurnir: ID_TURNIRJA,
    ime: 'TOP U-19',
    disciplina: 'POSAMICNO',
    spolKategorija: 'MESANO',
    starostnaKategorija: 'U19',
    sistemTekmovanja: 'SKUPINE',
    privzetoSteviloNizov: 3,
    steviloSkupin: 3,
    velikostSkupine: 8,
    prijavnina: null,
    rokPrijave: null,
    status: 'PRIPRAVA',
    dejanskiStatus: 'PRIPRAVA',
    steviloPrijav: 24,
    odigranihTekem: 0,
    vsehTekem: 0,
    formatSrecanja: null,
    zmagZaSrecanje: null,
    tekmaZaTretjeMesto: false,
    vir: null,
    steviloNivojev: null,
    velikostiNivojev: [],
    steviloZrebov: [],
    velikostZrebov: [],
    vrstniRedKol: [],
    ...polja,
  }
}

/* Števci turnirja so vsote dogodkov, kot jih izračuna strežnik. */
function turnir(status: StatusTekmovanja, dogodki: DogodekDto[], polja: Partial<TurnirDto> = {}): TurnirDto {
  const vsota = (polje: 'steviloPrijav' | 'odigranihTekem' | 'vsehTekem') =>
    dogodki.reduce((skupaj, d) => skupaj + d[polje], 0)
  return {
    id: ID_TURNIRJA,
    ime: '1. TOP ZA U-19',
    kraj: null,
    dvorana: null,
    datumZacetka: '2027-01-17',
    datumKonca: null,
    status,
    dejanskiStatus: status,
    cakaNaRezultate: false,
    opombe: null,
    raven: 'URADNO',
    idLastnik: ID_LASTNIKA,
    idKlubLastnik: null,
    klubLastnik: null,
    steviloDogodkov: dogodki.length,
    dogodkovVTeku: dogodki.filter((d) => d.status === 'V_TEKU').length,
    dogodkovVPripravi: dogodki.filter((d) => d.status === 'PRIPRAVA').length,
    prijavljenihSkupaj: vsota('steviloPrijav'),
    odigranihTekem: vsota('odigranihTekem'),
    vsehTekem: vsota('vsehTekem'),
    faza: null,
    zmagovalec: null,
    zadnjiIzid: null,
    vir: null,
    logotip: null,
    ...polja,
  }
}

const brezStupe = { povezan: false, preostalih: 0 }
const cakaStupa = { povezan: true, preostalih: 12 }

const neizzreban = [dogodek(1, {})]
/* Žreb pred datumom turnirja: gledalec vidi »Priprava«, dogodek je že v teku. */
const izzreban = [dogodek(1, { dejanskiStatus: 'V_TEKU', vsehTekem: 84 })]
const vTeku = [
  dogodek(1, { status: 'V_TEKU', dejanskiStatus: 'V_TEKU', odigranihTekem: 37, vsehTekem: 84 }),
]
const odigran = [
  dogodek(1, { status: 'ZAKLJUCEN', dejanskiStatus: 'ZAKLJUCEN', odigranihTekem: 84, vsehTekem: 84 }),
]
/* Odigran turnir z eno prazno kategorijo: odprtega ga drži samo ta. */
const zOdvecno = [
  ...odigran,
  dogodek(2, {
    ime: 'Ženske U-15',
    spolKategorija: 'ZENSKE',
    starostnaKategorija: 'U15',
    sistemTekmovanja: 'IZLOCILNI',
    steviloSkupin: null,
    velikostSkupine: null,
    steviloPrijav: 0,
  }),
]
const kategorije = [
  dogodek(1, {
    ime: 'Mlajše kadetinje',
    spolKategorija: 'ZENSKE',
    starostnaKategorija: 'U13',
    sistemTekmovanja: 'SKUPINE_IZLOCILNI',
    steviloSkupin: null,
    velikostSkupine: null,
    status: 'V_TEKU',
    dejanskiStatus: 'V_TEKU',
    steviloPrijav: 22,
    odigranihTekem: 31,
    vsehTekem: 47,
  }),
  dogodek(2, {
    ime: 'Mlajši kadeti',
    spolKategorija: 'MOSKI',
    starostnaKategorija: 'U13',
    sistemTekmovanja: 'SKUPINE_IZLOCILNI',
    steviloSkupin: null,
    velikostSkupine: null,
    status: 'V_TEKU',
    dejanskiStatus: 'V_TEKU',
    steviloPrijav: 34,
    odigranihTekem: 28,
    vsehTekem: 73,
  }),
  dogodek(3, {
    ime: 'Kadetinje',
    spolKategorija: 'ZENSKE',
    starostnaKategorija: 'U15',
    sistemTekmovanja: 'IZLOCILNI',
    steviloSkupin: null,
    velikostSkupine: null,
    steviloPrijav: 16,
  }),
]

export const STANJA: Record<string, StanjeGlave> = {
  /* Stanja iz posnetkov predaje. */
  prazen: { vloga: 'ORGANIZATOR', turnir: turnir('PRIPRAVA', []), dogodki: [], prepis: brezStupe },
  'pred-zrebom': {
    vloga: 'ORGANIZATOR',
    turnir: turnir('PRIPRAVA', neizzreban),
    dogodki: neizzreban,
    prepis: brezStupe,
  },
  'zreb-narejen': {
    vloga: 'ORGANIZATOR',
    turnir: turnir('PRIPRAVA', izzreban, { dejanskiStatus: 'V_TEKU' }),
    dogodki: izzreban,
    prepis: brezStupe,
  },
  'v-teku': { vloga: 'ORGANIZATOR', turnir: turnir('V_TEKU', vTeku), dogodki: vTeku, prepis: brezStupe },
  'vse-odigrano': {
    vloga: 'ORGANIZATOR',
    turnir: turnir('V_TEKU', odigran),
    dogodki: odigran,
    prepis: brezStupe,
  },
  zakljucen: {
    vloga: 'ORGANIZATOR',
    turnir: turnir('ZAKLJUCEN', odigran),
    dogodki: odigran,
    prepis: brezStupe,
  },
  gledalec: { vloga: 'GOST', turnir: turnir('V_TEKU', vTeku), dogodki: vTeku, prepis: brezStupe },
  'dolgo-ime': {
    vloga: 'ORGANIZATOR',
    turnir: turnir('V_TEKU', kategorije, {
      ime: 'Odprto prvenstvo Savinjske regije za mlajše kadete',
      kraj: { postnaSt: 3310, ime: 'Žalec' },
      dvorana: 'Športni center',
      opombe: 'Ogrevanje od 8.00. Prijava na mizi vodstva do 8.30.',
      logotip: { id: 1, zgostitev: 'posnetek', sirina: 104, visina: 104 },
    }),
    dogodki: kategorije,
    prepis: cakaStupa,
  },
  predal: {
    vloga: 'ORGANIZATOR',
    turnir: turnir('V_TEKU', vTeku),
    dogodki: vTeku,
    prepis: brezStupe,
    predal: true,
  },
  'predal-admin': {
    vloga: 'ADMIN',
    turnir: turnir('V_TEKU', kategorije),
    dogodki: kategorije,
    prepis: cakaStupa,
    predal: true,
  },

  /* Stanja, ki jih predaja opiše samo z besedo. */
  'predal-priprava': {
    vloga: 'ORGANIZATOR',
    turnir: turnir('PRIPRAVA', neizzreban),
    dogodki: neizzreban,
    prepis: brezStupe,
    predal: true,
  },
  'predal-odvecna': {
    vloga: 'ORGANIZATOR',
    turnir: turnir('V_TEKU', zOdvecno),
    dogodki: zOdvecno,
    prepis: brezStupe,
    predal: true,
  },
  'predal-konec': {
    vloga: 'ORGANIZATOR',
    turnir: turnir('V_TEKU', odigran),
    dogodki: odigran,
    prepis: { povezan: true, preostalih: 0 },
    predal: true,
  },
  uvozen: {
    vloga: 'ORGANIZATOR',
    turnir: turnir('ZAKLJUCEN', odigran, { vir: 'STUPA' }),
    dogodki: odigran,
    prepis: brezStupe,
  },
  'uvozen-admin': {
    vloga: 'ADMIN',
    turnir: turnir('ZAKLJUCEN', odigran, { vir: 'STUPA', idLastnik: null }),
    dogodki: odigran,
    prepis: brezStupe,
  },
  'zakljucen-prepis': {
    vloga: 'ORGANIZATOR',
    turnir: turnir('ZAKLJUCEN', odigran),
    dogodki: odigran,
    prepis: cakaStupa,
  },
  nalaganje: {
    vloga: 'ORGANIZATOR',
    turnir: turnir('V_TEKU', vTeku),
    dogodki: 'nalaganje',
    prepis: brezStupe,
  },
  napaka: {
    vloga: 'ORGANIZATOR',
    turnir: turnir('V_TEKU', vTeku),
    dogodki: 'napaka',
    prepis: brezStupe,
  },
}

export function uporabnikStanja(vloga: StanjeGlave['vloga']): UporabnikDto | null {
  if (vloga === 'GOST') return null
  return {
    id: vloga === 'ADMIN' ? 1 : ID_LASTNIKA,
    uporabniskoIme: 'posnetek',
    vloga,
    status: 'POTRJEN',
    idIgralec: null,
    imeIgralca: null,
    polnoIme: vloga === 'ADMIN' ? null : 'Organizator',
    idKlub: null,
    klub: null,
    emailPotrjen: true,
    potrebnaKodaSkrbnika: false,
    paket: null,
    paketAktiven: false,
    ciklus: null,
    starejsiOd21: null,
    dostopTurnirji: [],
    dostopLige: [],
  }
}

/* Najmanjša polna mreža (finale): stran iz nje prebere samo, ali je izločilni
   žreb že mogoče natisniti. */
export function mrezaKategorije(dogodek: DogodekDto): MrezaDto {
  return {
    dogodek,
    tekme: [{ id: 1, faza: 'GLAVNI', kolo: 1, pozicija: 1 }],
    skupine: [],
    prijave: [],
  } as unknown as MrezaDto
}
