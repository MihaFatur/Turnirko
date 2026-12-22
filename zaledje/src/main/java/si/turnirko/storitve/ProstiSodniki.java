/* Okence »Prosti za sojenje« na strani Mize (lastnik 22. 12. 2026; docs/pravila/mize.md):
   kdo ima do svoje naslednje tekme najvec casa. Organizator ga poklice, kadar porazenec,
   ki naj bi sodil, noce ali ne more.

   Cist razred brez Springa in baze, kot PredlogTekem. Cas do naslednje tekme je OCENA:
   vrsta »Na vrsti« se v mislih odigra na vklopljenih mizah v vrstnem redu predloga, vsaka
   tekma traja toliko, kot so v povprecju trajale danasnje. Pocitek se ne uposteva (je le
   prednost v kolu), zato je ocena raje prekratka kot predolga: igralec, ki bi moral sredi
   sojenja igrati, je huja napaka od neizkoriscenega prostega.

   Pravila (lastnik 22. 12. 2026):
   - naprej igralci, ki se igrajo, po prostem casu (kolikokrat so ze sodili, ne steje);
   - igralec, ki je koncal skupino in caka, ali bo napredoval, se igra: prost je najmanj
     do konca skupin svoje kategorije;
   - kdor do svoje tekme nima casa za eno sojenje, ni predlagan;
   - izpadli so na koncu seznama (vidni sele, ko drugih zmanjka), nazadnje koncani prej,
     ker so najverjetneje se v dvorani;
   - kdor igra, sodi ali kot porazenec caka na sojenje, ni prost.
   Igralci ekip niso na seznamu: kdo bo igral srecanje, se do postave ne ve. */
package si.turnirko.storitve;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;
import java.util.Set;

import si.turnirko.modeli.FazaTekme;
import si.turnirko.modeli.IzidTekme;
import si.turnirko.modeli.StatusTekme;
import si.turnirko.storitve.PredlogTekem.Nastavitve;
import si.turnirko.storitve.PredlogTekem.Oseba;
import si.turnirko.storitve.PredlogTekem.Stran;
import si.turnirko.storitve.PredlogTekem.Tekma;
import si.turnirko.storitve.PredlogTekem.Vrsta;

public final class ProstiSodniki {

    /* Okence pokaze dva; ostali so zaloga, ko organizator koga preskoci. */
    static final int NAJVEC = 20;
    /* Trajanje tekme, dokler danes ni vsaj NAJMANJ_VZORCEV odigranih s klicem. */
    static final int PRIVZETO_TRAJANJE_MIN = 20;
    static final int NAJMANJ_VZORCEV = 5;
    static final int TRAJANJE_EKIPNE_MIN = 90;
    /* Tekma, ki traja dlje od ocene, se bo vsak hip koncala. */
    private static final int NAJMANJ_DO_KONCA_MIN = 2;
    /* Ocena se zaokrozi, da se imeni ob osvezitvah (4 s) ne menjata zaradi ene minute. */
    private static final int KORAK_MIN = 5;

    private ProstiSodniki() {}

    /* prostMinut = ocena do naslednje tekme (null = nima vec tekem); koncalOb = konec
       njegove zadnje tekme danes (null = danes se ni igral). */
    public record Prost(Oseba oseba, Integer prostMinut, LocalDateTime koncalOb) {}

