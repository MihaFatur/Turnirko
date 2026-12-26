/* Posnetek lige, kot bi ga vrnila Stupa, sestavljen v testu: samo polja, ki jih prenos
   izidov bere, in izmisljeni igralci (pravi posnetki lig imajo osebne podatke). */
package si.turnirko.uvoz.stupa;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;

final class TestnaLigaStupe {

    static final long REDNI_DEL = 11;
    static final long KONCNICA = 12;
    static final long IZBRISANA_SKUPINA = 13;

    /* rojstvo, spol ("Male"/"Female") in licenca smejo manjkati. */
    record Oseba(long id, String ime, String rojstvo, String spol, String licenca) {
        static Oseba samoIme(long id, String ime) {
            return new Oseba(id, ime, null, null, null);
        }
    }

    private static final ObjectMapper JSON = new ObjectMapper();

    private final long dogodek;
    private final Map<String, Long> ekipe = new LinkedHashMap<>();
    private final ArrayNode tekme = JSON.createArrayNode();
    private long naslednjaPodtekma = 100_000;

    TestnaLigaStupe(long dogodek) {
        this.dogodek = dogodek;
    }

    private long idEkipe(String ime) {
        return ekipe.computeIfAbsent(ime, i -> 5000L + ekipe.size());
    }

    void pobrisi() {
        tekme.removeAll();
    }

    Srecanje srecanje(long id, String domaci, String gost, String zacetek) {
        return new Srecanje(id, domaci, gost, zacetek);
    }

    final class Srecanje {
        private final ObjectNode tekma = tekme.addObject();
        private final ArrayNode podtekme;
        private final long idDomaci;
        private final long idGost;
        private final ObjectNode stranDomaci;
        private final ObjectNode stranGost;

        private Srecanje(long id, String domaci, String gost, String zacetek) {
            idDomaci = idEkipe(domaci);
            idGost = idEkipe(gost);
            tekma.put("id", id).put("group_id", REDNI_DEL).put("status", "NOT_STARTED").put("start_time", zacetek)
                    .put("type", 2).put("order", 1).put("leg", 1).put("is_deleted", false).putNull("parent_match_id");
            ArrayNode strani = tekma.putArray("participants");
            stranDomaci = strani.addObject().put("participant_id", idDomaci).put("participant_name", domaci)
                    .put("order", 1).put("sets_won", 0);
            stranGost = strani.addObject().put("participant_id", idGost).put("participant_name", gost)
                    .put("order", 2).put("sets_won", 0);
            podtekme = tekma.putArray("sub_matches");
        }

        Srecanje vSkupini(long skupina) {
            tekma.put("group_id", skupina);
            return this;
        }

        /* Izid srecanja pri viru; s tem je srecanje odigrano. */
        Srecanje izid(int domaci, int gost) {
            tekma.put("status", "SCORED");
            tekma.put("winner", domaci > gost ? idDomaci : idGost);
            stranDomaci.put("sets_won", domaci);
            stranGost.put("sets_won", gost);
            return this;
        }

        /* tocke: domaci, gost, domaci, gost ... po nizih; brez njih je podtekma neodigrana. */
        Srecanje tekma(int red, List<Oseba> domaci, List<Oseba> gost, int... tocke) {
            dodaj(red, domaci, gost, false, tocke);
            return this;
        }

        /* Ista podtekma, le da vir ekipi nasteje v obratnem vrstnem redu. */
        Srecanje tekmaObrnjena(int red, List<Oseba> domaci, List<Oseba> gost, int... tocke) {
            dodaj(red, domaci, gost, true, tocke);
            return this;
        }

        /* Podtekma brez boja; zmagovalec so domaci. */
        Srecanje brezBoja(int red, List<Oseba> domaci, List<Oseba> gost) {
            ObjectNode t = dodaj(red, domaci, gost, false);
            t.put("status", "SCORED").put("winner", idDomaci);
            ((ObjectNode) t.path("participants").get(1)).put("walkover", true);
            return this;
        }

