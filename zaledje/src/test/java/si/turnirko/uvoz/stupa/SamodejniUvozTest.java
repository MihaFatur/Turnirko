/* Potek samodejnega uvoza (SamodejniUvozStoritev) z nadomescenimi deli: kdaj se zagon
   ponovi, kdaj gre posta, kdaj se rating preracuna in kaj ostane za naslednji zagon. */
package si.turnirko.uvoz.stupa;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.function.Consumer;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import si.turnirko.dto.PorociloSamodejnegaUvozaDto;
import si.turnirko.dto.PorociloSamodejnegaUvozaDto.Stanje;
import si.turnirko.dto.UvozDogodekDto;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.posta.PostaStoritev;
import si.turnirko.posta.SporocilaPoste;
import si.turnirko.storitve.PreracunRatingaStoritev;

class SamodejniUvozTest {

    private static final LocalDate SOBOTA = LocalDate.of(2026, 12, 19);
    private static final LocalDateTime POLNOC = LocalDateTime.of(2026, 12, 21, 0, 0); // ponedeljek

    @TempDir Path mapa;

    private final UvozStupeStoritev uvoz = mock(UvozStupeStoritev.class);
    private final IzidiLigeStoritev izidi = mock(IzidiLigeStoritev.class);
    private final SamodejniTurnirjiStoritev turnirji = mock(SamodejniTurnirjiStoritev.class);
    private final PreracunRatingaStoritev preracun = mock(PreracunRatingaStoritev.class);
    private final PostaStoritev posta = mock(PostaStoritev.class);
    private SamodejniUvozStoritev storitev;
    /* Koliko srecanj vpise naslednji prenos prve lige. */
    private int vpise;

    @BeforeEach
    void pripravi() {
        storitev = storitev(true);
        List<UvozDogodekDto> dogodki = VodenoVTurnirku.privzeto().lige().stream()
                .map(l -> new UvozDogodekDto(l.dogodek(), l.ime(), "LIGA", null, null, null, null, null, null, null))
                .toList();
        when(uvoz.dogodki(null)).thenReturn(dogodki);
        when(uvoz.posnemiNov(anyLong(), anyBoolean())).thenAnswer(k -> k.getArgument(0) + "-20261221-000000");
        long prva = dogodki.get(0).id();
        when(izidi.prenesi(any(), any(), anyBoolean(), any(), any(), any(), any())).thenAnswer(k -> {
            VodenoVTurnirku.Liga l = k.getArgument(1);
            boolean poskus = k.getArgument(2);
            int koliko = l.dogodek() == prva ? vpise : 0;
            if (koliko > 0 && !poskus) {
                k.<Consumer<LocalDate>>getArgument(6).accept(SOBOTA);
            }
            return new IzidiLigeStoritev.Izid(liga(l.dogodek(), koliko, List.of("Alfa : Beta: izid")),
                    koliko > 0 ? SOBOTA : null);
        });
        when(turnirji.uvozi(any(), anyBoolean(), any(), any(), any())).thenReturn(List.of());
    }

    @Test
    void poUspesnemZagonuEnPreracunInEnaPosta() {
        vpise = 3;
        PorociloSamodejnegaUvozaDto p = storitev.izvedi(false, SamodejniUvozStoritev.IZVEDEL, 1);

        assertNull(p.napaka());
        assertEquals(3, p.vpisanihSrecanj());
        verify(preracun, times(1)).preracunajOd(SOBOTA);
        verify(posta, times(1)).poslji(eq("admin@turnirko.test"), any(SporocilaPoste.Besedilo.class));
        assertFalse(Files.exists(mapa.resolve("samodejno-preracun.txt")));
        assertEquals(3, new PosnetkiSamodejnega(mapa).porocilo(false).orElseThrow().vpisanihSrecanj());
    }

