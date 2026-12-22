/* Kdaj je odločitev o istovetnosti osebe iz Stupe popolna (uvoz in prenos žreba). */
import type { OdlocitevIstovetnosti, OdlocitevUvoza } from '../api/tipi'

export function odlocitevPopolna(o: OdlocitevIstovetnosti, v: OdlocitevUvoza | undefined): boolean {
  if (!v) return false
  if (v.idIgralec !== null) return true
  if (o.manjka.includes('IME') && !((v.ime?.trim().length ?? 0) >= 2 && (v.priimek?.trim().length ?? 0) >= 2)) {
    return false
  }
  if (o.manjka.includes('ROJSTVO') && !v.datumRojstva) return false
  if (o.manjka.includes('SPOL') && !v.spol) return false
  return true
}
