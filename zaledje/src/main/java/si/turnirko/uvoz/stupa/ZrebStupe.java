/* Zreb ene kategorije, kot je zapisan v posnetku Stupe: skupine z mesti, kola in
   vrstni red tekem, izlocilna mreza po mestih. Samo branje posnetka, brez baze -
   PrenosZrebaStoritev ga primerja z zapisanim in zapise.

   Pravila zapisa pri viru (preverjena na 97 dogodkih in obeh OT Celje, dec 2026):
   - format_id 1 so skupine, 2 izlocilna mreza;
   - mesto v skupini je v meta.match_order tekme ("1-3" = prvi proti tretjemu);
   - vse tekme mreze obstajajo takoj po zrebu, visja kola brez udelezencev;
   - prosti krog je zapisan tako, da tekme 1. kola NI, igralec pa ze stoji v tekmi
     2. kola; participants.order pove stran (1 = iz zgornje tekme, 2 = iz spodnje). */
package si.turnirko.uvoz.stupa;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import com.fasterxml.jackson.databind.JsonNode;

import si.turnirko.modeli.Disciplina;
import si.turnirko.modeli.SistemTekmovanja;
import si.turnirko.pomozno.OznakaSkupine;
import si.turnirko.uvoz.UvozOblike;

final class ZrebStupe {

    /* Tekma skupine; a in b sta udelezenca v vrstnem redu vira. */
    record TekmaZreba(long id, int kolo, long a, long b, JsonNode vir) {}

    /* clani so po mestih v skupini (prvi = mesto 1). */
    record SkupinaZreba(String oznaka, int stopnja, String ime, Integer prvoMesto, List<Long> clani,
                        List<TekmaZreba> tekme, Map<Long, Integer> uradnaMesta) {}

    /* mesta: udelezenec na vsakem mestu mreze (null = prosto); tekme po kljucu kolo|pozicija. */
    record Mreza(Long[] mesta, Map<String, JsonNode> tekme, JsonNode zaTretje) {
        static String kljuc(int kolo, int pozicija) {
            return kolo + "|" + pozicija;
        }

        int igralcev() {
            int n = 0;
            for (Long m : mesta) {
                n += m == null ? 0 : 1;
            }
            return n;
        }
    }

    private static final Pattern PAR_MEST = Pattern.compile("^\\s*(\\d+)\\s*-\\s*(\\d+)\\s*$");
    private static final Pattern TOP = Pattern.compile("(?i)\\bTOP\\b");

    final long idKategorije;
    final String ime;
    private String zadrzek;
    private Disciplina disciplina;
    private SistemTekmovanja sistem;
    private final List<SkupinaZreba> skupine = new ArrayList<>();
    private final List<SkupinaZreba> finalne = new ArrayList<>();
    private Mreza mreza;
    private final List<String> opozorila = new ArrayList<>();
    private final Map<Long, Integer> nosilci = new HashMap<>();
    private final PosnetekDogodka p;

    private ZrebStupe(PosnetekDogodka p, JsonNode kat) {
        this.p = p;
        this.idKategorije = kat.path("id").asLong();
        this.ime = PreslikavaTurnirjaStupe.imeKategorije(kat);
    }

    /* Zakaj zreba ni mogoce prenesti (null = mogoce). */
    String zadrzek() { return zadrzek; }
    Disciplina disciplina() { return disciplina; }
    SistemTekmovanja sistem() { return sistem; }
    /* Predtekmovalne skupine; pri KROZNI ena sama. */
    List<SkupinaZreba> skupine() { return skupine; }
    List<SkupinaZreba> finalne() { return finalne; }
    Mreza mreza() { return mreza; }
    List<String> opozorila() { return opozorila; }

    /* Udelezenci, ki so v zrebu (prvi del: skupine, sicer mreza). */
    List<Long> udelezenci() {
        Set<Long> r = new LinkedHashSet<>();
        skupine.forEach(s -> r.addAll(s.clani()));
        if (skupine.isEmpty() && mreza != null) {
            for (Long m : mreza.mesta()) {
                if (m != null) {
                    r.add(m);
                }
            }
        }
        return new ArrayList<>(r);
    }

    static ZrebStupe preberi(PosnetekDogodka p, JsonNode kat) {
        ZrebStupe z = new ZrebStupe(p, kat);
        z.preberi(kat);
        return z;
    }