    /* izvori = tekma -> tekmi, iz katerih prideta njena udelezenca (izlocilna mreza);
       zNadaljevanjem = kategorije, ki jim po skupinah sledi se en del (mreza, zrebi). */
    public static List<Prost> izracunaj(List<Tekma> tekme, PredlogTekem.Rezultat predlog, Nastavitve nastavitve,
                                        Map<Long, List<Long>> izvori, Set<Long> zNadaljevanjem,
                                        LocalDateTime zdaj) {
        long mizeVRabi = predlog.mize().stream().filter(m -> !m.izklopljena()).count();
        if (mizeVRabi == 0) {
            return List.of();
        }
        int trajanje = trajanje(tekme, zdaj);
        Potek potek = odigraj(tekme, predlog, nastavitve, izvori, trajanje, zdaj);

        Map<Long, Oseba> osebe = new LinkedHashMap<>();
        Map<Long, LocalDateTime> konec = new HashMap<>();
        Set<Long> zaseden = new HashSet<>();
        Set<Long> imaTekmo = new HashSet<>();
        Set<Long> odigral = new HashSet<>();
        for (Tekma t : tekme) {
            if (t.status() == StatusTekme.V_IGRI) {
                t.strani().forEach(s -> s.osebe().forEach(o -> zaseden.add(o.id())));
                if (t.sodnik() != null) {
                    zaseden.add(t.sodnik().id());
                }
            }
            if (t.vrsta() == Vrsta.EKIPNO) {
                continue;
            }
            for (Stran s : t.strani()) {
                for (Oseba o : s.osebe()) {
                    osebe.putIfAbsent(o.id(), o);
                    if (t.status() != StatusTekme.KONCANA) {
                        imaTekmo.add(o.id());
                    } else if (t.igrana()) {
                        konec.merge(o.id(), t.koncanaOb(), (a, b) -> a.isAfter(b) ? a : b);
                        // predaja je lahko poskodba: takega igralca ne klicemo sodit
                        if (t.izid() == IzidTekme.IGRANO
                                && t.koncanaOb().toLocalDate().equals(zdaj.toLocalDate())) {
                            odigral.add(o.id());
                        }
                    }
                }
            }
        }
        predlog.mize().stream().filter(m -> m.cakajociSodnik() != null)
                .forEach(m -> zaseden.add(m.cakajociSodnik().id()));

        Map<Long, Double> prost = new HashMap<>(potek.zacetekOsebe());
        Set<Long> cakaNapredovanje = new HashSet<>();
        cakajociNaNapredovanje(tekme, zNadaljevanjem).forEach((idDogodka, cakajoci) -> {
            double konecSkupin = potek.konecSkupin().getOrDefault(idDogodka, 0.0);
            for (Long id : cakajoci) {
                cakaNapredovanje.add(id);
                prost.merge(id, konecSkupin, Math::min);
            }
        });

        List<Prost> igrajo = new ArrayList<>();
        List<Prost> izpadli = new ArrayList<>();
        for (Oseba o : osebe.values()) {
            if (zaseden.contains(o.id())) {
                continue;
            }
            Double minut = prost.get(o.id());
            if (minut != null && minut >= trajanje) {
                igrajo.add(new Prost(o, (int) (minut / KORAK_MIN) * KORAK_MIN, konec.get(o.id())));
            } else if (minut == null && !imaTekmo.contains(o.id()) && !cakaNapredovanje.contains(o.id())
                    && odigral.contains(o.id())) {
                izpadli.add(new Prost(o, null, konec.get(o.id())));
            }
        }
        Comparator<Prost> nazadnjeKoncaniPrej = Comparator.comparing(Prost::koncalOb,
                Comparator.nullsLast(Comparator.reverseOrder()));
        igrajo.sort(Comparator.comparing(Prost::prostMinut, Comparator.reverseOrder())
                .thenComparing(nazadnjeKoncaniPrej).thenComparing(p -> p.oseba().id()));
        izpadli.sort(nazadnjeKoncaniPrej.thenComparing(p -> p.oseba().id()));
        igrajo.addAll(izpadli);
        return List.copyOf(igrajo.subList(0, Math.min(NAJVEC, igrajo.size())));
    }

    /* Povprecno trajanje danasnjih tekem (od klica do izida). Klic brez izida ali izid,
       vpisan s pulta mnogo pozneje, povprecja ne sme pokvariti, zato meji. */
    static int trajanje(List<Tekma> tekme, LocalDateTime zdaj) {
        List<Long> vzorci = tekme.stream()
                .filter(t -> t.vrsta() != Vrsta.EKIPNO && t.igrana() && t.izid() == IzidTekme.IGRANO
                        && t.poklicanaOb() != null && t.koncanaOb().toLocalDate().equals(zdaj.toLocalDate()))
                .map(t -> Duration.between(t.poklicanaOb(), t.koncanaOb()).toMinutes())
                .filter(m -> m >= 5 && m <= 60)
                .toList();
        return vzorci.size() < NAJMANJ_VZORCEV ? PRIVZETO_TRAJANJE_MIN
                : (int) Math.round(vzorci.stream().mapToLong(Long::longValue).average().orElseThrow());
    }

