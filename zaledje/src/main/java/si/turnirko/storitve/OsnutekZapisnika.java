/* Pravila osnutka zapisnika na tablici (V91): preverba stanja, ki ga poslje tablica, in
   kaj iz njega sledi. Brez baze, da jih preverijo navadni testi. */
package si.turnirko.storitve;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

import si.turnirko.dto.MenjavaVnos;
import si.turnirko.dto.NizVnos;
import si.turnirko.dto.VnosRezultataSrecanja;
import si.turnirko.dto.ZapisnikTablice;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.modeli.StranEkipe;

final class OsnutekZapisnika {

    private OsnutekZapisnika() {}

    /* Tekma srecanja, kolikor je pravila potrebujejo. uradna = izid je ze v bazi. */
    record TekmaPravila(Long id, int zaporedje, String oznaka, boolean dvojice, boolean uradna,
                        StranEkipe zmagovalec, List<Long> igralca1, List<Long> igralca2) {}

    record Pravila(int nizovZaZmago, Integer prag, Set<Long> kader1, Set<Long> kader2) {}

    /* Izid v nizih: pri znanih tockah iz njih, sicer vpisan samo izid. */
    static int[] nizi(ZapisnikTablice.Tekma t) {
        if (t == null) {
            return new int[] {0, 0};
        }
        if (t.nizi() != null && !t.nizi().isEmpty()) {
            int a = (int) t.nizi().stream().filter(n -> n.tocke1() > n.tocke2()).count();
            return new int[] {a, t.nizi().size() - a};
        }
        return t.nizi1() == null || t.nizi2() == null ? new int[] {0, 0} : new int[] {t.nizi1(), t.nizi2()};
    }

    static boolean jeOdlocena(ZapisnikTablice.Tekma t, int zaZmago) {
        int[] n = nizi(t);
        return Math.max(n[0], n[1]) == zaZmago;
    }

    /* Cista oblika stanja s tablice: samo tekme tega srecanja, ki se niso uradne; nizi po
       pravilih namiznega tenisa; igralci iz kadra svoje ekipe. Cas konca gre v uro
       streznika (zamik) in obstaja samo pri odloceni tekmi. Potrditvi prezivita samo pri
       popolnem zapisniku. */
    static ZapisnikTablice.Stanje preveri(ZapisnikTablice.Stanje stanje, List<TekmaPravila> tekme, Pravila pravila,
                                          List<ZapisnikTablice.Odlocitev> odlocitve, long zamik, long zdaj) {
        Map<Long, TekmaPravila> poId = tekme.stream().collect(Collectors.toMap(TekmaPravila::id, t -> t));
        Set<Long> videne = new HashSet<>();
        List<ZapisnikTablice.Tekma> ciste = new ArrayList<>();
        for (ZapisnikTablice.Tekma t : stanje.tekme()) {
            TekmaPravila p = poId.get(t.id());
            if (p == null) {
                throw new NeveljavenVnosIzjema("Tekma ni del tega srečanja.");
            }
            if (!videne.add(t.id())) {
                throw new NeveljavenVnosIzjema("Tekma je v zapisniku dvakrat.");
            }
            if (!p.uradna()) {
                ciste.add(preveriTekmo(t, p, pravila, zamik, zdaj));
            }
        }
        ciste.sort(Comparator.comparingInt(t -> poId.get(t.id()).zaporedje()));
        ZapisnikTablice.Stanje cisto = new ZapisnikTablice.Stanje(List.copyOf(ciste), false, false);
        boolean popoln = jePopoln(cisto, tekme, pravila, odlocitve);
        return new ZapisnikTablice.Stanje(cisto.tekme(), popoln && stanje.potrditev1(),
                popoln && stanje.potrditev2());
    }