    private void preberi(JsonNode kat) {
        disciplina = switch (kat.path("participant_type_id").asInt()) {
            case 1 -> Disciplina.POSAMICNO;
            case 3, 4 -> Disciplina.DVOJICE;
            default -> null;
        };
        if (disciplina == null) {
            zadrzek = "Ekipnih tekmovanj prenos ne podpira.";
            return;
        }
        List<JsonNode> stopnje = p.stopnjeKategorije(idKategorije);
        List<JsonNode> skupinske = stopnje.stream().filter(s -> s.path("format_id").asInt() == 1).toList();
        List<JsonNode> izlocilne = stopnje.stream().filter(s -> s.path("format_id").asInt() == 2).toList();
        if (skupinske.size() + izlocilne.size() != stopnje.size()) {
            zadrzek = "Stupa ima v tej kategoriji neznan način tekmovanja.";
            return;
        }
        if (stopnje.isEmpty()) {
            zadrzek = "Žreba v Stupi še ni.";
            return;
        }
        if (disciplina == Disciplina.DVOJICE && !skupinske.isEmpty()) {
            zadrzek = "Dvojic v skupinah Turnirko ne podpira.";
            return;
        }

        int stopnja = 0;
        for (JsonNode s : skupinske) {
            stopnja++;
            List<SkupinaZreba> prebrane = skupineStopnje(s, stopnja);
            if (prebrane.isEmpty()) {
                if (stopnja == 1) {
                    zadrzek = "Skupine v Stupi še niso izžrebane.";
                    return;
                }
                break; // finalne skupine se niso znane
            }
            (stopnja == 1 ? skupine : finalne).addAll(prebrane);
        }
        preberiMrezo(izlocilne);
        if (zadrzek != null) {
            return;
        }
        if (skupinske.isEmpty()) {
            sistem = SistemTekmovanja.IZLOCILNI;
            if (mreza == null) {
                zadrzek = "Izločilna mreža v Stupi še ni izžrebana.";
            }
        } else if (!izlocilne.isEmpty()) {
            sistem = SistemTekmovanja.SKUPINE_IZLOCILNI;
        } else if (skupinske.size() > 1) {
            sistem = SistemTekmovanja.SKUPINE_ZA_MESTA;
        } else if (skupine.size() == 1) {
            sistem = SistemTekmovanja.KROZNI;
        } else {
            /* Vec skupin brez nadaljevanja: vir izlocilno stopnjo pokaze sele po njenem
               zrebu, zato so to skupine pred mrezo. Izjema je TOP, kjer so skupine rangi. */
            sistem = p.ime() != null && TOP.matcher(p.ime()).find()
                    ? SistemTekmovanja.SKUPINE : SistemTekmovanja.SKUPINE_IZLOCILNI;
        }
        if (sistem == SistemTekmovanja.SKUPINE_IZLOCILNI && skupine.size() < 2) {
            // Turnirko mreze za eno samo skupino ne pozna
            zadrzek = "Ena sama skupina z izločilnim delom: tega Turnirko ne podpira.";
        }
    }

    // ---------- Skupine ----------

    private List<SkupinaZreba> skupineStopnje(JsonNode stopnjaVira, int stopnja) {
        List<JsonNode> vir = p.skupineStopnje(stopnjaVira.path("id").asLong()).stream()
                .filter(g -> !g.path("is_deleted").asBoolean(false)).toList();
        String imeStopnje = UvozOblike.ocisti(stopnjaVira.path("name").asText(null));
        List<SkupinaZreba> r = new ArrayList<>();
        int zaporedna = 0;
        for (JsonNode g : vir) {
            // stevilka po vrsti pri viru, tudi ce katera pred njo se ni izzrebana
            String stevilka = OznakaSkupine.zaIndeks(zaporedna++);
            List<TekmaZreba> tekme = new ArrayList<>();
            for (JsonNode t : p.tekmeSkupine(g.path("id").asLong())) {
                List<JsonNode> strani = strani(t);
                if (strani.size() == 2) {
                    tekme.add(new TekmaZreba(t.path("id").asLong(), Math.max(1, t.path("round").path("order").asInt(1)),
                            udelezenec(strani.get(0)), udelezenec(strani.get(1)), t));
                }
            }
            List<Long> clani = claniPoMestih(g, tekme);
            if (tekme.isEmpty() || clani.size() < 2) {
                continue; // skupina brez razporeda se ni izzrebana
            }
            String imeSkupine = UvozOblike.ocisti(g.path("name").asText(null));
            Integer prvoMesto = null;
            String oznaka = stevilka;
            String ime = null;
            if (stopnja > 1) {
                prvoMesto = vir.size() == 1 ? PreslikavaTurnirjaStupe.prvoMesto(imeStopnje) : null;
                if (prvoMesto == null) {
                    prvoMesto = PreslikavaTurnirjaStupe.prvoMesto(imeSkupine);
                }
                oznaka = prvoMesto != null ? "M" + prvoMesto : stopnja + "-" + stevilka;
                ime = prvoMesto != null ? prvoMesto + ".–" + (prvoMesto + clani.size() - 1) + ". mesto"
                        : UvozOblike.prirezi(imeStopnje + " " + stevilka, 40);
                if (prvoMesto == null) {
                    opozorila.add("Skupina »" + ime + "« v Stupi ne pove, za katera mesta igra - končnih mest"
                            + " Turnirko iz nje ne bo dodelil.");
                }
            }
            int pricakovanih = clani.size() * (clani.size() - 1) / 2;
            if (tekme.size() != pricakovanih) {
                opozorila.add("Skupina " + (ime != null ? ime : oznaka) + " ima v Stupi " + tekme.size() + " tekem namesto "
                        + pricakovanih + ".");
            }
            r.add(new SkupinaZreba(oznaka, stopnja, ime, prvoMesto, clani, tekme, uradnaMesta(g, clani)));
        }
        if (!r.isEmpty() && r.size() != vir.size()) {
            opozorila.add("V Stupi je izžrebanih samo " + r.size() + " od " + vir.size() + " skupin.");
        }
        return r;
    }

