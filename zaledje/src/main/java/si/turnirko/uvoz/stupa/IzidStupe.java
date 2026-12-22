/* Izid ene tekme v Stupi, obrnjen na strani Turnirkove tekme (prva stran je prijava1,
   ne glede na to, na kateri strani stoji igralec pri viru). */
package si.turnirko.uvoz.stupa;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

import com.fasterxml.jackson.databind.JsonNode;

import si.turnirko.dto.NizVnos;
import si.turnirko.dto.VnosRezultata;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.modeli.IzidTekme;
import si.turnirko.storitve.NiziPravila;

record IzidStupe(boolean prviZmagal, int nizi1, int nizi2, boolean brezBoja, List<NizVnos> tocke, int steviloNizov) {

    /* null, kadar tekma v Stupi nima izida ali ni med tema udelezencema. */
    static IzidStupe beri(JsonNode tekma, Long udelezenec1, Long udelezenec2) {
        List<JsonNode> strani = ZrebStupe.strani(tekma);
        if (!ZrebStupe.jeOdigrana(tekma) || strani.size() != 2 || udelezenec1 == null || udelezenec2 == null) {
            return null;
        }
        long a = ZrebStupe.udelezenec(strani.get(0));
        long b = ZrebStupe.udelezenec(strani.get(1));
        boolean obrnjena = a == udelezenec2 && b == udelezenec1;
        if (!obrnjena && !(a == udelezenec1 && b == udelezenec2)) {
            return null;
        }
        JsonNode prva = strani.get(obrnjena ? 1 : 0);
        JsonNode druga = strani.get(obrnjena ? 0 : 1);
        int n1 = prva.path("sets_won").asInt();
        int n2 = druga.path("sets_won").asInt();
        long zmagovalec = tekma.path("winner").asLong(0);
        if (zmagovalec != udelezenec1 && zmagovalec != udelezenec2) {
            if (n1 == n2) {
                return null;
            }
            zmagovalec = n1 > n2 ? udelezenec1 : udelezenec2;
        }
        List<NizVnos> tocke = new ArrayList<>();
        for (int i = 0; i < Math.min(prva.path("points").size(), druga.path("points").size()); i++) {
            int t1 = prva.path("points").path(i).asInt();
            int t2 = druga.path("points").path(i).asInt();
            if (t1 + t2 > 0) {
                tocke.add(new NizVnos(t1, t2));
            }
        }
        boolean brezBoja = prva.path("walkover").asBoolean(false) || druga.path("walkover").asBoolean(false);
        return new IzidStupe(zmagovalec == udelezenec1, n1, n2, brezBoja, tocke,
                SrecanjaStupe.steviloNizov(prva.path("sets").size()));
    }

    /* Vnos po isti poti kot rocni vpis. Tekma brez polnega stevila nizov je predaja;
       neveljavne tocke se izpustijo, izid po nizih ostane. */
    VnosRezultata vVnos() {
        int stran = prviZmagal ? 1 : 2;
        if (brezBoja) {
            return new VnosRezultata(IzidTekme.BREZ_BOJA, null, null, stran, null);
        }
        int zaZmago = steviloNizov / 2 + 1;
        if ((prviZmagal ? nizi1 : nizi2) != zaZmago) {
            return new VnosRezultata(IzidTekme.PREDAJA, nizi1, nizi2, stran, null);
        }
        List<NizVnos> veljavne = tocke;
        try {
            NiziPravila.preveri(tocke, nizi1, nizi2, zaZmago);
        } catch (NeveljavenVnosIzjema e) {
            veljavne = null;
        }
        return new VnosRezultata(IzidTekme.IGRANO, nizi1, nizi2, null, veljavne);
    }

    String opis() {
        if (brezBoja) {
            return "brez boja, zmaga " + (prviZmagal ? "prvega" : "drugega");
        }
        return nizi1 + ":" + nizi2 + (tocke.isEmpty() ? "" : " ("
                + tocke.stream().map(n -> n.tocke1() + ":" + n.tocke2()).collect(Collectors.joining(", ")) + ")");
    }
}
