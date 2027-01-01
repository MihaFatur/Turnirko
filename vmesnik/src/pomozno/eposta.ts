/* Tipkarske napake v domeni e-naslova (gmail.con, gmail.co, gmial.com): na tak naslov koda za
   potrditev ne pride nikoli, oseba pa ne izve, zakaj. Vmesnik zato napako pove ob polju, še
   preden račun nastane.

   Isto preverbo ima zaledje (pomozno/ZatipkanaEposta.java; tam je zapisano, zakaj odloča seznam
   in ne poizvedba DNS). Seznama in primeri v testih morajo ostati enaki. */

/* Neobstoječa končnica → prava. Preverjeno po seznamu IANA 30. 12. 2026; .co, .cm in .om
   obstajajo, zato so med SUMLJIVE. */
const KONCNICE = new Map([
  ['con', 'com'], ['cmo', 'com'], ['ocm', 'com'], ['vom', 'com'], ['xom', 'com'], ['cim', 'com'],
  ['coom', 'com'], ['comm', 'com'], ['cpm', 'com'], ['clm', 'com'], ['ckm', 'com'], ['copm', 'com'],
  ['ner', 'net'], ['nte', 'net'], ['nett', 'net'], ['met', 'net'], ['nrt', 'net'], ['ney', 'net'],
  ['sii', 'si'], ['ssi', 'si'],
])

const PONUDNIKI = [
  'gmail.com', 'hotmail.com', 'outlook.com', 'yahoo.com', 'icloud.com', 'googlemail.com',
  'protonmail.com', 'siol.net', 'telemach.net',
]

/* Prave domene, ki so od ponudnika oddaljene eno črko. */
const PRAVE = new Set(['mail.com', 'email.com', 'ymail.com', 'cloud.com'])

/* Končnice, ki so pri ponudniku s .com nedokončan ali preskočen .com. */
const SUMLJIVE = new Set(['co', 'cm', 'om', 'c'])

export interface NapakaEposte {
  sporocilo: string
  /* Naslov s popravljeno domeno in domena sama; null, kadar prave domene ne moremo uganiti. */
  popravek: { naslov: string; domena: string } | null
}

/* null = naslov je v redu. */
export function napakaEposte(vnos: string): NapakaEposte | null {
  const naslov = vnos.trim()
  const afna = naslov.lastIndexOf('@')
  const domena = naslov.slice(afna + 1).toLowerCase()
  const prava = afna > 0 ? predlogDomene(domena) : null
  if (prava) {
    return {
      sporocilo: `V naslovu je tipkarska napaka: »${domena}« namesto »${prava}«. Koda na tak naslov ne pride.`,
      popravek: { naslov: naslov.slice(0, afna + 1) + prava, domena: prava },
    }
  }
  if (!/^[^@\s]+@[^@\s.,]+(\.[^@\s.,]+)*\.[^@\s.,]{2,}$/.test(naslov)) {
    return { sporocilo: 'Naslov ni popoln. Primer: ime@gmail.com.', popravek: null }
  }
  return null
}

/* Prava domena namesto vpisane ali null, če tipkarske napake ne prepoznamo. */
export function predlogDomene(vpisana: string): string | null {
  const ociscena = vpisana.replaceAll(',', '.').replace(/\.{2,}/g, '.').replace(/\.$/, '')
  const d = popraviPonudnika(popraviKoncnico(ociscena))
  return d === vpisana || !d.includes('.') ? null : d
}

function popraviKoncnico(d: string): string {
  const pika = d.lastIndexOf('.')
  const prava = pika < 0 ? undefined : KONCNICE.get(d.slice(pika + 1))
  return prava ? d.slice(0, pika + 1) + prava : d
}

function popraviPonudnika(d: string): string {
  if (PRAVE.has(d)) return d
  if (d.startsWith('gmail.')) return 'gmail.com' // Gmail drugih končnic nima
  const ponudnik = najblizji(d)
  if (ponudnik) return ponudnik
  /* »gmail« brez končnice in »gmaill.co«: ime ponudnika, končnica pa manjka ali je odrezana. */
  const pika = d.lastIndexOf('.')
  if (pika < 0 || SUMLJIVE.has(d.slice(pika + 1))) {
    const ime = pika < 0 ? d : d.slice(0, pika)
    for (const koncnica of pika < 0 ? ['.com', '.net'] : ['.com']) {
      const zadetek = PRAVE.has(ime + koncnica) ? undefined : najblizji(ime + koncnica)
      if (zadetek) return zadetek
    }
  }
  return d
}

function najblizji(d: string): string | undefined {
  return PONUDNIKI.find((p) => najvecEnaNapaka(d, p))
}

/* Enaka niza ali ena napaka: izpuščena, odvečna ali druga črka, zamenjani sosednji. */
function najvecEnaNapaka(a: string, b: string): boolean {
  const najvec = Math.min(a.length, b.length)
  let spredaj = 0
  while (spredaj < najvec && a[spredaj] === b[spredaj]) spredaj++
  let zadaj = 0
  while (zadaj < najvec - spredaj && a[a.length - 1 - zadaj] === b[b.length - 1 - zadaj]) zadaj++
  const razlikaA = a.slice(spredaj, a.length - zadaj)
  const razlikaB = b.slice(spredaj, b.length - zadaj)
  if (razlikaA.length <= 1 && razlikaB.length <= 1) return true
  return razlikaA.length === 2 && razlikaB.length === 2
    && razlikaA[0] === razlikaB[1] && razlikaA[1] === razlikaB[0]
}