    private static ZapisnikTablice.Tekma preveriTekmo(ZapisnikTablice.Tekma t, TekmaPravila p, Pravila pravila,
                                                      long zamik, long zdaj) {
        List<NizVnos> nizi = t.nizi() == null ? List.of() : List.copyOf(t.nizi());
        Integer d1 = null;
        Integer d2 = null;
        if (!nizi.isEmpty()) {
            for (NizVnos n : nizi) {
                if (n.tocke1() == null || n.tocke2() == null || n.tocke1() > NapraveStoritev.NAJVEC_TOCK
                        || n.tocke2() > NapraveStoritev.NAJVEC_TOCK) {
                    throw new NeveljavenVnosIzjema("Točke niza niso veljavne.");
                }
            }
            int[] dobljeni = nizi(t);
            NiziPravila.preveri(nizi, dobljeni[0], dobljeni[1], pravila.nizovZaZmago());
        } else if (t.nizi1() != null && t.nizi2() != null) {
            if (Math.max(t.nizi1(), t.nizi2()) != pravila.nizovZaZmago()
                    || Math.min(t.nizi1(), t.nizi2()) >= pravila.nizovZaZmago()) {
                throw new NeveljavenVnosIzjema("Izid " + t.nizi1() + " : " + t.nizi2() + " ni mogoč.");
            }
            d1 = t.nizi1();
            d2 = t.nizi2();
        }
        List<Long> igralca1 = igralci(t.igralca1(), p, p.igralca1(), pravila.kader1());
        List<Long> igralca2 = igralci(t.igralca2(), p, p.igralca2(), pravila.kader2());
        ZapisnikTablice.Tekma cista = new ZapisnikTablice.Tekma(t.id(), nizi, d1, d2, null, igralca1, igralca2);
        Long konec = !jeOdlocena(cista, pravila.nizovZaZmago()) ? null
                : t.koncanaOb() == null ? zdaj : Math.min(t.koncanaOb() + zamik, zdaj);
        return new ZapisnikTablice.Tekma(t.id(), nizi, d1, d2, konec, igralca1, igralca2);
    }

    /* Igralci po menjavi; null, ko se od postave ne razlikujejo. Vrstni red v paru ne
       pomeni nicesar. */
    private static List<Long> igralci(List<Long> novi, TekmaPravila p, List<Long> izPostave, Set<Long> kader) {
        if (novi == null || (novi.size() == izPostave.size() && new HashSet<>(novi).equals(new HashSet<>(izPostave)))) {
            return null;
        }
        if (novi.size() != (p.dvojice() ? 2 : 1) || novi.stream().anyMatch(Objects::isNull)
                || new HashSet<>(novi).size() != novi.size()) {
            throw new NeveljavenVnosIzjema(p.dvojice() ? "Za dvojice sta potrebna dva različna igralca."
                    : "Za tekmo " + p.oznaka() + " je potreben en igralec.");
        }
        if (!kader.containsAll(novi)) {
            throw new NeveljavenVnosIzjema("Igralec ni v kadru ekipe.");
        }
        return List.copyOf(novi);
    }

    /* Odigrana tekma osnutka (ali odlocitev organizatorja) s casom konca. */
    record Odlocena(TekmaPravila tekma, ZapisnikTablice.Tekma vpis, ZapisnikTablice.Odlocitev odlocitev,
                    StranEkipe zmagovalec, long ob) {}

    /* Tekme, ki v srecanju STEJEJO, v vrstnem redu, v katerem jih je treba zapisati.

       Brez praga zmag se odigrajo vse, po zaporedju. S pragom po casu konca: na dveh mizah
       se sedma tekma lahko konca pred sesto in srecanje odloci. Tekma, koncana po
       odlocitvi, ne steje - v zapisniku ostane neodigrana. */
    static List<Odlocena> stete(ZapisnikTablice.Stanje stanje, List<TekmaPravila> tekme, Pravila pravila,
                                List<ZapisnikTablice.Odlocitev> odlocitve) {
        Map<Long, ZapisnikTablice.Tekma> vpisi = stanje.tekme().stream()
                .collect(Collectors.toMap(ZapisnikTablice.Tekma::id, t -> t));
        Map<Long, ZapisnikTablice.Odlocitev> poId = odlocitve.stream()
                .collect(Collectors.toMap(ZapisnikTablice.Odlocitev::idTekme, o -> o, (a, b) -> b));
        List<Odlocena> odlocene = new ArrayList<>();
        int z1 = 0;
        int z2 = 0;
        for (TekmaPravila t : tekme) {
            if (t.uradna()) {
                if (t.zmagovalec() == StranEkipe.DOMACI) z1++;
                else if (t.zmagovalec() == StranEkipe.GOST) z2++;
                continue;
            }
            ZapisnikTablice.Tekma vpis = vpisi.get(t.id());
            ZapisnikTablice.Odlocitev odlocitev = poId.get(t.id());
            if (odlocitev != null) {
                odlocene.add(new Odlocena(t, vpis, odlocitev, odlocitev.zmagovalec(), odlocitev.ob()));
            } else if (jeOdlocena(vpis, pravila.nizovZaZmago())) {
                int[] n = nizi(vpis);
                odlocene.add(new Odlocena(t, vpis, null, n[0] > n[1] ? StranEkipe.DOMACI : StranEkipe.GOST,
                        vpis.koncanaOb() == null ? Long.MAX_VALUE : vpis.koncanaOb()));
            }
        }
        if (pravila.prag() == null) {
            odlocene.sort(Comparator.comparingInt(o -> o.tekma().zaporedje()));
            return odlocene;
        }
        odlocene.sort(Comparator.comparingLong(Odlocena::ob).thenComparingInt(o -> o.tekma().zaporedje()));
        List<Odlocena> stete = new ArrayList<>();
        for (Odlocena o : odlocene) {
            if (Math.max(z1, z2) >= pravila.prag()) {
                break;
            }
            stete.add(o);
            if (o.zmagovalec() == StranEkipe.DOMACI) z1++;
            else z2++;
        }
        return stete;
    }

