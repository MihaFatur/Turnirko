/* Ali prijavljeni sme uporabljati branje listkov. Pove strežnik: dokler je branje v
   preizkusu, ga imata admin in organizator, ki mu ga admin vklopi na računu (V89).
   Povezava »Branje listkov« se brez tega ne pokaže. */
import { useQuery } from '@tanstack/react-query'

import { branjeListkovApi } from '../api/zahteve'
import { useAvtentikacija } from '../avtentikacija/AvtentikacijaKontekst'

export function useBranjeListkovNaVoljo(): boolean {
  const { uporabnik, jeAdmin, jeOrganizator } = useAvtentikacija()
  const stanje = useQuery({
    queryKey: ['branje-listkov', 'stanje', uporabnik?.id ?? null],
    queryFn: branjeListkovApi.stanje,
    enabled: uporabnik !== null && (jeAdmin || jeOrganizator),
    staleTime: 5 * 60 * 1000,
  })
  return stanje.data?.omogoceno === true
}
