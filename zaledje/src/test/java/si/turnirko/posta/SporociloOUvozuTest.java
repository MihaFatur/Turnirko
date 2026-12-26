/* E-posta adminu po samodejnem uvozu iz Stupe. */
package si.turnirko.posta;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.Test;

import si.turnirko.dto.PorociloSamodejnegaUvozaDto;
import si.turnirko.dto.PorociloSamodejnegaUvozaDto.Caka;
import si.turnirko.dto.PorociloSamodejnegaUvozaDto.Liga;
import si.turnirko.dto.PorociloSamodejnegaUvozaDto.Srecanje;
import si.turnirko.dto.PorociloSamodejnegaUvozaDto.Stanje;
import si.turnirko.dto.PorociloSamodejnegaUvozaDto.Turnir;

class SporociloOUvozuTest {

    private static final LocalDateTime POLNOC = LocalDateTime.of(2026, 12, 21, 0, 0);

    @Test
    void zadevaPovePovzetekSklanjano() {
        assertEquals("Turnirko: uvoz iz Stupe · nič novega", SporociloOUvozu.zadeva(porocilo(null, 0, 0, 0)));
        assertEquals("Turnirko: uvoz iz Stupe · 36 srečanj, 2 turnirja",
                SporociloOUvozu.zadeva(porocilo(null, 36, 2, 0)));
        assertEquals("Turnirko: uvoz iz Stupe · 1 srečanje · 3 odločitve čakajo",
                SporociloOUvozu.zadeva(porocilo(null, 1, 0, 3)));
        assertEquals("Turnirko: uvoz iz Stupe ni uspel v celoti",
                SporociloOUvozu.zadeva(porocilo("Stupa ni dosegljiva", 1, 0, 0)));
    }

    /* Kar zahteva admina, je pred seznamom vpisanega; ubezane oznake vira ostanejo besedilo. */
    @Test
    void odlocitveSoPredVpisanimInVirNeVstaviOznak() {
        SporocilaPoste.Besedilo b = SporociloOUvozu.sestavi(porocilo(null, 2, 1, 1), "https://test.example");
        assertTrue(b.telo().indexOf("ČAKA NA ODLOČITEV") < b.telo().indexOf("VPISANA SREČANJA"));
        assertTrue(b.telo().contains("https://test.example/uvoz"));
        assertTrue(b.html().contains("&lt;b&gt;Alfa"));
        assertFalse(b.html().contains("<b>Alfa"));
    }

    @Test
    void ponovljenPoskusZdruziVpisanoInNePodvoji() {
        PorociloSamodejnegaUvozaDto prvi = porocilo("preračun ni uspel", 2, 1, 1);
        PorociloSamodejnegaUvozaDto drugi = new PorociloSamodejnegaUvozaDto(POLNOC.plusMinutes(30),
                POLNOC.plusMinutes(31), false, "samodejno", 2, null, List.of(liga(1, 1)),
                List.of(), List.of(), List.of());
        PorociloSamodejnegaUvozaDto skupaj = drugi.dopolnjenoS(prvi);
        assertEquals(3, skupaj.vpisanihSrecanj());
        assertEquals(1, skupaj.turnirji(Stanje.UVOZEN).size());
        assertEquals(POLNOC, skupaj.zacetek());
        assertEquals(1, skupaj.lige().get(0).cakajo().size(), "odlocitve so iz zadnjega poskusa");
    }

    private static PorociloSamodejnegaUvozaDto porocilo(String napaka, int srecanj, int turnirjev, int caka) {
        return new PorociloSamodejnegaUvozaDto(POLNOC, POLNOC.plusMinutes(3), false, "samodejno", 1, napaka,
                List.of(liga(srecanj, caka)), java.util.stream.IntStream.range(0, turnirjev)
                .mapToObj(i -> new Turnir(i, "Turnir " + i, LocalDate.of(2026, 12, 19), Stanje.UVOZEN, (long) i,
                        List.of(), List.of())).toList(), List.of(), List.of());
    }

    private static Liga liga(int srecanj, int caka) {
        return new Liga(250, 1, "Liga", null, java.util.stream.IntStream.range(0, srecanj)
                .mapToObj(i -> new Srecanje((long) i, "<b>Alfa : Beta", "4 : 1", POLNOC, List.of())).toList(),
                java.util.stream.IntStream.range(0, caka).mapToObj(i -> new Caka("Alfa : Gama " + i, "razlog")).toList(),
                List.of(), List.of(), List.of());
    }
}