        private ObjectNode dodaj(int red, List<Oseba> domaci, List<Oseba> gost, boolean obrnjena, int... tocke) {
            int nd = 0;
            int ng = 0;
            for (int i = 0; i < tocke.length; i += 2) {
                if (tocke[i] > tocke[i + 1]) {
                    nd++;
                } else {
                    ng++;
                }
            }
            ObjectNode t = podtekme.addObject();
            t.put("id", naslednjaPodtekma++).put("order", red).put("match_type", domaci.size() > 1 ? 3 : 1)
                    .put("status", tocke.length == 0 ? "NOT_STARTED" : "SCORED").put("is_deleted", false);
            if (tocke.length > 0) {
                t.put("winner", nd > ng ? idDomaci : idGost);
            }
            ArrayNode strani = t.putArray("participants");
            stran(strani, idDomaci, obrnjena ? 2 : 1, domaci, nd, tocke, 0);
            stran(strani, idGost, obrnjena ? 1 : 2, gost, ng, tocke, 1);
            return t;
        }

        private void stran(ArrayNode strani, long idEkipe, int red, List<Oseba> osebe, int nizi, int[] tocke, int od) {
            ObjectNode s = strani.addObject().put("participant_id", idEkipe).put("order", red).put("sets_won", nizi)
                    .put("walkover", false);
            ArrayNode p = s.putArray("points");
            for (int i = od; i < tocke.length; i += 2) {
                p.add(tocke[i]);
            }
            ArrayNode igralci = s.putArray("participant_details");
            int mesto = 1;
            for (Oseba o : osebe) {
                ObjectNode d = igralci.addObject().put("user_role_id", o.id()).put("name", o.ime())
                        .put("order", mesto++).put("is_deleted", false);
                ObjectNode meta = d.putObject("meta_data");
                meta.put("dob", o.rojstvo()).put("gender", o.spol()).put("license_id", o.licenca());
                d.putArray("parent_details");
            }
        }
    }

    /* Zapise posnetek v mapo in ga prebere nazaj po isti poti kot uvoz. */
    PosnetekDogodka posnetek(Path mapa) {
        try {
            Files.createDirectories(mapa);
            zapisi(mapa, "dogodek", JSON.createObjectNode().put("id", dogodek).put("name", "Testna liga")
                    .put("event_type", "L").put("event_start_date", "2026-09-01").put("event_end_date", "2027-04-30"));
            zapisi(mapa, "sezona", JSON.createObjectNode().put("id", 3).put("season_name", "2026-2027"));
            zapisi(mapa, "kategorije", zData(JSON.createArrayNode()));
            ArrayNode stopnje = JSON.createArrayNode();
            stopnje.addObject().put("id", 1).put("order", 1);
            stopnje.addObject().put("id", 2).put("order", 2);
            zapisi(mapa, "stopnje", zData(stopnje));
            ArrayNode skupine = JSON.createArrayNode();
            skupine.addObject().put("id", REDNI_DEL).put("stage_id", 1).put("is_deleted", false);
            skupine.addObject().put("id", KONCNICA).put("stage_id", 2).put("is_deleted", false);
            skupine.addObject().put("id", IZBRISANA_SKUPINA).put("stage_id", 1).put("is_deleted", true);
            zapisi(mapa, "skupine", zData(skupine));
            zapisi(mapa, "kola", zData(JSON.createArrayNode()));
            ObjectNode udelezenci = JSON.createObjectNode();
            udelezenci.putObject("data").putArray("participants");
            zapisi(mapa, "udelezenci", udelezenci);
            ObjectNode t = JSON.createObjectNode();
            t.set("matches", tekme);
            zapisi(mapa, "tekme", t);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return PosnetekDogodka.beri(mapa, null, null, java.time.LocalDate.of(2026, 10, 12));
    }

    private static ObjectNode zData(ArrayNode vrstice) {
        ObjectNode n = JSON.createObjectNode();
        n.set("data", vrstice);
        return n;
    }

    private static void zapisi(Path mapa, String ime, ObjectNode vsebina) throws IOException {
        Files.writeString(mapa.resolve(ime + ".json"), JSON.writeValueAsString(vsebina));
    }
}