    @Test
    void brezNovihSrecanjNiPreracunaPostaPaGre() {
        storitev.izvedi(false, SamodejniUvozStoritev.IZVEDEL, 1);
        verify(preracun, never()).preracunajOd(any());
        verify(posta).poslji(anyString(), any(SporocilaPoste.Besedilo.class));
    }

    /* Preracun, ki pade, se mora opraviti ob naslednjem zagonu, tudi ce ta ne vpise nicesar. */
    @Test
    void neuspelPreracunPocakaNaNaslednjiZagon() {
        vpise = 1;
        doThrow(new DomenskaIzjema("zaklenjeno")).when(preracun).preracunajOd(any());
        assertNotNull(storitev.izvedi(false, SamodejniUvozStoritev.IZVEDEL, 1).napaka());
        verify(posta, never()).poslji(anyString(), any(SporocilaPoste.Besedilo.class));

        reset(preracun);
        vpise = 0;
        PorociloSamodejnegaUvozaDto p = storitev.izvedi(false, SamodejniUvozStoritev.IZVEDEL, 2);
        verify(preracun).preracunajOd(SOBOTA);
        assertNull(p.napaka());
        assertEquals(1, p.vpisanihSrecanj(), "porocilo termina pove tudi, kar je vpisal prvi poskus");
        verify(posta).poslji(anyString(), any(SporocilaPoste.Besedilo.class));
    }

    /* Turnir preracuna rating sam; ce mu ne uspe, za njim ostane sled in preracun se
       ponovi se v istem zagonu. */
    @Test
    void sledTurnirjaSePreracunaPoTurnirjih() {
        when(turnirji.uvozi(any(), anyBoolean(), any(), any(), any())).thenAnswer(k -> {
            new PosnetkiSamodejnega(mapa).zapomniPreracun(SOBOTA);
            return List.of();
        });
        assertNull(storitev.izvedi(false, SamodejniUvozStoritev.IZVEDEL, 1).napaka());
        verify(preracun, times(1)).preracunajOd(SOBOTA);
        assertFalse(Files.exists(mapa.resolve("samodejno-preracun.txt")));
    }

    @Test
    void poskusniZagonNePreracunaNePosljeInNePovoziPorocila() {
        vpise = 2;
        storitev.izvedi(false, SamodejniUvozStoritev.IZVEDEL, 1);
        reset(preracun, posta);

        PorociloSamodejnegaUvozaDto p = storitev.izvedi(true, "admin", 1);
        assertTrue(p.poskus());
        verify(preracun, never()).preracunajOd(any());
        verify(posta, never()).poslji(anyString(), any(SporocilaPoste.Besedilo.class));
        assertFalse(new PosnetkiSamodejnega(mapa).porocilo(false).orElseThrow().poskus());
    }

    /* Rocni zagon admin gleda na strani; posta je za zagon brez njega. */
    @Test
    void rocniZagonNePosljePoste() {
        storitev.izvedi(false, "admin", 1);
        verify(posta, never()).poslji(anyString(), any(SporocilaPoste.Besedilo.class));
    }

    @Test
    void nedosegljivaStupaSePonoviInJaviSeleOZadnjemPoskusu() {
        when(uvoz.dogodki(null)).thenThrow(new DomenskaIzjema("Stupa ni dosegljiva"));
        for (int i = 1; i < SamodejniUvozStoritev.POSKUSOV; i++) {
            assertNotNull(storitev.izvedi(false, SamodejniUvozStoritev.IZVEDEL, i).napaka());
        }
        verify(posta, never()).poslji(anyString(), any(SporocilaPoste.Besedilo.class));
        storitev.izvedi(false, SamodejniUvozStoritev.IZVEDEL, SamodejniUvozStoritev.POSKUSOV);
        verify(posta, times(1)).poslji(anyString(), any(SporocilaPoste.Besedilo.class));
    }

