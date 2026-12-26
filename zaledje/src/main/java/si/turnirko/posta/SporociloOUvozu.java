/* E-posta adminu po samodejnem uvozu iz Stupe (SamodejniUvozStoritev): najprej, kaj caka
   na odlocitev, nato kaj je bilo zapisano, na koncu obvestila (izida se ni, razlike).

   Gre po VSAKEM zagonu urnika, tudi ko ni bilo nicesar novega: sporocilo, ki izostane, je
   edini znak, da uvoz ne tece vec. Imena igralcev so v njem samo, kjer jih admin
   potrebuje za odlocitev; datumov rojstva ni. */
package si.turnirko.posta;

import static si.turnirko.posta.PostniOkvir.*;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import si.turnirko.dto.PorociloSamodejnegaUvozaDto;
import si.turnirko.dto.PorociloSamodejnegaUvozaDto.Stanje;
import si.turnirko.dto.PorociloSamodejnegaUvozaDto.Turnir;

public final class SporociloOUvozu {

    private static final DateTimeFormatter DATUM = DateTimeFormatter.ofPattern("d. M. yyyy");
    private static final DateTimeFormatter KRATEK = DateTimeFormatter.ofPattern("d. M.");
    /* Daljsi seznam v posti nihce ne prebere; celoten je na strani /uvoz. */
    private static final int NAJVEC_VRSTIC = 60;

    /* Sklop porocila v obeh razlicicah sporocila: naslov in vrstice "kaj" + "pripis". */
    private record Sklop(String naslov, List<String[]> vrstice) {}

    private SporociloOUvozu() {}

    public static SporocilaPoste.Besedilo sestavi(PorociloSamodejnegaUvozaDto p, String koren) {
        List<Sklop> sklopi = sklopi(p);
        String naslovUvoza = koren + "/uvoz";
        return new SporocilaPoste.Besedilo(zadeva(p), besedilo(p, sklopi, naslovUvoza),
                html(p, sklopi, naslovUvoza), Map.of());
    }

    static String zadeva(PorociloSamodejnegaUvozaDto p) {
        return "Turnirko: uvoz iz Stupe " + (p.napaka() != null ? "ni uspel v celoti" : povzetek(p));
    }

    /* "· 36 srečanj, 2 turnirja · 1 čaka na odločitev". */
    private static String povzetek(PorociloSamodejnegaUvozaDto p) {
        int srecanj = p.vpisanihSrecanj();
        int turnirjev = p.turnirji(Stanje.UVOZEN).size();
        List<String> deli = new ArrayList<>();
        if (srecanj > 0) {
            deli.add(sklanjaj(srecanj, "srečanje", "srečanji", "srečanja", "srečanj"));
        }
        if (turnirjev > 0) {
            deli.add(sklanjaj(turnirjev, "turnir", "turnirja", "turnirji", "turnirjev"));
        }
        int caka = caka(p).size();
        return "· " + (deli.isEmpty() ? "nič novega" : String.join(", ", deli))
                + (caka == 0 ? "" : " · " + sklanjaj(caka, "odločitev čaka", "odločitvi čakata", "odločitve čakajo",
                "odločitev čaka"));
    }

    private static String sklanjaj(int n, String ena, String dve, String tri, String pet) {
        int ostanek = n % 100;
        return n + " " + (ostanek == 1 ? ena : ostanek == 2 ? dve : ostanek == 3 || ostanek == 4 ? tri : pet);
    }

    // ---------- Vsebina ----------

    private static List<Sklop> sklopi(PorociloSamodejnegaUvozaDto p) {
        List<Sklop> r = new ArrayList<>();
        if (p.napaka() != null) {
            dodaj(r, "Kaj ni uspelo", List.<String[]>of(new String[] {p.napaka(), ""}));
        }
        dodaj(r, "Čaka na odločitev", caka(p));

        List<String[]> srecanja = new ArrayList<>();
        List<String[]> novi = new ArrayList<>();
        List<String[]> brezIzida = new ArrayList<>();
        List<String[]> opombe = new ArrayList<>();
        for (PorociloSamodejnegaUvozaDto.Liga l : p.lige()) {
            l.vpisana().forEach(s -> {
                srecanja.add(new String[] {s.ekipi() + "  " + s.izid(), l.ime()});
                s.noviIgralci().forEach(i -> novi.add(new String[] {i, s.ekipi()}));
            });
            l.brezIzida().forEach(s -> brezIzida.add(new String[] {s, l.ime()}));
            l.opombe().forEach(o -> opombe.add(new String[] {o, l.ime()}));
        }
        dodaj(r, "Vpisana srečanja", srecanja);
        List<String[]> uvozeni = new ArrayList<>();
        for (Turnir t : p.turnirji(Stanje.UVOZEN)) {
            uvozeni.add(new String[] {t.ime(), dan(t.datum())
                    + (t.razlogi().isEmpty() ? "" : " · " + String.join(" ", t.razlogi()))});
            t.noviIgralci().forEach(i -> novi.add(new String[] {i, t.ime()}));
        }
        dodaj(r, "Uvoženi turnirji", uvozeni);
        dodaj(r, "Novi igralci v šifrantu", novi);
        p.turnirji(Stanje.CAKA_IZIDE).forEach(t -> brezIzida.add(new String[] {t.ime(), String.join(" ", t.razlogi())}));
        dodaj(r, "Izida pri Stupi še ni", brezIzida);
        List<String[]> drugace = new ArrayList<>();
        p.turnirji(Stanje.SPREMENJEN).forEach(t -> drugace.add(new String[] {t.ime(), String.join(" ", t.razlogi())}));
        p.noveRazlike().forEach(x -> drugace.add(new String[] {x, ""}));
        dodaj(r, "Stupa ima drugače kot Turnirko", drugace);
        p.opombe().forEach(o -> opombe.add(new String[] {o, ""}));
        dodaj(r, "Opombe", opombe);
        return r;
    }