    /* Mesta v skupini iz oznake para ("1-3"); kadar je ni ali si nasprotuje, velja
       vrstni red seznama skupine. */
    private List<Long> claniPoMestih(JsonNode g, List<TekmaZreba> tekme) {
        Set<Long> poSeznamu = new LinkedHashSet<>();
        for (JsonNode c : g.path("participants")) {
            if (!c.path("is_deleted").asBoolean(false)) {
                long id = udelezenec(c);
                poSeznamu.add(id);
                int nosilec = c.path("participant").path("seed").asInt(0);
                if (nosilec > 0) {
                    nosilci.putIfAbsent(id, nosilec);
                }
            }
        }
        for (TekmaZreba t : tekme) {
            poSeznamu.add(t.a());
            poSeznamu.add(t.b());
        }
        TreeMap<Integer, Long> poMestih = new TreeMap<>();
        for (TekmaZreba t : tekme) {
            Matcher m = PAR_MEST.matcher(t.vir().path("meta").path("match_order").asText(""));
            if (!m.matches() || nasprotje(poMestih, Integer.parseInt(m.group(1)), t.a())
                    || nasprotje(poMestih, Integer.parseInt(m.group(2)), t.b())) {
                return new ArrayList<>(poSeznamu);
            }
        }
        List<Long> r = new ArrayList<>(poMestih.values());
        return r.size() == poSeznamu.size() && poMestih.firstKey() == 1 && poMestih.lastKey() == r.size()
                && new LinkedHashSet<>(r).equals(poSeznamu) ? r : new ArrayList<>(poSeznamu);
    }

    private static boolean nasprotje(Map<Integer, Long> poMestih, int mesto, long id) {
        Long prej = poMestih.putIfAbsent(mesto, id);
        return prej != null && prej != id;
    }

    /* Uradna razvrstitev skupine; prazna, dokler je vir nima v celoti. */
    private static Map<Long, Integer> uradnaMesta(JsonNode g, List<Long> clani) {
        Map<Long, Integer> r = new LinkedHashMap<>();
        for (JsonNode c : g.path("participants")) {
            int mesto = c.path("group_rank").asInt(0);
            if (!c.path("is_deleted").asBoolean(false) && mesto > 0) {
                r.put(udelezenec(c), mesto);
            }
        }
        return r.keySet().containsAll(clani) && new LinkedHashSet<>(r.values()).size() == r.size() ? r : Map.of();
    }

    /* Nosilec iz zreba; svez je v seznamu skupin, v seznamu prijav zna biti zastarel. */
    Integer nosilec(long idUdelezenca) {
        Integer izSkupin = nosilci.get(idUdelezenca);
        if (izSkupin != null) {
            return izSkupin;
        }
        JsonNode u = p.udelezenec(idUdelezenca);
        int n = u == null ? 0 : u.path("seed").asInt(0);
        return n > 0 ? n : null;
    }

    // ---------- Izlocilna mreza ----------