    /* Ena liga pade, ostale in turnirji se vseeno obdelajo. */
    @Test
    void napakaEneLigeNeUstaviOstalih() {
        long druga = VodenoVTurnirku.privzeto().lige().get(1).dogodek();
        when(uvoz.posnemiNov(eq(druga), anyBoolean())).thenThrow(new DomenskaIzjema("nepopoln prenos"));
        PorociloSamodejnegaUvozaDto p = storitev.izvedi(false, SamodejniUvozStoritev.IZVEDEL, 1);
        assertEquals(VodenoVTurnirku.privzeto().lige().size() - 1, p.lige().size());
        assertTrue(p.napaka().contains("nepopoln prenos"));
        verify(turnirji).uvozi(any(), anyBoolean(), any(), any(), any());
    }

    @Test
    void istaRazlikaJeVPostiSamoEnkrat() {
        PorociloSamodejnegaUvozaDto prvic = storitev.izvedi(false, SamodejniUvozStoritev.IZVEDEL, 1);
        assertFalse(prvic.noveRazlike().isEmpty());
        assertEquals(List.of(), storitev.izvedi(false, SamodejniUvozStoritev.IZVEDEL, 1).noveRazlike());
        assertEquals(List.of(), storitev.izvedi(false, SamodejniUvozStoritev.IZVEDEL, 1).noveRazlike());
    }

    /* Nova sezona: lige zapisa pri Stupi ni vec - to ne sme miniti neopazeno. */
    @Test
    void manjkajocaInNovaLigaStaOpombi() {
        when(uvoz.dogodki(null)).thenReturn(List.of(
                new UvozDogodekDto(999, "1. SNTL nova", "LIGA", null, null, null, null, null, null, null)));
        PorociloSamodejnegaUvozaDto p = storitev.izvedi(false, SamodejniUvozStoritev.IZVEDEL, 1);
        assertEquals(VodenoVTurnirku.privzeto().lige().size() + 1, p.opombe().size());
        assertTrue(p.opombe().stream().anyMatch(o -> o.contains("999")));
    }

    // ---------- Dohitevanje ----------

    @Test
    void brezPrvegaPorocilaNiKajDohiteti() {
        assertEquals(Optional.empty(), storitev.dohiti(POLNOC.plusMinutes(10)));
    }

    @Test
    void zamujenTerminSeDohitiDopoldne() {
        porocilo(POLNOC.minusDays(7), 1, null);
        assertEquals(Optional.of(1), storitev.dohiti(POLNOC.plusMinutes(10)));
        assertEquals(Optional.empty(), storitev.dohiti(POLNOC.plusHours(13)), "popoldne ne vec");
        assertEquals(Optional.empty(), storitev(false).dohiti(POLNOC.plusMinutes(10)), "izklopljeno");
    }

    @Test
    void neuspelZagonSePonoviNajvecStirikrat() {
        porocilo(POLNOC.plusSeconds(1), 1, "Stupa ni dosegljiva");
        assertEquals(Optional.of(2), storitev.dohiti(POLNOC.plusMinutes(10)));
        porocilo(POLNOC.plusSeconds(1), SamodejniUvozStoritev.POSKUSOV, "Stupa ni dosegljiva");
        assertEquals(Optional.empty(), storitev.dohiti(POLNOC.plusMinutes(100)));
        porocilo(POLNOC.plusSeconds(1), 1, null);
        assertEquals(Optional.empty(), storitev.dohiti(POLNOC.plusMinutes(10)), "uspel zagon se ne ponovi");
    }