    private static List<String[]> caka(PorociloSamodejnegaUvozaDto p) {
        List<String[]> r = new ArrayList<>();
        p.turnirji(Stanje.CAKA_ADMINA).forEach(t -> r.add(new String[] {t.ime(), String.join(" ", t.razlogi())}));
        for (PorociloSamodejnegaUvozaDto.Liga l : p.lige()) {
            if (l.napaka() != null) {
                r.add(new String[] {l.ime(), l.napaka()});
            }
            l.cakajo().forEach(c -> r.add(new String[] {c.kaj(), l.ime() + ": " + c.razlog()}));
        }
        return r;
    }

    private static void dodaj(List<Sklop> sklopi, String naslov, List<String[]> vrstice) {
        if (vrstice.isEmpty()) {
            return;
        }
        List<String[]> prikazane = new ArrayList<>(vrstice.subList(0, Math.min(NAJVEC_VRSTIC, vrstice.size())));
        if (vrstice.size() > NAJVEC_VRSTIC) {
            prikazane.add(new String[] {"… in še " + (vrstice.size() - NAJVEC_VRSTIC), ""});
        }
        sklopi.add(new Sklop(naslov, prikazane));
    }

    private static String dan(LocalDate d) {
        return d == null ? "" : d.format(KRATEK);
    }

    // ---------- Navadno besedilo ----------

    private static String besedilo(PorociloSamodejnegaUvozaDto p, List<Sklop> sklopi, String naslovUvoza) {
        StringBuilder b = new StringBuilder("TURNIRKO · samodejni uvoz iz Stupe\n\n");
        b.append(naslov(p)).append('\n').append(p.zacetek().format(DATUM)).append("\n\n");
        for (Sklop s : sklopi) {
            b.append(s.naslov().toUpperCase()).append('\n');
            s.vrstice().forEach(v -> b.append("- ").append(vVrsto(v[0]))
                    .append(v[1].isBlank() ? "" : " (" + vVrsto(v[1]) + ")").append('\n'));
            b.append('\n');
        }
        return b.append("Odpri uvoz: ").append(naslovUvoza).append("\n\n").append(dno()).append('\n').toString();
    }

    // ---------- HTML ----------

    private static String html(PorociloSamodejnegaUvozaDto p, List<Sklop> sklopi, String naslovUvoza) {
        StringBuilder h = zacetek(zadeva(p), "", naslov(p));
        vrstica(h, glava("obvestilo za admina"), "padding:0 0 26px;");
        vrstica(h, "<div style=\"font-family:" + NASLOV + ";font-size:30px;line-height:1.15;font-weight:700;"
                + "letter-spacing:-0.5px;margin:0 0 8px;\">" + e(naslov(p)) + "</div><div style=\"font-family:" + MONO
                + ";font-size:13px;color:" + CRNILO_3 + ";\">samodejni uvoz iz Stupe · "
                + p.zacetek().format(DATUM) + "</div>", "padding:0 0 6px;");
        for (Sklop s : sklopi) {
            StringBuilder t = new StringBuilder(naslovSklopa(e(s.naslov()))).append(tabela());
            s.vrstice().forEach(v -> t.append("<tr>").append(celica("word-break:break-word;overflow-wrap:anywhere;",
                    e(vVrsto(v[0])) + (v[1].isBlank() ? "" : "<div style=\"font-size:13px;color:" + CRNILO_3 + ";\">"
                            + e(vVrsto(v[1])) + "</div>"))).append("</tr>"));
            vrstica(h, t.append("</table>").toString(), sklop());
        }
        vrstica(h, "<a href=\"" + e(naslovUvoza) + "\" style=\"display:inline-block;background:" + MODRA
                + ";color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:12px 18px;"
                + "border-radius:0;\">Odpri uvoz →</a>", sklop());
        vrstica(h, "<p style=\"margin:0;font-size:13px;line-height:1.6;color:" + CRNILO_3 + ";\">" + e(dno())
                + "</p>" + pasek(), "padding:32px 0 0;");
        return konec(h);
    }

    private static String naslov(PorociloSamodejnegaUvozaDto p) {
        if (p.napaka() != null) {
            return "Uvoz ni uspel v celoti";
        }
        return p.vpisanihSrecanj() == 0 && p.turnirji(Stanje.UVOZEN).isEmpty()
                ? "Nič novega za uvoz" : "Izidi vikenda so vpisani";
    }

    private static String dno() {
        return "To sporočilo pošlje Turnirko po vsakem samodejnem uvozu iz Stupe. Kar ni bilo nedvoumno, ni"
                + " zapisano; naslednji uvoz poskusi znova.";
    }

    /* Imena pridejo iz zunanjega vira: krmilni znaki so presledki (kot SporociloAdminu). */
    private static String vVrsto(String besedilo) {
        return besedilo == null ? "" : besedilo.replaceAll("\\p{Cntrl}", " ").trim();
    }
}