    private void preberiMrezo(List<JsonNode> izlocilne) {
        JsonNode glavna = null;
        JsonNode stopnjaZaTretje = null;
        for (JsonNode s : izlocilne) {
            switch (PreslikavaTurnirjaStupe.vrstaIzlocilne(s.path("name").asText(""), glavna != null)) {
                case GLAVNA -> glavna = s;
                case ZA_TRETJE -> stopnjaZaTretje = s;
                default -> opozorila.add("Stopnja »" + s.path("name").asText() + "« iz Stupe se ne prenese.");
            }
        }
        if (glavna == null) {
            return;
        }
        List<JsonNode> tekme = new ArrayList<>();
        List<JsonNode> skupineMreze = p.skupineStopnje(glavna.path("id").asLong());
        JsonNode zaTretje = null;
        int kol = 0;
        for (JsonNode g : skupineMreze) {
            for (JsonNode k : p.kolaSkupine(g.path("id").asLong())) {
                if (!jeZaMesto(k)) {
                    kol = Math.max(kol, k.path("order").asInt());
                }
            }
            for (JsonNode t : p.tekmeSkupine(g.path("id").asLong())) {
                if (jeZaMesto(t.path("round"))) {
                    if (zacetekRazpona(t.path("round")) == 3) {
                        zaTretje = t;
                    } else {
                        opozorila.add("Tekma »" + t.path("round").path("name").asText() + "« iz Stupe se ne prenese.");
                    }
                } else {
                    tekme.add(t);
                    kol = Math.max(kol, t.path("round").path("order").asInt());
                }
            }
        }
        if (stopnjaZaTretje != null) {
            for (JsonNode g : p.skupineStopnje(stopnjaZaTretje.path("id").asLong())) {
                for (JsonNode t : p.tekmeSkupine(g.path("id").asLong())) {
                    zaTretje = t;
                }
            }
        }
        if (tekme.stream().allMatch(t -> strani(t).isEmpty())) {
            return; // stopnja obstaja, zreba se ni
        }
        if (skupineMreze.size() > 1) {
            zadrzek = "Izločilni del ima v Stupi več mrež, Turnirko pozna eno.";
            return;
        }
        Map<String, JsonNode> poKljucu = new LinkedHashMap<>();
        for (JsonNode t : tekme) {
            poKljucu.put(Mreza.kljuc(t.path("round").path("order").asInt(), t.path("order").asInt()), t);
        }
        Long[] mesta = new Long[1 << kol];
        for (int m = 1; m <= mesta.length / 2; m++) {
            JsonNode prvoKolo = poKljucu.get(Mreza.kljuc(1, m));
            List<JsonNode> strani = prvoKolo == null ? List.of() : strani(prvoKolo);
            if (strani.size() == 2) {
                mesta[2 * m - 2] = udelezenec(strani.get(0));
                mesta[2 * m - 1] = udelezenec(strani.get(1));
                continue;
            }
            Long prost = strani.size() == 1 ? Long.valueOf(udelezenec(strani.get(0)))
                    : prostiKrog(poKljucu.get(Mreza.kljuc(2, (m + 1) / 2)), m % 2 == 1 ? 1 : 2);
            if (prost == null) {
                zadrzek = "Izločilna mreža v Stupi še ni popolna (" + m + ". par prvega kroga je prazen).";
                return;
            }
            poKljucu.remove(Mreza.kljuc(1, m));
            // igralec s prostim krogom na zunanji strani para, kot ga narise vir
            mesta[m % 2 == 1 ? 2 * m - 2 : 2 * m - 1] = prost;
        }
        Set<Long> razlicni = new LinkedHashSet<>();
        for (Long id : mesta) {
            if (id != null && !razlicni.add(id)) {
                zadrzek = "Isti igralec stoji v izločilni mreži Stupe dvakrat (" + imeUdelezenca(id) + ").";
                return;
            }
        }
        mreza = new Mreza(mesta, poKljucu, zaTretje);
    }

    private static Long prostiKrog(JsonNode drugoKolo, int stran) {
        if (drugoKolo == null) {
            return null;
        }
        for (JsonNode s : strani(drugoKolo)) {
            if (s.path("order").asInt() == stran) {
                return udelezenec(s);
            }
        }
        return null;
    }

    private static boolean jeZaMesto(JsonNode kolo) {
        return kolo.path("configuration").path("is_position_match").asBoolean(false);
    }

    private static int zacetekRazpona(JsonNode kolo) {
        int neposredno = kolo.path("position_range_start").asInt(0);
        return neposredno > 0 ? neposredno : kolo.path("configuration").path("position_range_start").asInt(0);
    }

    // ---------- Pomozno ----------

    static List<JsonNode> strani(JsonNode tekma) {
        return SrecanjaStupe.urejeni(tekma.path("participants")).stream()
                .filter(s -> udelezenec(s) > 0).toList();
    }

    static long udelezenec(JsonNode stran) {
        return stran.path("participant_id").asLong(0);
    }

    static boolean jeOdigrana(JsonNode tekma) {
        return "SCORED".equals(tekma.path("status").asText());
    }

    String imeUdelezenca(long id) {
        JsonNode u = p.udelezenec(id);
        String ime = u == null ? null : UvozOblike.ocisti(u.path("participant_name").asText(null));
        return ime == null ? "udeleženec " + id : ime.replaceAll("\\s+", " ");
    }
}
