/* Samodejni uvoz koncanih turnirjev (SamodejniTurnirjiStoritev) nad posnetkom dogodka 245:
   uvozi, kar je nedvoumno, drugo pusti adminu in nicesar ne uvozi dvakrat.

   Stupa je nadomescena. Namenoma brez @Transactional (kot UvozStupeTokTest). */
package si.turnirko.uvoz.stupa;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.zip.GZIPInputStream;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;

import si.turnirko.dto.PorociloSamodejnegaUvozaDto.Stanje;
import si.turnirko.dto.PorociloSamodejnegaUvozaDto.Turnir;
import si.turnirko.storitve.PreracunRatingaStoritev;

@SpringBootTest
@ActiveProfiles("test")
class SamodejniTurnirjiTest {

    private static final LocalDate DAN = LocalDate.of(2026, 9, 12); // dogodek 245
    private static final LocalDate PONEDELJEK = LocalDate.of(2026, 9, 14);
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final Path POSNETKI;

    static {
        try {
            POSNETKI = Files.createTempDirectory("turnirko-samodejno");
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    @DynamicPropertySource
    static void mapaPosnetkov(DynamicPropertyRegistry r) {
        r.add("turnirko.uvoz.posnetki", POSNETKI::toString);
    }

    private static final Path SLED = POSNETKI.resolve("samodejno-preracun.txt");

    @MockitoBean StupaOdjemalec odjemalec;
    @MockitoSpyBean PreracunRatingaStoritev preracun;
    @Autowired SamodejniTurnirjiStoritev turnirji;
    @Autowired UvozStupeStoritev uvoz;
    @Autowired JdbcTemplate jdbc;

    /* Tekme, kot jih vrne vir; test jih sme spremeniti. */
    private ObjectNode tekme;

    @BeforeEach
    void stupa() throws Exception {
        tekme = (ObjectNode) JSON.readTree(beri("tekme.json"));
        when(odjemalec.dogodki()).thenReturn(List.of(JSON.readTree(beri("dogodek.json"))));
        when(odjemalec.sezone()).thenReturn(List.of(JSON.readTree(beri("sezona.json"))));
        when(odjemalec.tekme(anyLong())).thenAnswer(k -> {
            List<JsonNode> r = new ArrayList<>();
            tekme.path("matches").forEach(r::add);
            return r;
        });
        doAnswer(k -> {
            posnemi(k.getArgument(2));
            return null;
        }).when(odjemalec).posnemiDogodek(any(), any(), any());
    }

    @Test
    void koncanTurnirSeUvoziEnkratInPrevzameKoledar() throws Exception {
        jdbc.update("INSERT INTO turnir (ime, datum_zacetka, datum_konca, status, verzija, ustvarjen_ob, raven)"
                + " VALUES ('1. OT ZA U-15', ?, ?, 'PRIPRAVA', 0, '2026-08-01', 'URADNO')", DAN, DAN);
        Long izKoledarja = jdbc.queryForObject("SELECT id FROM turnir", Long.class);
        // ostanek razveljavljenega zreba: v uvoz ne gre in sam zase ni sprememba izidov
        ((ArrayNode) tekme.path("matches")).add(prvaOdigrana().deepCopy().put("id", 999999999L).put("group_id", 1));

        Turnir t = edini(false, PONEDELJEK);
        assertEquals(Stanje.UVOZEN, t.stanje(), () -> t.razlogi().toString());
        assertEquals(izKoledarja, t.idTurnir());
        assertTrue(t.noviIgralci().size() > 20);
        assertEquals(1, stevilo("SELECT COUNT(*) FROM turnir"));
        assertEquals("samodejno", jdbc.queryForObject("SELECT izvedel FROM uvoz_zagon", String.class));
        assertFalse(Files.exists(SLED), "rating je preracunan");

        // naslednji teden: nic novega, nic javljenega, nov posnetek ne nastane
        assertEquals(List.of(), uvozi(false, PONEDELJEK.plusDays(7)));
        verify(odjemalec).posnemiDogodek(any(), any(), any());

        // popravek izida pri viru: javljen enkrat, uvozeno ostane
        ObjectNode stran = (ObjectNode) prvaOdigrana().path("participants").get(0);
        stran.put("sets_won", stran.path("sets_won").asInt() + 1);
        assertEquals(Stanje.SPREMENJEN, edini(false, PONEDELJEK.plusDays(14)).stanje());
        assertEquals(List.of(), uvozi(false, PONEDELJEK.plusDays(21)));
        assertEquals(1, stevilo("SELECT COUNT(*) FROM uvoz_zagon"));
    }

    @Test
    void poskusniZagonSamoPove() {
        Turnir t = edini(true, PONEDELJEK);
        assertEquals(Stanje.PRIPRAVLJEN, t.stanje(), () -> t.razlogi().toString());
        assertEquals(0, stevilo("SELECT COUNT(*) FROM turnir"));
        assertEquals(0, stevilo("SELECT COUNT(*) FROM igralec"));
        assertEquals(0, stevilo("SELECT COUNT(*) FROM uvoz_zagon"));
    }

    @Test
    void turnirDanesAliPredObdobjemSeNeUvozi() throws Exception {
        assertEquals(List.of(), uvozi(false, DAN), "na dan turnirja se se igra");
        assertEquals(List.of(), turnirji.uvozi(uvoz.dogodki(null), false, PONEDELJEK, DAN.plusDays(1), "samodejno"));
        verify(odjemalec, never()).posnemiDogodek(any(), any(), any());
    }

    /* Manjkajoc izid: pocaka, po DNI_CAKANJA pa se uvozi brez njega. */
    @Test
    void turnirBrezVsehIzidovPocaka() {
        ObjectNode zadnja = null;
        for (JsonNode t : tekme.path("matches")) {
            if (jeOdigrana(t)) {
                zadnja = (ObjectNode) t;
            }
        }
        zadnja.put("status", "NOT_STARTED").putNull("winner");

        Turnir t = edini(false, PONEDELJEK);
        assertEquals(Stanje.CAKA_IZIDE, t.stanje());
        assertEquals(0, stevilo("SELECT COUNT(*) FROM turnir"));
    }

    /* Skupine so vpisane, finalni del pa se ne: turnir na videz nima neodigranih tekem. */
    @Test
    void turnirBrezFinalnegaDelaPocaka() throws Exception {
        long zadnja = 0;
        for (JsonNode s : JSON.readTree(beri("stopnje.json")).path("data")) {
            zadnja = s.path("order").asInt() > 1 ? s.path("id").asLong() : zadnja;
        }
        java.util.Set<Long> skupine = new java.util.HashSet<>();
        for (JsonNode g : JSON.readTree(beri("skupine.json")).path("data")) {
            if (g.path("stage_id").asLong() == zadnja) {
                skupine.add(g.path("id").asLong());
            }
        }
        var vse = tekme.path("matches").elements();
        int odstranjenih = 0;
        while (vse.hasNext()) {
            if (skupine.contains(vse.next().path("group_id").asLong())) {
                vse.remove();
                odstranjenih++;
            }
        }
        assertTrue(odstranjenih > 0);

        Turnir t = edini(false, PONEDELJEK);
        assertEquals(Stanje.CAKA_IZIDE, t.stanje());
        assertTrue(t.razlogi().get(0).startsWith("Del tekmovanja"), () -> t.razlogi().toString());
    }

    /* Prazen turnir istih dni prevzame samo, ce je brez dvoma isti; osnutek organizatorja
       ostane njegov tudi, ce je ime podobno. */
    @Test
    void tujPrazenTurnirOstaneNedotaknjen() {
        jdbc.update("INSERT INTO klub (id, ime) VALUES (9002, 'NTK Izmišljen')");
        String osnutek = "INSERT INTO turnir (ime, datum_zacetka, datum_konca, status, verzija, ustvarjen_ob, raven,"
                + " id_klub_lastnik) VALUES (?, ?, ?, 'PRIPRAVA', 0, '2026-08-01', 'URADNO', ?)";
        jdbc.update(osnutek, "1. OT SV regije", DAN, DAN, null);
        jdbc.update(osnutek, "1. OT ZA U-15", DAN, DAN, 9002L);

        Turnir caka = edini(false, PONEDELJEK);
        assertEquals(Stanje.CAKA_ADMINA, caka.stanje());
        assertTrue(caka.razlogi().get(0).contains("1. OT SV regije"), () -> caka.razlogi().toString());
        assertEquals(2, stevilo("SELECT COUNT(*) FROM turnir"));

        jdbc.update("DELETE FROM turnir WHERE ime = '1. OT SV regije'");
        assertEquals(Stanje.UVOZEN, edini(false, PONEDELJEK).stanje());
        assertEquals(1, stevilo("SELECT COUNT(*) FROM turnir WHERE id_klub_lastnik = 9002 AND vir IS NULL"
                + " AND ime = '1. OT ZA U-15'"));
        assertEquals(2, stevilo("SELECT COUNT(*) FROM turnir"));
    }

    /* Turnir, ki so ga vodili v Turnirku brez prenosa zreba, bi uvoz podvojil. */
    @Test
    void turnirOdigranVTurnirkuSeNePodvoji() {
        assertEquals(Stanje.UVOZEN, edini(false, PONEDELJEK).stanje());
        jdbc.update("UPDATE turnir SET vir = NULL, ime = 'Kadeti Kidričevo'");
        jdbc.update("DELETE FROM zunanja_povezava");
        jdbc.update("DELETE FROM uvoz_zagon");

        Turnir t = edini(false, PONEDELJEK);
        assertEquals(Stanje.CAKA_ADMINA, t.stanje());
        assertTrue(t.razlogi().get(0).contains("Kadeti Kidričevo"), () -> t.razlogi().toString());
        assertEquals(1, stevilo("SELECT COUNT(*) FROM turnir"));
    }

    /* En dogodek Stupe je lahko pri nas voden kot vec manjsih turnirjev. */
    @Test
    void delDogodkaOdigranVTurnirkuSeNePodvoji() {
        assertEquals(Stanje.UVOZEN, edini(false, PONEDELJEK).stanje());
        jdbc.update("UPDATE turnir SET vir = NULL, ime = 'Samo kadetinje'");
        jdbc.update("DELETE FROM zunanja_povezava");
        jdbc.update("DELETE FROM uvoz_zagon");
        // v Turnirku ostane cetrtina prijavljenih, drugih igralcev pa v njem ni
        jdbc.update("DELETE FROM rating_zgodovina");
        jdbc.update("DELETE FROM tekma");
        jdbc.update("DELETE FROM prijava WHERE id % 4 <> 0");
        assertTrue(stevilo("SELECT COUNT(*) FROM prijava") > 5);

        Turnir t = edini(false, PONEDELJEK);
        assertEquals(Stanje.CAKA_ADMINA, t.stanje());
        assertTrue(t.razlogi().get(0).contains("Samo kadetinje"), () -> t.razlogi().toString());
    }

    /* Preracun po uvozu pade: turnir je zapisan, sled za ponovitev pa ostane. Uspesen
       preracun ne sme pobrisati sledi, ki so jo pustile lige. */
    @Test
    void neuspelPreracunPustiSled() throws Exception {
        doThrow(new IllegalStateException("zaklenjeno")).when(preracun).preracunajOd(any());
        Turnir t = edini(false, PONEDELJEK);
        assertEquals(Stanje.UVOZEN, t.stanje());
        assertEquals(1, t.razlogi().size());
        assertEquals(DAN.toString(), Files.readString(SLED));
    }

    @Test
    void sledLigOstanePoUspesnemUvozuTurnirja() throws Exception {
        Files.writeString(SLED, "2026-09-05");
        assertEquals(Stanje.UVOZEN, edini(false, PONEDELJEK).stanje());
        assertEquals("2026-09-05", Files.readString(SLED));
    }

    /* Soimenjak brez zanesljivega datuma rojstva: isto ime samo je dvom, isto ime in klub
       pa zadoscata - turnir se uvozi in igralec ne nastane dvakrat. */
    @Test
    void soimenjakJeVprasanjeDoklerGaNePotrdiKlub() throws Exception {
        IdentitetaStupe.Oseba o = osebaSKlubom();
        int presledek = o.polnoIme().indexOf(' ');
        jdbc.update("INSERT INTO klub (id, ime) VALUES (9001, ?)", o.klub().ime());
        jdbc.update("INSERT INTO igralec (id, ime, priimek, spol, datum_rojstva, ustvarjen_ob)"
                + " VALUES (9001, ?, ?, ?, '1900-01-01', '2026-08-01')", o.polnoIme().substring(presledek + 1),
                o.polnoIme().substring(0, presledek), o.spol().name());

        Turnir caka = edini(false, PONEDELJEK);
        assertEquals(Stanje.CAKA_ADMINA, caka.stanje());
        assertEquals(1, caka.razlogi().size(), () -> caka.razlogi().toString());
        assertTrue(caka.razlogi().get(0).startsWith(o.polnoIme()));
        assertEquals(0, stevilo("SELECT COUNT(*) FROM turnir"));
        assertEquals(1, stevilo("SELECT COUNT(*) FROM igralec"));

        jdbc.update("UPDATE igralec SET id_klub = 9001 WHERE id = 9001");
        Turnir t = edini(false, PONEDELJEK.plusDays(7));
        assertEquals(Stanje.UVOZEN, t.stanje(), () -> t.razlogi().toString());
        assertEquals(1, stevilo("SELECT COUNT(*) FROM zunanja_povezava WHERE vrsta = 'IGRALEC' AND zunanji_id = '"
                + o.id() + "' AND id_lokalni = 9001"));
    }

    /* Napaka pri enem dogodku ne ustavi zagona, ampak je v porocilu. */
    @Test
    void nedosegljivVirJeNapakaVPorocilu() throws Exception {
        doThrow(new IOException("ni povezave")).when(odjemalec).posnemiDogodek(any(), any(), any());
        assertEquals(Stanje.NAPAKA, edini(false, PONEDELJEK).stanje());
        assertEquals(0, stevilo("SELECT COUNT(*) FROM turnir"));
    }

    @AfterEach
    void pocisti() throws Exception {
        for (String sql : List.of(
                "DELETE FROM rating_zgodovina", "DELETE FROM rating_stanje", "DELETE FROM niz",
                "UPDATE tekma SET id_izvor_tekma_1 = NULL, id_izvor_tekma_2 = NULL, id_prenesena = NULL",
                "DELETE FROM tekma", "DELETE FROM prijava", "DELETE FROM skupina", "DELETE FROM dogodek",
                "DELETE FROM turnir", "DELETE FROM zunanja_povezava", "DELETE FROM uvoz_zagon", "DELETE FROM igralec",
                "DELETE FROM klub")) {
            jdbc.update(sql);
        }
        Files.deleteIfExists(POSNETKI.resolve("samodejno-odtisi.json"));
        Files.deleteIfExists(SLED);
    }

    // ---------- Pomozno ----------

    private List<Turnir> uvozi(boolean poskus, LocalDate danes) {
        return turnirji.uvozi(uvoz.dogodki(null), poskus, danes, danes.minusDays(45), "samodejno");
    }

    private Turnir edini(boolean poskus, LocalDate danes) {
        List<Turnir> r = uvozi(poskus, danes);
        assertEquals(1, r.size());
        return r.get(0);
    }

    private ObjectNode prvaOdigrana() {
        for (JsonNode t : tekme.path("matches")) {
            if (jeOdigrana(t)) {
                return (ObjectNode) t;
            }
        }
        throw new IllegalStateException("posnetek nima odigrane tekme");
    }

    private static boolean jeOdigrana(JsonNode t) {
        return "SCORED".equals(t.path("status").asText()) && t.path("participants").size() == 2;
    }

    /* Oseba iz posnetka z enobesednim priimkom in klubom (ime ostane v posnetku). */
    private static IdentitetaStupe.Oseba osebaSKlubom() throws Exception {
        Path mapa = Files.createTempDirectory("turnirko-245");
        for (String ime : DATOTEKE) {
            Files.write(mapa.resolve(ime), beri(ime));
        }
        PosnetekDogodka p = PosnetekDogodka.beri(mapa, null, null, PONEDELJEK);
        return ZnaneOsebeStupe.izPosnetka(p).values().stream()
                .filter(o -> o.klub() != null && o.rojstvo() != null && o.spol() != null
                        && IdentitetaStupe.besed(o.polnoIme()) == 2)
                .min(java.util.Comparator.comparingLong(IdentitetaStupe.Oseba::id)).orElseThrow();
    }

    private static final List<String> DATOTEKE = List.of("dogodek.json", "sezona.json", "kategorije.json",
            "stopnje.json", "skupine.json", "kola.json", "udelezenci.json", "tekme.json");

    private void posnemi(Path mapa) throws Exception {
        Files.createDirectories(mapa);
        for (String ime : DATOTEKE) {
            Files.write(mapa.resolve(ime), "tekme.json".equals(ime) ? JSON.writeValueAsBytes(tekme) : beri(ime));
        }
    }

    private static byte[] beri(String ime) throws IOException {
        try (InputStream in = new GZIPInputStream(
                SamodejniTurnirjiTest.class.getResourceAsStream("/stupa/245/" + ime + ".gz"))) {
            return in.readAllBytes();
        }
    }

    private int stevilo(String sql) {
        return jdbc.queryForObject(sql, Integer.class);
    }
}
