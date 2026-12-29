/* Razlog, zakaj turnirja ni mogoče zaključiti: poimenovane kategorije in naslednji korak.
   Enaka navodila preverja zaledje v IzbrisKategorijeTest. */
import { describe, expect, it } from 'vitest'

import type { DogodekDto, SistemTekmovanja, StatusTekmovanja } from '../api/tipi'
import { zaporaZakljucka } from './zakljucekTurnirja'

const d = (
  ime: string,
  dejanskiStatus: StatusTekmovanja,
  sistemTekmovanja: SistemTekmovanja = 'IZLOCILNI',
): Pick<DogodekDto, 'ime' | 'dejanskiStatus' | 'sistemTekmovanja'> => ({
  ime,
  dejanskiStatus,
  sistemTekmovanja,
})

const PRAVILO = 'Mogoče šele, ko so zaključene vse kategorije.'

describe('zaporaZakljucka', () => {
  it('vse zaključene: zapore ni', () => {
    expect(zaporaZakljucka([d('Moški', 'ZAKLJUCEN'), d('Ženske', 'ZAKLJUCEN')])).toEqual([])
  })

  it('nenaložen seznam: samo pravilo, brez ugibanja', () => {
    expect(zaporaZakljucka(undefined)).toEqual([PRAVILO])
  })

  it('turnir brez kategorij', () => {
    expect(zaporaZakljucka([])).toEqual(['Turnir nima nobene kategorije.'])
  })

  it('ena odvečna: ime in pot do izbrisa', () => {
    expect(zaporaZakljucka([d('Moški', 'ZAKLJUCEN'), d('Ženske U15', 'PRIPRAVA')])).toEqual([
      PRAVILO,
      'Brez žreba: Ženske U15. Če je kategorija odveč, jo odpri in pod »Uredi dogodek« izbriši,'
        + ' sicer izvedi žreb in jo odigraj.',
    ])
  })

  it('neizžrebane loči od neodigranih, zaključene izpusti', () => {
    expect(
      zaporaZakljucka([
        d('Moški', 'ZAKLJUCEN'),
        d('Ženske U15', 'PRIPRAVA'),
        d('Rekreativci', 'V_TEKU'),
        d('Moški U15', 'PRIPRAVA'),
      ]),
    ).toEqual([
      PRAVILO,
      'Brez žreba: Ženske U15, Moški U15. Odvečne odpri in pod »Uredi dogodek« izbriši,'
        + ' za druge izvedi žreb in jih odigraj.',
      'Ni še odigrano: Rekreativci. Vpiši manjkajoče izide.',
    ])
  })

  it('po skupinah čaka še izbira izločilnega dela', () => {
    expect(zaporaZakljucka([d('Moški', 'V_TEKU', 'SKUPINE_IZLOCILNI')])[1]).toBe(
      'Ni še odigrano: Moški. Vpiši manjkajoče izide, po skupinah pa izberi izločilni del.',
    )
  })
})
