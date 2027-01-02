/* Predlog razporeda ligaskega vecera (V91): katero srecanje na kateri par miz in katero po
   vrsti. Cisto pravilo brez baze.

   Vrsta r = r-to srecanje na paru miz. Srecanja gredo po uri: prva ura v prvo vrsto,
   druga ura najprej v drugo. Ce je srecanj ure vec kot parov miz, se nadaljujejo v
   naslednji vrsti, poznejsa ura pa zapolni, kar ostane. V isti vrsti ekipa nikoli ne igra
   dvakrat. Mesta, ki so ze dolocena (srecanje se je zacelo ali ga je organizator
   postavil sam), ostanejo. */
package si.turnirko.storitve;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

final class RazporedVecera {

    private RazporedVecera() {}

    record Srecanje(Long id, Long idLiga, LocalDateTime zacetek, Long ekipa1, Long ekipa2) {}

    record Mesto(int par, int vrsta) {}

    static Map<Long, Mesto> predlagaj(List<Srecanje> nova, Map<Srecanje, Mesto> dolocena, int parov) {
        Set<Mesto> zasedena = new HashSet<>(dolocena.values());
        Map<Integer, Set<Long>> ekipeVrst = new HashMap<>();
        dolocena.forEach((s, m) -> dodaj(ekipeVrst, m.vrsta(), s));

        List<Srecanje> poUri = new ArrayList<>(nova);
        poUri.sort(Comparator.comparing(Srecanje::zacetek, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(Srecanje::idLiga).thenComparing(Srecanje::id));

        /* Kje zacne ura: eno vrsto za prejsnjo. Steje tudi ura ze dolocenih srecanj, da
           dodano srecanje druge ure ne pade v prvo vrsto. */
        List<LocalDateTime> ure = new ArrayList<>();
        java.util.stream.Stream.concat(nova.stream(), dolocena.keySet().stream()).map(Srecanje::zacetek)
                .filter(Objects::nonNull).distinct().sorted().forEach(ure::add);

        Map<Long, Mesto> predlog = new HashMap<>();
        for (Srecanje s : poUri) {
            int vrsta = s.zacetek() == null ? 1 : ure.indexOf(s.zacetek()) + 1;
            Mesto mesto = null;
            while (mesto == null) {
                Set<Long> ekipe = ekipeVrst.getOrDefault(vrsta, Set.of());
                if (!ekipe.contains(s.ekipa1()) && !ekipe.contains(s.ekipa2())) {
                    for (int par = 1; par <= parov && mesto == null; par++) {
                        Mesto m = new Mesto(par, vrsta);
                        if (!zasedena.contains(m)) {
                            mesto = m;
                        }
                    }
                }
                vrsta++;
            }
            zasedena.add(mesto);
            dodaj(ekipeVrst, mesto.vrsta(), s);
            predlog.put(s.id(), mesto);
        }
        return predlog;
    }

    private static void dodaj(Map<Integer, Set<Long>> ekipeVrst, int vrsta, Srecanje s) {
        Set<Long> ekipe = ekipeVrst.computeIfAbsent(vrsta, k -> new HashSet<>());
        ekipe.add(s.ekipa1());
        ekipe.add(s.ekipa2());
    }

    /* Najvec srecanj ob isti uri: toliko parov miz je treba, da nihce ne caka. */
    static int najvecHkrati(List<Srecanje> srecanja) {
        Map<LocalDateTime, Integer> poUri = new HashMap<>();
        srecanja.forEach(s -> poUri.merge(s.zacetek() == null ? LocalDateTime.MIN : s.zacetek(), 1, Integer::sum));
        return poUri.values().stream().mapToInt(Integer::intValue).max().orElse(1);
    }
}
