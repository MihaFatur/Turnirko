/* Vprašanje pred izbrisom kategorije: organizator mora pred nepovratnim dejanjem
   videti, koliko prijavljenih gre z njo.

   Odjavljeni ne štejejo, ker jih stran nikjer več ne kaže. Par sta dva igralca, pri
   ekipah pa so prijavljene ekipe in igralci v njihovih kadrih. */
import type { DogodekDto, PrijavaDto } from '../api/tipi'
import { sklon, sklonEkip, sklonIgralcev, sklonPrijavljenih } from './oblikovanje'

const jeSo = (n: number) => sklon(n, 'je', 'sta', 'so', 'je')

export function vprasanjeIzbrisaKategorije(
  dogodek: Pick<DogodekDto, 'ime' | 'disciplina'>,
  prijave: Pick<PrijavaDto, 'status' | 'polnoIme2' | 'kader'>[],
): string {
  const ekipno = dogodek.disciplina === 'EKIPNO'
  const vKategoriji = `V kategoriji »${dogodek.ime}«`
  const prijavljeni = prijave.filter((prijava) => prijava.status !== 'ODJAVLJEN')
  if (prijavljeni.length === 0) {
    return `${vKategoriji} ni prijavljenih ${ekipno ? 'ekip' : 'igralcev'}. `
      + 'Izbrisa ni mogoče razveljaviti. Izbrišem kategorijo?'
  }
  return `${vKategoriji} ${ekipno ? prijavljeneEkipe(prijavljeni) : prijavljeniIgralci(prijavljeni)}. `
    + `Izbris odstrani tudi ${ekipno ? 'ekipe s kadri' : 'prijave'} in ga ni mogoče razveljaviti. `
    + 'Izbrišem kategorijo?'
}

function prijavljeniIgralci(prijave: Pick<PrijavaDto, 'polnoIme2'>[]): string {
  const n = prijave.reduce((skupaj, prijava) => skupaj + (prijava.polnoIme2 === null ? 1 : 2), 0)
  return `${jeSo(n)} ${sklonPrijavljenih(n)} ${n} ${sklonIgralcev(n)}`
}

function prijavljeneEkipe(prijave: Pick<PrijavaDto, 'kader'>[]): string {
  const ekip = prijave.length
  const igralcev = prijave.reduce((skupaj, prijava) => skupaj + prijava.kader.length, 0)
  const ekipe = `${jeSo(ekip)} ${sklon(ekip, 'prijavljena', 'prijavljeni', 'prijavljene', 'prijavljenih')}`
    + ` ${ekip} ${sklonEkip(ekip)}`
  if (igralcev === 0) return ekipe
  return `${ekipe}, v ${ekip === 1 ? 'kadru' : 'kadrih'} pa ${jeSo(igralcev)} ${igralcev} ${sklonIgralcev(igralcev)}`
}
