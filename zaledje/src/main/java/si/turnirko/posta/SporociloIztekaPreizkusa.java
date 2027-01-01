/* E-posta ob izteku preizkusa Premium (PonudbaPoPreizkusuStoritev, V90): kaj je od
   zdaj zaklenjeno, kaj ostane brezplacno in koda za popust, ki velja 24 ur.

   Isti okvir kot ostala HTML sporocila (PostniOkvir, DESIGN.md: crte namesto kartic,
   radij 0, modra samo za dejanje). Seznam zaklenjenega mora drzati do besede: vsaka
   vrstica je pravica iz NarocninaStoritev.imaPremium oz. imaSirokoSpremljanje - ce se
   pravice Premium spremenijo, spremeni tudi seznam.

   Cene in rok pridejo ze izracunani, sporocilo nicesar ne racuna. Povezava vodi na
   stalno stran brez parametrov: koda je vezana na racun in stran jo pozna sama. */
package si.turnirko.posta;

import static si.turnirko.posta.PostniOkvir.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

public final class SporociloIztekaPreizkusa {

    private static final DateTimeFormatter DATUM = DateTimeFormatter.ofPattern("d. M. yyyy");
    private static final DateTimeFormatter URA = DateTimeFormatter.ofPattern("HH.mm");

    private static final String ZADEVA = "Turnirko: preizkus Premium je potekel";
    private static final String STIK = "info@turnirko-nt.si";

    /* Redna cena in prvo placilo po popustu. */
    public record Cena(double redna, double prvoPlacilo) {}

    /* veljaDo je ze v slovenskem casu. */
    public record Podatki(LocalDate konecPreizkusa, String koda, int odstotek, LocalDateTime veljaDo,
                          Cena letno, Cena mesecno, String naslovNarocnine) {}

    private record Izguba(String ime, String opis) {}

    private static final List<Izguba> ZAKLENJENO = List.of(
            new Izguba("Forma in nasprotniki", "zadnjih deset tekem in izid proti vsakemu nasprotniku"),
            new Izguba("Napoved tekme", "verjetnost zmage pred dvobojem"),
            new Izguba("Nizi, točke in razrezi", "dobljeni nizi, tesne končnice, razrez po sezoni in kategoriji"),
            new Izguba("Domača stran po meri", "tvoja ekipa v tabeli lige in turnirji, izbrani zate"),
            new Izguba("Obvestila in koledar", "e-pošta po turnirju, obvestila v telefon, osebni koledar tekem"),
            new Izguba("Spremljanje več igralcev", "brezplačno spremljaš enega"),
            new Izguba("Profilna slika", "skrita, dokler Premium ni spet vklopljen"));

    private static final String OSTANE =
            "Rating, zgodovina tekem, profil, spremljanje lig in e-pošta po kolu ostanejo brezplačni.";

    private SporociloIztekaPreizkusa() {}

    public static SporocilaPoste.Besedilo sestavi(Podatki p) {
        String zadeva = ZADEVA + ", " + p.odstotek() + " % popusta velja 24 ur";
        return new SporocilaPoste.Besedilo(zadeva, besedilo(p), html(zadeva, p), java.util.Map.of());
    }

    // ---------- navadno besedilo ----------

    private static String besedilo(Podatki p) {
        StringBuilder b = new StringBuilder();
        b.append("Brezplačni preizkus Igralca Premium je potekel ").append(p.konecPreizkusa().format(DATUM))
                .append(". Račun ostane, te funkcije pa so od zdaj zaklenjene:\n\n");
        for (Izguba i : ZAKLENJENO) {
            b.append("- ").append(i.ime()).append(": ").append(i.opis()).append('\n');
        }
        b.append('\n').append(OSTANE).append("\n\n")
                .append("OBDRŽI PREMIUM, ").append(p.odstotek()).append(" % CENEJE\n\n")
                .append("Koda: ").append(p.koda()).append('\n')
                .append("Velja 24 ur, do ").append(rok(p)).append(".\n\n")
                .append("Letno: ").append(znesek(p.letno().prvoPlacilo())).append(" namesto ")
                .append(znesek(p.letno().redna())).append('\n')
                .append("Mesečno: ").append(znesek(p.mesecno().prvoPlacilo())).append(" namesto ")
                .append(znesek(p.mesecno().redna())).append("\n\n")
                .append("Popust je že upoštevan na strani Naročnina, kode ni treba vpisati:\n\n    ")
                .append(p.naslovNarocnine()).append("\n\n")
                .append(pogoji()).append("\n\n")
                .append(dno()).append('\n');
        return b.toString();
    }

    // ---------- HTML ----------

