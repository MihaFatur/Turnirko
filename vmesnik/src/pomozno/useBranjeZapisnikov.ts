/* Ali prijavljeni sme uporabljati zapisnike za bralnik (V79). Pove strežnik, po istem
   pravilu kot za listke (useBranjeListkov): med preizkusom admin in organizator z
   vklopom na računu. Povezavi »Zapisniki kola« in »Branje zapisnikov« se brez tega
   ne pokažeta. */
import { useQuery } from '@tanstack/react-query'

import { zapisnikiApi } from '../api/zahteve'
import { useAvtentikacija } from '../avtentikacija/AvtentikacijaKontekst'

export function useBranjeZapisnikovNaVoljo(): boolean {
  const { uporabnik, jeAdmin, jeOrganizator } = useAvtentikacija()
  const stanje = useQuery({
    queryKey: ['zapisniki', 'stanje', uporabnik?.id ?? null],
    queryFn: zapisnikiApi.stanje,
    enabled: uporabnik !== null && (jeAdmin || jeOrganizator),
    staleTime: 5 * 60 * 1000,
  })
  return stanje.data?.omogoceno === true
}