    /* Kategorija -> igralci, ki so koncali skupino, nadaljevanje pa se ni izzrebano. */
    private static Map<Long, Set<Long>> cakajociNaNapredovanje(List<Tekma> tekme, Set<Long> zNadaljevanjem) {
        Set<Long> izzrebane = new HashSet<>();
        for (Tekma t : tekme) {
            // preneseni izid imajo samo finalne skupine za mesta: predtekmovanje je mimo
            if (t.faza() != FazaTekme.SKUPINA || t.prenesena()) {
                izzrebane.add(t.idDogodka());
            }
        }
        Map<Long, Set<Long>> cakajoci = new HashMap<>();
        for (Tekma t : tekme) {
            if (t.dogodekVTeku() && t.vrsta() != Vrsta.EKIPNO && zNadaljevanjem.contains(t.idDogodka())
                    && !izzrebane.contains(t.idDogodka())) {
                t.strani().forEach(s -> s.osebe().forEach(
                        o -> cakajoci.computeIfAbsent(t.idDogodka(), k -> new HashSet<>()).add(o.id())));
            }
        }
        return cakajoci;
    }

    // ---------- ocena poteka ----------

    /* Minute od zdaj: zacetek prve tekme osebe in konec skupin kategorije. */
    private record Potek(Map<Long, Double> zacetekOsebe, Map<Long, Double> konecSkupin) {}

    private static Potek odigraj(List<Tekma> tekme, PredlogTekem.Rezultat predlog, Nastavitve nastavitve,
                                 Map<Long, List<Long>> izvori, int trajanje, LocalDateTime zdaj) {
        Map<Long, Double> konecTekme = new HashMap<>();
        Map<Long, Double> prostOd = new HashMap<>();
        Map<Long, Double> konecSkupin = new HashMap<>();
        for (Tekma t : tekme) {
            if (t.status() == StatusTekme.KONCANA) {
                konecTekme.put(t.id(), 0.0);
            } else if (t.status() == StatusTekme.V_IGRI && t.miza() != null) {
                double doKonca = doKonca(t, trajanje, zdaj);
                konecTekme.put(t.id(), doKonca);
                udelezenci(t).forEach(k -> prostOd.merge(k, doKonca, Math::max));
                if (t.sodnik() != null) {
                    prostOd.merge(t.sodnik().id(), doKonca, Math::max);
                }
                if (t.faza() == FazaTekme.SKUPINA) {
                    konecSkupin.merge(t.idDogodka(), doKonca, Math::max);
                }
            }
        }
        PriorityQueue<Double> mize = new PriorityQueue<>();
        predlog.mize().stream().filter(m -> !m.izklopljena())
                .forEach(m -> mize.add(m.tekma() == null ? 0.0 : doKonca(m.tekma(), trajanje, zdaj)));

        List<Tekma> vrsta = vrsta(tekme, predlog, nastavitve);
        Map<Long, Double> zacetekOsebe = new HashMap<>();
        while (!vrsta.isEmpty()) {
            double miza = mize.poll();
            Tekma naslednja = null;
            double zacetek = Double.POSITIVE_INFINITY;
            for (Tekma t : vrsta) {
                double mogoca = Math.max(miza, mogocaOd(t, konecTekme, prostOd, izvori));
                if (mogoca < zacetek) {
                    naslednja = t;
                    zacetek = mogoca;
                }
                if (zacetek <= miza) {
                    break;
                }
            }
            if (naslednja == null) {
                break; // ostale cakajo na zreb, ki ga se ni
            }
            vrsta.remove(naslednja);
            double konec = zacetek + (naslednja.vrsta() == Vrsta.EKIPNO ? TRAJANJE_EKIPNE_MIN : trajanje);
            mize.add(konec);
            konecTekme.put(naslednja.id(), konec);
            for (Long kljuc : udelezenci(naslednja)) {
                prostOd.put(kljuc, konec);
                zacetekOsebe.merge(kljuc, zacetek, Math::min);
            }
            if (naslednja.faza() == FazaTekme.SKUPINA) {
                konecSkupin.merge(naslednja.idDogodka(), konec, Math::max);
            }
        }
        return new Potek(zacetekOsebe, konecSkupin);
    }

