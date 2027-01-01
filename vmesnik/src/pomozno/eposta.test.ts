/* Primeri so isti kot v zaledje/.../pomozno/ZatipkanaEpostaTest.java: preverbi se morata ujemati,
   sicer vmesnik spusti naslov, ki ga strežnik zavrne (ali obratno). */
import { describe, expect, it } from 'vitest'

import { napakaEposte } from './eposta'

const ZATIPKANE = [
  'gmail.con|gmail.com', 'gmail.co|gmail.com', 'gmail.cm|gmail.com', 'gmail.om|gmail.com',
  'gmail.c|gmail.com', 'gmail.cmo|gmail.com', 'gmail.comm|gmail.com', 'gmail.si|gmail.com',
  'gmail.net|gmail.com', 'gmail|gmail.com', 'gmail.|gmail.com', 'gmail,com|gmail.com',
  'gmail..com|gmail.com', 'gmailcom|gmail.com', 'gmial.com|gmail.com', 'gamil.com|gmail.com',
  'gmai.com|gmail.com', 'gmaill.com|gmail.com', 'gnail.com|gmail.com', 'gmial.con|gmail.com',
  'gmaill.co|gmail.com', 'hotmail.con|hotmail.com', 'hotmail.co|hotmail.com',
  'hotmai.com|hotmail.com', 'outlok.com|outlook.com', 'yahoo.co|yahoo.com',
  'iclud.com|icloud.com', 'siol.ner|siol.net', 'siol.ne|siol.net', 'siol|siol.net',
  'telemah.net|telemach.net', 'ntk-zalec.sii|ntk-zalec.si', 'podjetje.con|podjetje.com',
].map((v) => v.split('|'))

const PRAVE = [
  'gmail.com', 'GMAIL.com', 'googlemail.com', 'hotmail.com', 'hotmail.co.uk', 'outlook.com',
  'outlook.si', 'yahoo.com', 'yahoo.si', 'yahoo.co.uk', 'icloud.com', 'me.com', 'live.com',
  'mail.com', 'email.com', 'ymail.com', 'gmx.net', 'proton.me', 'protonmail.ch',
  'siol.net', 'siol.com', 'siol.si', 't-2.net', 't-2.si', 'telemach.net', 'telemach.si',
  'amis.net', 'volja.net', 'triera.net', 'arnes.si', 'guest.arnes.si', 'student.um.si',
  'ntk-zalec.si', 'podjetje.co', 'test.si',
]

describe('napakaEposte', () => {
  it.each(ZATIPKANE)('%s → %s, ime pred afno ostane', (vpisana, prava) => {
    const napaka = napakaEposte(` Ime.Priimek@${vpisana} `)
    expect(napaka?.popravek).toEqual({ naslov: `Ime.Priimek@${prava}`, domena: prava })
    expect(napaka?.sporocilo).toContain(`»${prava}«`)
  })

  it.each(PRAVE)('%s gre skozi', (domena) => {
    expect(napakaEposte(`ime@${domena}`)).toBeNull()
  })

  it.each(['ime@podjetje', 'ime@podjetje.', 'ime@podjetje.s', 'ime@', 'ime', '@gmail.com', 'a b@gmail.com', ''])(
    '»%s« ni popoln in predloga nima',
    (vnos) => {
      expect(napakaEposte(vnos)).toMatchObject({ popravek: null })
    },
  )
})