    private static String html(String zadeva, Podatki p) {
        StringBuilder h = zacetek(zadeva, null,
                p.odstotek() + " % popusta s kodo " + p.koda() + ", do " + rok(p));
        vrstica(h, glava("Igralec Premium"), "padding:0 0 26px;");
        vrstica(h, naslov(p), "padding:0 0 6px;");
        vrstica(h, zaklenjeno(), sklop());
        vrstica(h, "<p style=\"margin:0;font-size:15px;line-height:1.55;\">" + e(OSTANE) + "</p>",
                "padding:16px 0 0;");
        vrstica(h, ponudba(p), sklop());
        vrstica(h, gumb(p), "padding:22px 0 0;");
        vrstica(h, "<p style=\"margin:0;font-size:14px;line-height:1.55;color:" + CRNILO_3 + ";\">"
                + "Popust je na strani Naročnina že upoštevan, kode ni treba vpisati. " + e(pogoji()) + "</p>",
                "padding:16px 0 0;");
        vrstica(h, "<p style=\"margin:0;font-size:13px;line-height:1.6;color:" + CRNILO_3 + ";\">"
                + e(dno()).replace(STIK, skupaj(STIK)) + "</p>" + pasek(), "padding:32px 0 0;");
        return konec(h);
    }

    private static String naslov(Podatki p) {
        return "<div style=\"font-family:" + NASLOV + ";font-size:30px;line-height:1.15;font-weight:700;"
                + "letter-spacing:-0.5px;margin:0 0 8px;\">Preizkus Premium je potekel</div>"
                + "<p style=\"margin:0;font-size:15px;line-height:1.55;\">Brezplačni preizkus Igralca Premium je "
                + "potekel " + skupaj(p.konecPreizkusa().format(DATUM))
                + ". Račun ostane, te funkcije pa so od zdaj zaklenjene:</p>";
    }

    private static String zaklenjeno() {
        StringBuilder s = new StringBuilder(naslovSklopa("Zaklenjeno")).append(tabela());
        for (Izguba i : ZAKLENJENO) {
            s.append("<tr>").append(celica("", "<strong>" + e(i.ime()) + "</strong><br><span style=\"font-size:14px;"
                    + "color:" + CRNILO_3 + ";\">" + e(i.opis()) + "</span>")).append("</tr>");
        }
        return s.append("</table>").toString();
    }

    private static String ponudba(Podatki p) {
        return naslovSklopa("Obdrži Premium, " + p.odstotek() + " % ceneje")
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" "
                + "style=\"border-collapse:collapse;background:" + MODRA_MEHKO + ";border-left:4px solid " + MODRA
                + ";\"><tr><td style=\"padding:16px;\">"
                + "<div style=\"font-family:" + MONO + ";font-size:24px;font-weight:600;letter-spacing:0.04em;"
                + "line-height:1.2;\">" + e(p.koda()) + "</div>"
                + "<div style=\"font-size:15px;line-height:1.5;margin-top:4px;\">Velja 24 ur, do <strong>"
                + e(rok(p)) + "</strong>.</div></td></tr></table>"
                + tabela() + cena("Letno", p.letno()) + cena("Mesečno", p.mesecno()) + "</table>";
    }

    private static String cena(String ime, Cena c) {
        return "<tr>" + celica("", "<strong>" + ime + "</strong>")
                + celica("text-align:right;white-space:nowrap;font-family:" + MONO + ";font-size:15px;",
                        "<strong>" + znesek(c.prvoPlacilo()) + "</strong> <span style=\"font-size:13px;color:"
                                + CRNILO_3 + ";\">namesto " + znesek(c.redna()) + "</span>") + "</tr>";
    }

    private static String gumb(Podatki p) {
        return "<a href=\"" + e(p.naslovNarocnine()) + "\" style=\"display:inline-block;background:" + MODRA
                + ";color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;"
                + "padding:12px 18px;border-radius:0;\">Obdrži Premium →</a>";
    }

    // ---------- skupni deli ----------

    private static String rok(Podatki p) {
        return p.veljaDo().format(DATUM) + " ob " + p.veljaDo().format(URA);
    }

    private static String pogoji() {
        return "Popust velja za prvo plačilo, obnova je po redni ceni. Preklic je mogoč kadar koli.";
    }

    /* Ponudba je oglasno sporocilo, zato mora povedati, kje se ga oseba lahko resi
       (ZEKom-2); drugih ponudb ne posiljamo, zato zadosca naslov in ne samodejna odjava. */
    private static String dno() {
        return "To sporočilo pošljemo enkrat, ob koncu preizkusa. Če ponudb po e-pošti ne želiš, piši na "
                + STIK + ".";
    }

    /* Datum in e-naslov se na telefonu ne smeta prelomiti. */
    private static String skupaj(String besedilo) {
        return "<span style=\"white-space:nowrap;\">" + e(besedilo) + "</span>";
    }

    private static String znesek(double znesek) {
        return SporocilaPoste.cena(znesek);
    }
}