    /* Mapa posnetkov ni zapisljiva: porocila ni kam shraniti, ponovitve in e-posta o napaki
       pa morajo vseeno teci. */
    @Test
    void neuspehSeJaviTudiCePorocilaNiMogoceShraniti() throws Exception {
        Path datoteka = Files.writeString(mapa.resolve("zasedeno"), "");
        storitev = new SamodejniUvozStoritev(uvoz, izidi, turnirji, preracun, posta, datoteka.toString(), true,
                "0 0 0 * * MON", 45, "admin@turnirko.test", "https://test.example");
        when(uvoz.dogodki(null)).thenThrow(new DomenskaIzjema("mapa ni zapisljiva"));
        LocalDateTime poTerminu = LocalDateTime.now().with(java.time.temporal.TemporalAdjusters
                .previousOrSame(java.time.DayOfWeek.MONDAY)).toLocalDate().atTime(0, 30);
        assertEquals(Optional.empty(), storitev.dohiti(poTerminu));
        for (int i = 1; i <= SamodejniUvozStoritev.POSKUSOV; i++) {
            assertNotNull(storitev.izvedi(false, SamodejniUvozStoritev.IZVEDEL, i).napaka());
            assertEquals(i < SamodejniUvozStoritev.POSKUSOV ? Optional.of(i + 1) : Optional.empty(),
                    storitev.dohiti(poTerminu));
        }
        verify(posta, times(1)).poslji(anyString(), any(SporocilaPoste.Besedilo.class));
        assertThrows(DomenskaIzjema.class, () -> new PosnetkiSamodejnega(datoteka).zapomniPreracun(SOBOTA),
                "brez sledi se izidi ne smejo vpisati");
    }

    @Test
    void stanjePoveNaslednjiTerminSamoKoJeVklopljen() {
        assertNotNull(storitev.stanje().naslednji());
        assertEquals(java.time.DayOfWeek.MONDAY, storitev.stanje().naslednji().getDayOfWeek());
        assertNull(storitev(false).stanje().naslednji());
    }

    @Test
    void odPosnetkovEneLigeOstanetaZadnjaDva() throws Exception {
        for (String ime : List.of("250-20261207-000000", "250-20261214-000000", "250-20261221-000000",
                "251-20261207-000000", "2500-20261207-000000")) {
            Files.createDirectories(mapa.resolve(ime));
            Files.writeString(mapa.resolve(ime).resolve("tekme.json"), "{}");
        }
        new PosnetkiSamodejnega(mapa).obdrziZadnja(250, 2);
        assertFalse(Files.exists(mapa.resolve("250-20261207-000000")));
        for (String ime : List.of("250-20261214-000000", "250-20261221-000000", "251-20261207-000000",
                "2500-20261207-000000")) {
            assertTrue(Files.exists(mapa.resolve(ime).resolve("tekme.json")), ime);
        }
    }

    // ---------- Pomozno ----------

    private SamodejniUvozStoritev storitev(boolean vklop) {
        return new SamodejniUvozStoritev(uvoz, izidi, turnirji, preracun, posta, mapa.toString(), vklop,
                "0 0 0 * * MON", 45, "admin@turnirko.test", "https://test.example");
    }

    private void porocilo(LocalDateTime zacetek, int poskusov, String napaka) {
        new PosnetkiSamodejnega(mapa).shrani(new PorociloSamodejnegaUvozaDto(zacetek, zacetek.plusMinutes(2), false,
                SamodejniUvozStoritev.IZVEDEL, poskusov, napaka, List.of(), List.of(new PorociloSamodejnegaUvozaDto.Turnir(
                1, "Turnir", SOBOTA, Stanje.UVOZEN, 5L, List.of(), List.of())), List.of(), List.of()));
    }

    private static PorociloSamodejnegaUvozaDto.Liga liga(long dogodek, int vpisanih, List<String> razlike) {
        List<PorociloSamodejnegaUvozaDto.Srecanje> s = java.util.stream.IntStream.range(0, vpisanih)
                .mapToObj(i -> new PorociloSamodejnegaUvozaDto.Srecanje((long) i, "Alfa : Beta", "4 : 1",
                        SOBOTA.atTime(10, 0), List.of())).toList();
        return new PorociloSamodejnegaUvozaDto.Liga(dogodek, dogodek, "Liga " + dogodek, null, s, List.of(), List.of(),
                razlike, List.of());
    }
}
