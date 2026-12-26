/* Eno srecanje lige, kot ga ima Stupa, obrnjeno na poljubno domaco stran.

   Pasti vira, ki jih ta razred razresi (iz rocnih uvozov SNTL okt-dec 2026):
   - Stran podtekme doloci participant_id ekipe, NE vrstni red udelezencev:
     podtekme imajo ekipi vcasih v obratnem redu kot srecanje.
   - Podtekma je lahko zapisana DVAKRAT (prazen dvojnik NOT_STARTED z istim
     zaporedjem): velja odigrana, sicer tista z igralci.
   - Izbrisan igralec (is_deleted) ostane v seznamu udelezenca.
   - Izbrisana skupina in njene tekme ostanejo v odgovoru. */
package si.turnirko.uvoz.stupa;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import com.fasterxml.jackson.databind.JsonNode;

record SrecanjeLigeStupe(long id, String domaci, String gost, int dobljeneDomaci, int dobljeneGost,
                         boolean odigrano, LocalDateTime zacetek, boolean redniDel, List<Podtekma> podtekme) {

    record Stran(int nizi, List<Integer> tocke, boolean brezBoja, List<IdentitetaStupe.Oseba> osebe) {}

    /* zmagovalec: 1 domaci, 2 gost, 0 vir ga ne pove. */
    record Podtekma(int zaporedje, boolean odigrana, boolean dvojice, int zmagovalec, Stran domaci, Stran gost) {

        boolean brezBoja() {
            return domaci.brezBoja() || gost.brezBoja();
        }

        Podtekma obrnjena() {
            return new Podtekma(zaporedje, odigrana, dvojice, zmagovalec == 0 ? 0 : 3 - zmagovalec, gost, domaci);
        }
    }

    SrecanjeLigeStupe obrnjeno() {
        return new SrecanjeLigeStupe(id, gost, domaci, dobljeneGost, dobljeneDomaci, odigrano, zacetek, redniDel,
                podtekme.stream().map(Podtekma::obrnjena).toList());
    }

    /* Vsa srecanja dogodka v neizbrisanih skupinah. */
    static List<SrecanjeLigeStupe> beri(PosnetekDogodka p) {
        int prvaStopnja = p.tekme().stream().mapToInt(t -> p.stopnjaTekme(t).path("order").asInt())
                .min().orElse(0);
        List<SrecanjeLigeStupe> r = new ArrayList<>();
        for (JsonNode t : p.tekme()) {
            if (t.path("is_deleted").asBoolean(false) || t.path("parent_match_id").asLong(0) != 0
                    || p.skupina(t.path("group_id").asLong()).path("is_deleted").asBoolean(false)
                    || t.path("participants").size() != 2) {
                continue;
            }
            r.add(srecanje(t, p.casTekme(t), p.stopnjaTekme(t).path("order").asInt() == prvaStopnja));
        }
        return r;
    }

    private static SrecanjeLigeStupe srecanje(JsonNode t, LocalDateTime zacetek, boolean redniDel) {
        List<JsonNode> strani = SrecanjaStupe.urejeni(t.path("participants"));
        long prva = strani.get(0).path("participant_id").asLong();
        long druga = strani.get(1).path("participant_id").asLong();

        Map<Integer, JsonNode> poZaporedju = new TreeMap<>();
        for (JsonNode pod : t.path("sub_matches")) {
            if (!pod.path("is_deleted").asBoolean(false)) {
                poZaporedju.merge(pod.path("order").asInt(), pod,
                        (a, b) -> vrednost(b) > vrednost(a) ? b : a);
            }
        }
        List<Podtekma> podtekme = new ArrayList<>();
        poZaporedju.forEach((zaporedje, pod) -> podtekme.add(podtekma(zaporedje, pod, prva, druga)));
        Map<Long, Integer> izid = SrecanjaStupe.izidEkipneTekme(t);
        return new SrecanjeLigeStupe(t.path("id").asLong(), imeEkipe(strani.get(0)), imeEkipe(strani.get(1)),
                izid.getOrDefault(prva, 0), izid.getOrDefault(druga, 0),
                jeOdigrana(t), zacetek, redniDel, podtekme);
    }

    private static Podtekma podtekma(int zaporedje, JsonNode pod, long prva, long druga) {
        List<JsonNode> strani = SrecanjaStupe.urejeni(pod.path("participants"));
        JsonNode domaci = stran(strani, prva, 0);
        JsonNode gost = stran(strani, druga, 1);
        long zmagovalec = pod.path("winner").asLong(0);
        return new Podtekma(zaporedje, jeOdigrana(pod), SrecanjaStupe.jeDvojice(pod),
                zmagovalec == 0 ? 0 : zmagovalec == prva ? 1 : zmagovalec == druga ? 2 : 0,
                stran(domaci), stran(gost));
    }

    /* Stran po id-ju ekipe; brez ujemanja (vir id-ja nima) velja vrstni red. */
    private static JsonNode stran(List<JsonNode> strani, long idEkipe, int mesto) {
        return strani.stream().filter(s -> s.path("participant_id").asLong() == idEkipe).findFirst()
                .orElse(mesto < strani.size() ? strani.get(mesto) : null);
    }

    private static Stran stran(JsonNode s) {
        if (s == null) {
            return new Stran(0, List.of(), false, List.of());
        }
        List<Integer> tocke = new ArrayList<>();
        s.path("points").forEach(t -> tocke.add(t.asInt()));
        List<IdentitetaStupe.Oseba> osebe = SrecanjaStupe.urejeni(s.path("participant_details")).stream()
                .filter(d -> !d.path("is_deleted").asBoolean(false))
                .map(IdentitetaStupe::oseba)
                .filter(o -> o.id() != 0)
                .toList();
        return new Stran(s.path("sets_won").asInt(), List.copyOf(tocke), s.path("walkover").asBoolean(false), osebe);
    }

    private static boolean jeOdigrana(JsonNode tekma) {
        return "SCORED".equals(tekma.path("status").asText());
    }

    /* Katera od dveh podtekem z istim zaporedjem velja: odigrana pred tisto z
       igralci na obeh straneh, ta pred prazno. */
    private static int vrednost(JsonNode pod) {
        if (jeOdigrana(pod)) {
            return 2;
        }
        List<JsonNode> strani = SrecanjaStupe.urejeni(pod.path("participants"));
        return strani.size() == 2 && strani.stream().noneMatch(s -> s.path("participant_details").isEmpty()) ? 1 : 0;
    }

    private static String imeEkipe(JsonNode s) {
        String ime = s.path("participant_name").asText("");
        return ime.isBlank() || "null".equals(ime) ? s.path("name").asText("") : ime.trim();
    }

    static final Comparator<SrecanjeLigeStupe> PO_CASU = Comparator
            .comparing(SrecanjeLigeStupe::zacetek, Comparator.nullsLast(Comparator.naturalOrder()))
            .thenComparingLong(SrecanjeLigeStupe::id);
}