    private static double doKonca(Tekma t, int trajanje, LocalDateTime zdaj) {
        int vse = t.vrsta() == Vrsta.EKIPNO ? TRAJANJE_EKIPNE_MIN : trajanje;
        long igra = t.poklicanaOb() == null ? 0 : Duration.between(t.poklicanaOb(), zdaj).toMinutes();
        return Math.max(NAJMANJ_DO_KONCA_MIN, vse - igra);
    }

    /* Vrsta predloga in za njo tekme, ki se cakajo na zmagovalca, vse po kolih. Predlog
       tekme zasedenih postavi na konec, a ko se igralec sprosti, tekma skoci nazaj v svoje
       kolo - njegov nasprotnik ima zato manj casa, kot kaze mesto v vrsti. */
    private static List<Tekma> vrsta(List<Tekma> tekme, PredlogTekem.Rezultat predlog, Nastavitve nastavitve) {
        List<Tekma> vrsta = new ArrayList<>(predlog.kandidati().stream().map(PredlogTekem.Kandidat::tekma).toList());
        tekme.stream().filter(t -> t.dogodekVTeku() && t.status() == StatusTekme.CAKA)
                .sorted(Comparator.comparing(Tekma::pozicija).thenComparing(Tekma::id))
                .forEach(vrsta::add);
        Map<Long, Integer> zadnjeKolo = PredlogTekem.zadnjaKolaSkupin(tekme);
        Map<Long, Map<Integer, Integer>> mestoKola = PredlogTekem.mestaKol(zadnjeKolo, nastavitve);
        Map<Long, Integer> rocno = new HashMap<>();
        nastavitve.rocniRed().forEach(id -> rocno.putIfAbsent(id, rocno.size()));
        vrsta.sort(Comparator.comparing((Tekma t) -> rocno.getOrDefault(t.id(), Integer.MAX_VALUE))
                .thenComparing(t -> PredlogTekem.koloPoVrsti(t, zadnjeKolo, mestoKola)));
        return vrsta;
    }

    /* Kdaj so udelezenci na voljo. Neznan udelezenec pride iz izvorne tekme; dokler ta ni
       uvrscena (ali je ni), se tekma ne more zaceti. */
    private static double mogocaOd(Tekma t, Map<Long, Double> konecTekme, Map<Long, Double> prostOd,
                                   Map<Long, List<Long>> izvori) {
        double od = 0;
        List<Long> izvorni = izvori.getOrDefault(t.id(), List.of());
        if (t.strani().size() < 2 && izvorni.isEmpty()) {
            return Double.POSITIVE_INFINITY;
        }
        for (Long izvor : izvorni) {
            od = Math.max(od, konecTekme.getOrDefault(izvor, Double.POSITIVE_INFINITY));
        }
        for (Long kljuc : udelezenci(t)) {
            od = Math.max(od, prostOd.getOrDefault(kljuc, 0.0));
        }
        return od;
    }

    /* Osebe (id) in prijave (negativen id): ekipa pred postavo nima oseb, a ne more
       igrati dveh srecanj hkrati. */
    private static Collection<Long> udelezenci(Tekma t) {
        Set<Long> kljuci = new HashSet<>();
        for (Stran s : t.strani()) {
            kljuci.add(-s.idPrijave());
            s.osebe().forEach(o -> kljuci.add(o.id()));
        }
        return kljuci;
    }
}
