/* Koda za povezavo naprave z mizo (V81): 8 znakov iz abecede brez dvoumnih (0/O, 1/I),
   enaka kot v NapraveStoritev.ABECEDA_KODE. Organizator jo pokaže kot »ABCD-EFGH« in kot
   QR s potjo /n/<koda>; sodnik jo na strani /naprava vpiše na tipkovnici zaslona ali
   jo slika s kamero tablice. */

export const ABECEDA_KODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const DOLZINA_KODE = 8

/* Kar je sodnik natipkal ali prilepil, kot koda: velike črke, samo znaki abecede (tudi
   »-« in presledki odpadejo), največ 8 znakov. */
export function ociscenaKoda(vnos: string): string {
  let koda = ''
  for (const z of vnos.toUpperCase()) {
    if (ABECEDA_KODE.includes(z)) koda += z
    if (koda.length === DOLZINA_KODE) break
  }
  return koda
}

/* Koda iz besedila slikane kode QR: povezava …/n/<koda> ali gola koda. Kar ni koda mize
   (druga povezava, QR na hrbtu listka), vrne null, da kamera išče naprej. */
export function kodaIzQr(besedilo: string): string | null {
  const t = besedilo.trim()
  const pot = /\/n\/([A-Za-z0-9-]+)\/?(?:[?#].*)?$/.exec(t)
  const kandidat = pot ? pot[1] : /^[A-Za-z0-9-]{8,9}$/.test(t) ? t : null
  if (!kandidat) return null
  const koda = ociscenaKoda(kandidat)
  return koda.length === DOLZINA_KODE && kandidat.replace(/-/g, '').length === DOLZINA_KODE ? koda : null
}

/* Tipkovnica zaslona: osem stolpcev kot osem znakov kode; števke zgoraj, črke po abecedi. */
export const VRSTE_TIPKOVNICE: string[][] = [
  [...'23456789'],
  [...'ABCDEFGH'],
  [...'JKLMNPQR'],
  [...'STUVWXYZ'],
]
