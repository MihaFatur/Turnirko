/* Iz odigranih tekem srecanja sestavi zapisnik, kot bi ga vpisal organizator:
   zacetno postavo in menjave.

   Stupa zacetne postave ne pove, samo kdo je katero tekmo igral. Postava je zato
   tista razporeditev igralcev na mesta A/B/C oz. X/Y/Z, ki se z odigranimi
   tekmami ujema najveckrat; kjer je tekmo igral kdo drug, je to menjava.
   Neodigrane tekme (srecanje je bilo ze odloceno) odlocajo samo med enako dobrimi
   postavami - v njih so pri viru igralci vpisani, a niso igrali. */
package si.turnirko.uvoz.stupa;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import si.turnirko.dto.MenjavaVnos;
import si.turnirko.dto.PostavaVnos;
import si.turnirko.dto.VnosRezultataSrecanja;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.modeli.FormatSrecanja;
import si.turnirko.modeli.StranEkipe;
import si.turnirko.modeli.TipTekmeSrecanja;

record NacrtZapisnika(PostavaVnos postava, List<Vnos> vnosi) {

    /* Tekma srecanja z igralci Turnirka; izid je null pri neodigrani. */
    record Igra(int zaporedje, List<Long> domaci, List<Long> gost, VnosRezultataSrecanja izid) {
        boolean odigrana() {
            return izid != null;
        }
    }

    /* Vpis ene odigrane tekme; menjava je null, kadar jo igrata igralca iz postave. */
    record Vnos(int zaporedje, MenjavaVnos menjava, VnosRezultataSrecanja izid) {}

    private record Nastop(String mesto, long igralec, int utez) {}

    private static final int UTEZ_ODIGRANE = 100;

    static NacrtZapisnika sestavi(FormatSrecanja format, List<Igra> igre) {
        List<FormatSrecanja.MestoTekme> razpored = format.razpored();
        List<Nastop> domaci = new ArrayList<>();
        List<Nastop> gost = new ArrayList<>();
        List<Long> parDomaci = List.of();
        List<Long> parGost = List.of();
        for (Igra i : igre) {
            FormatSrecanja.MestoTekme m = mesto(razpored, i);
            int naStran = m.tip() == TipTekmeSrecanja.DVOJICE ? 2 : 1;
            if (i.domaci().size() != naStran || i.gost().size() != naStran) {
                throw new DomenskaIzjema(i.zaporedje() + ". tekma pri Stupi nima "
                        + (naStran == 2 ? "po dveh igralcev" : "po enega igralca") + " na strani");
            }
            if (naStran == 2) {
                parDomaci = i.domaci();
                parGost = i.gost();
            } else {
                int utez = i.odigrana() ? UTEZ_ODIGRANE : 1;
                domaci.add(new Nastop(m.domaci(), i.domaci().get(0), utez));
                gost.add(new Nastop(m.gost(), i.gost().get(0), utez));
            }
        }
        Map<String, Long> postavaDomaci = postava(format.pozicijeDomaci(), domaci, parDomaci, "domači");
        Map<String, Long> postavaGost = postava(format.pozicijeGost(), gost, parGost, "gostujoči");

        List<PostavaVnos.MestoVnos> mesta = new ArrayList<>();
        dodajMesta(mesta, StranEkipe.DOMACI, format.pozicijeDomaci(), postavaDomaci, parDomaci);
        dodajMesta(mesta, StranEkipe.GOST, format.pozicijeGost(), postavaGost, parGost);

        List<Vnos> vnosi = new ArrayList<>();
        for (Igra i : igre) {
            if (!i.odigrana()) {
                continue;
            }
            FormatSrecanja.MestoTekme m = mesto(razpored, i);
            MenjavaVnos menjava = null;
            if (m.tip() == TipTekmeSrecanja.POSAMICNA
                    && (!postavaDomaci.get(m.domaci()).equals(i.domaci().get(0))
                    || !postavaGost.get(m.gost()).equals(i.gost().get(0)))) {
                menjava = new MenjavaVnos(i.domaci().get(0), null, i.gost().get(0), null);
            }
            vnosi.add(new Vnos(i.zaporedje(), menjava, i.izid()));
        }
        return new NacrtZapisnika(new PostavaVnos(mesta), vnosi);
    }

    private static FormatSrecanja.MestoTekme mesto(List<FormatSrecanja.MestoTekme> razpored, Igra i) {
        if (i.zaporedje() < 1 || i.zaporedje() > razpored.size()) {
            throw new DomenskaIzjema(i.zaporedje() + ". tekme srečanje te lige nima");
        }
        return razpored.get(i.zaporedje() - 1);
    }

    private static void dodajMesta(List<PostavaVnos.MestoVnos> mesta, StranEkipe stran, List<String> pozicije,
                                   Map<String, Long> postava, List<Long> par) {
        for (String p : pozicije) {
            Long igralec = postava.get(p);
            mesta.add(new PostavaVnos.MestoVnos(stran, p, igralec, par.contains(igralec)));
        }
    }

    /* Razporeditev igralcev na mesta, ki se z nastopi ujema najveckrat in vsebuje
       par za dvojice. */
    private static Map<String, Long> postava(List<String> pozicije, List<Nastop> nastopi, List<Long> par,
                                             String ekipa) {
        Set<Long> igralci = new LinkedHashSet<>(par);
        nastopi.forEach(n -> igralci.add(n.igralec()));
        if (igralci.size() < pozicije.size()) {
            throw new DomenskaIzjema("v zapisniku pri Stupi " + (ekipa.equals("domači") ? "ima domača" : "ima gostujoča")
                    + " ekipa samo " + igralci.size() + " od " + pozicije.size() + " igralcev postave");
        }
        Iskanje iskanje = new Iskanje(pozicije, nastopi, par);
        iskanje.razporedi(new ArrayList<>(igralci), new ArrayList<>());
        if (iskanje.najboljsa == null) {
            throw new DomenskaIzjema("para za dvojice (" + ekipa + ") ni mogoče umestiti v postavo");
        }
        Map<String, Long> r = new HashMap<>();
        for (int i = 0; i < pozicije.size(); i++) {
            r.put(pozicije.get(i), iskanje.najboljsa.get(i));
        }
        return r;
    }

    /* Vse razporeditve (najvec nekaj deset: 3 mesta, redko vec kot 5 igralcev). */
    private static final class Iskanje {
        private final List<String> pozicije;
        private final List<Nastop> nastopi;
        private final List<Long> par;
        private List<Long> najboljsa;
        private int najvec = -1;

        Iskanje(List<String> pozicije, List<Nastop> nastopi, List<Long> par) {
            this.pozicije = pozicije;
            this.nastopi = nastopi;
            this.par = par;
        }

        void razporedi(List<Long> prosti, List<Long> izbrani) {
            if (izbrani.size() == pozicije.size()) {
                if (izbrani.containsAll(par)) {
                    int ujemanje = nastopi.stream()
                            .filter(n -> izbrani.get(pozicije.indexOf(n.mesto())) == n.igralec())
                            .mapToInt(Nastop::utez).sum();
                    if (ujemanje > najvec) {
                        najvec = ujemanje;
                        najboljsa = List.copyOf(izbrani);
                    }
                }
                return;
            }
            for (int i = 0; i < prosti.size(); i++) {
                List<Long> ostali = new ArrayList<>(prosti);
                izbrani.add(ostali.remove(i));
                razporedi(ostali, izbrani);
                izbrani.remove(izbrani.size() - 1);
            }
        }
    }
}