    /* Dobljene tekme obeh ekip: uradne in stete iz osnutka. */
    static int[] dobljene(ZapisnikTablice.Stanje stanje, List<TekmaPravila> tekme, Pravila pravila,
                          List<ZapisnikTablice.Odlocitev> odlocitve) {
        int[] d = {0, 0};
        for (TekmaPravila t : tekme) {
            if (t.uradna() && t.zmagovalec() != null) {
                d[t.zmagovalec() == StranEkipe.DOMACI ? 0 : 1]++;
            }
        }
        for (Odlocena o : stete(stanje, tekme, pravila, odlocitve)) {
            d[o.zmagovalec() == StranEkipe.DOMACI ? 0 : 1]++;
        }
        return d;
    }

    /* Zapisnik je popoln, ko je srecanje odloceno (prag zmag) ali so odlocene vse tekme. */
    static boolean jePopoln(ZapisnikTablice.Stanje stanje, List<TekmaPravila> tekme, Pravila pravila,
                            List<ZapisnikTablice.Odlocitev> odlocitve) {
        int[] d = dobljene(stanje, tekme, pravila, odlocitve);
        return d[0] + d[1] == tekme.size() || (pravila.prag() != null && Math.max(d[0], d[1]) >= pravila.prag());
    }

    /* Vnosi za SrecanjeStoritev v vrstnem redu zapisa. Menjava pri tekmi, ki ne steje, ni
       del zapisnika; pri zapisniku, ki ga prevzame organizator (tudiNeodigrane), ostane -
       tekma se bo se igrala s tema igralcema. */
    static List<SrecanjeStoritev.TekmaZapisnika> vnosi(ZapisnikTablice.Stanje stanje, List<TekmaPravila> tekme,
                                                       Pravila pravila,
                                                       List<ZapisnikTablice.Odlocitev> odlocitve,
                                                       boolean tudiNeodigrane) {
        List<SrecanjeStoritev.TekmaZapisnika> vnosi = new ArrayList<>();
        Set<Long> zapisane = new HashSet<>();
        for (Odlocena o : stete(stanje, tekme, pravila, odlocitve)) {
            zapisane.add(o.tekma().id());
            vnosi.add(new SrecanjeStoritev.TekmaZapisnika(o.tekma().id(), menjava(o.tekma(), o.vpis()), izid(o)));
        }
        if (tudiNeodigrane) {
            Map<Long, TekmaPravila> poId = tekme.stream().collect(Collectors.toMap(TekmaPravila::id, t -> t));
            for (ZapisnikTablice.Tekma t : stanje.tekme()) {
                MenjavaVnos menjava = menjava(poId.get(t.id()), t);
                if (menjava != null && !zapisane.contains(t.id())) {
                    vnosi.add(new SrecanjeStoritev.TekmaZapisnika(t.id(), menjava, null));
                }
            }
        }
        return vnosi;
    }

    private static VnosRezultataSrecanja izid(Odlocena o) {
        if (o.odlocitev() != null) {
            return new VnosRezultataSrecanja(o.odlocitev().vrsta(), null, null, o.odlocitev().zmagovalec(), List.of());
        }
        int[] n = nizi(o.vpis());
        return new VnosRezultataSrecanja(null, n[0], n[1], null, o.vpis().nizi() == null ? List.of() : o.vpis().nizi());
    }

    private static MenjavaVnos menjava(TekmaPravila p, ZapisnikTablice.Tekma t) {
        if (t == null || (t.igralca1() == null && t.igralca2() == null)) {
            return null;
        }
        List<Long> d = t.igralca1() == null ? p.igralca1() : t.igralca1();
        List<Long> g = t.igralca2() == null ? p.igralca2() : t.igralca2();
        return new MenjavaVnos(d.get(0), d.size() > 1 ? d.get(1) : null, g.get(0), g.size() > 1 ? g.get(1) : null);
    }
}
