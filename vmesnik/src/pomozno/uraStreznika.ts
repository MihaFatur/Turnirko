/* Ura trenutka v milisekundah (»19:21«). Strežnik teče v UTC, zato se ure dogodkov
   izpisujejo iz milisekund, ne iz niza časa. */
export const uraStreznika = (ms: number): string =>
  new Date(ms).toLocaleTimeString('sl-SI', { hour: '2-digit', minute: '2-digit' })
