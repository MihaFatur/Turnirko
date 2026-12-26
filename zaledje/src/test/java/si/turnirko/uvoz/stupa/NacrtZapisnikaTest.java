/* Postava in menjave, izpeljane iz odigranih tekem (NacrtZapisnika). Igralci so stevilke:
   1-4 domaci, 11-14 gostje. */
package si.turnirko.uvoz.stupa;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.junit.jupiter.api.Test;

import si.turnirko.dto.PostavaVnos;
import si.turnirko.dto.VnosRezultataSrecanja;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.modeli.FormatSrecanja;
import si.turnirko.modeli.IzidTekme;

class NacrtZapisnikaTest {

    private static final VnosRezultataSrecanja IZID = new VnosRezultataSrecanja(IzidTekme.IGRANO, 3, 0, null, null);

    /* SNTL_PRVA: dvojice, B-X, A-Z, C-Y, B-Z, C-X, A-Y. */
    private static List<NacrtZapisnika.Igra> igre() {
        return new ArrayList<>(List.of(
                igra(1, List.of(1L, 3L), List.of(11L, 12L)),
                igra(2, List.of(2L), List.of(11L)),
                igra(3, List.of(1L), List.of(13L)),
                igra(4, List.of(3L), List.of(12L)),
                igra(5, List.of(2L), List.of(13L)),
                igra(6, List.of(3L), List.of(11L)),
                igra(7, List.of(1L), List.of(12L))));
    }

    @Test
    void postavaBrezMenjavSledIzTekem() {
        NacrtZapisnika n = NacrtZapisnika.sestavi(FormatSrecanja.SNTL_PRVA, igre());

        assertEquals(Map.of("A", 1L, "B", 2L, "C", 3L, "X", 11L, "Y", 12L, "Z", 13L), postava(n));
        assertEquals(List.of("A", "C", "X", "Y"), n.postava().mesta().stream()
                .filter(PostavaVnos.MestoVnos::vDvojici).map(PostavaVnos.MestoVnos::pozicija).sorted().toList());
        assertTrue(n.vnosi().stream().allMatch(v -> v.menjava() == null));
        assertEquals(7, n.vnosi().size());
    }

    /* Rezerva v zadnji tekmi ne sme postati clan zacetne postave. */
    @Test
    void rezervaVEniTekmiJeMenjava() {
        List<NacrtZapisnika.Igra> igre = igre();
        igre.set(6, igra(7, List.of(4L), List.of(12L)));

        NacrtZapisnika n = NacrtZapisnika.sestavi(FormatSrecanja.SNTL_PRVA, igre);
        assertEquals(1L, postava(n).get("A"));
        assertEquals(4L, n.vnosi().get(6).menjava().idDomaci());
        assertEquals(12L, n.vnosi().get(6).menjava().idGost());
        assertNull(n.vnosi().get(2).menjava());
    }

    /* Ena proti ena na mestu A: odloci neodigrana tekma, v kateri vir igralca navaja. */
    @Test
    void neodigranaTekmaOdlocaSamoMedEnakoDobrimi() {
        List<NacrtZapisnika.Igra> igre = List.of(
                igra(1, List.of(1L), List.of(11L)), igra(2, List.of(2L), List.of(12L)),
                igra(3, List.of(3L), List.of(13L)), igra(4, List.of(4L), List.of(12L)),
                new NacrtZapisnika.Igra(5, List.of(2L), List.of(11L), null));
        assertEquals(1L, postava(NacrtZapisnika.sestavi(FormatSrecanja.OLIMPIJSKI, igre)).get("A"));

        List<NacrtZapisnika.Igra> druga = new ArrayList<>(igre);
        druga.set(4, new NacrtZapisnika.Igra(5, List.of(3L), List.of(11L), null));
        NacrtZapisnika n = NacrtZapisnika.sestavi(FormatSrecanja.OLIMPIJSKI, druga);
        assertEquals(2L, postava(n).get("B"), "odigrana tekma pretehta neodigrano");
        assertEquals(4, n.vnosi().size(), "neodigrana tekma se ne vpise");
    }

    @Test
    void premaloIgralcevAliNepopolnaTekmaJeRazlogInNeUgibanje() {
        List<NacrtZapisnika.Igra> dvaIgralca = List.of(
                igra(1, List.of(1L), List.of(11L)), igra(2, List.of(2L), List.of(12L)));
        assertThrows(DomenskaIzjema.class, () -> NacrtZapisnika.sestavi(FormatSrecanja.OLIMPIJSKI, dvaIgralca));

        List<NacrtZapisnika.Igra> brezPara = igre();
        brezPara.set(0, igra(1, List.of(1L), List.of(11L, 12L)));
        assertThrows(DomenskaIzjema.class, () -> NacrtZapisnika.sestavi(FormatSrecanja.SNTL_PRVA, brezPara));

        List<NacrtZapisnika.Igra> odvec = igre();
        odvec.add(igra(8, List.of(1L), List.of(11L)));
        assertThrows(DomenskaIzjema.class, () -> NacrtZapisnika.sestavi(FormatSrecanja.SNTL_PRVA, odvec));
    }

    private static NacrtZapisnika.Igra igra(int red, List<Long> domaci, List<Long> gost) {
        return new NacrtZapisnika.Igra(red, domaci, gost, IZID);
    }

    private static Map<String, Long> postava(NacrtZapisnika n) {
        return n.postava().mesta().stream()
                .collect(Collectors.toMap(PostavaVnos.MestoVnos::pozicija, PostavaVnos.MestoVnos::idIgralec));
    }
}
