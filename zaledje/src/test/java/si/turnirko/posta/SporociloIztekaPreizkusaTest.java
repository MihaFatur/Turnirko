package si.turnirko.posta;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.Test;

import si.turnirko.posta.SporociloIztekaPreizkusa.Cena;
import si.turnirko.posta.SporociloIztekaPreizkusa.Podatki;

/* Besedilo in HTML povesta isto: kaj je zaklenjeno, kaj ostane, kodo, natancen rok, obe
   ceni in da je popust samo na prvo placilo. */
class SporociloIztekaPreizkusaTest {

    private static final SporocilaPoste.Besedilo SPOROCILO = SporociloIztekaPreizkusa.sestavi(new Podatki(
            LocalDate.of(2026, 12, 30), "PREMIUM-7KQ4", 10, LocalDateTime.of(2026, 12, 31, 9, 5),
            new Cena(19.99, 17.99), new Cena(2.99, 2.69), "https://turnirko.test/narocnina"));

    @Test
    void zadevaPoveIztekInRokPopusta() {
        assertEquals("Turnirko: preizkus Premium je potekel, 10 % popusta velja 24 ur", SPOROCILO.zadeva());
    }

    @Test
    void besediloInHtmlPovestaIsto() {
        for (String vsebina : List.of(SPOROCILO.telo(), SPOROCILO.html())) {
            for (String del : List.of("30. 12. 2026", "PREMIUM-7KQ4", "31. 12. 2026 ob 09.05",
                    "17,99 €", "19,99 €", "2,69 €", "2,99 €", "https://turnirko.test/narocnina",
                    "Forma in nasprotniki", "Profilna slika", "ostanejo brezplačni",
                    "Popust velja za prvo plačilo, obnova je po redni ceni.", "info@turnirko-nt.si")) {
                assertTrue(vsebina.contains(del), "manjka: " + del);
            }
        }
        assertFalse(SPOROCILO.telo().contains("<"), "navadno besedilo nima oznak");
    }
}
