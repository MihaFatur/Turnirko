/* Prenos uradnega zreba iz Stupe in prepis izidov vanjo, nad anonimiziranima posnetkoma
   pravega odprtega turnirja (dogodek 257): 257-zreb je tik po zrebu skupin, 257-konec
   po zadnji tekmi. Test turnir odigra v Turnirku z izidi iz drugega posnetka in ga
   primerja z uradnim.

   Brez @Transactional: vsaka kategorija je svoja transakcija, predogled pa svojo
   razveljavi - v skupni transakciji testa bi razveljavil vse. Test pocisti za seboj. */
package si.turnirko.uvoz.stupa;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.GZIPInputStream;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import si.turnirko.dto.PovezavaStupeDto;
import si.turnirko.dto.PrenosZrebaDto;
import si.turnirko.dto.PrenosZrebaDto.StanjeDela;
import si.turnirko.dto.PrenosZrebaZahtevaDto;
import si.turnirko.dto.PrepisStupaDto;
import si.turnirko.dto.UvozZahtevaDto;
import si.turnirko.dto.VnosRezultata;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.modeli.NacinPopravka;
import si.turnirko.modeli.RavenTekmovanja;
import si.turnirko.modeli.SistemTekmovanja;
import si.turnirko.modeli.Turnir;
import si.turnirko.repozitoriji.TurnirRepozitorij;
import si.turnirko.storitve.IzlocilniZrebStoritev;
import si.turnirko.storitve.TekmaStoritev;
import si.turnirko.storitve.ZrebStoritev;

@SpringBootTest
@ActiveProfiles("test")
class PrenosZrebaTest {

    private static final long DOGODEK = 257;
    private static final long DEKLETA = 842;
    private static final String ZREB = "257-20261128-080000";
    private static final String KONEC = "257-20261129-210000";
    /* KONEC s prvo skupino v obratnem uradnem redu (obrniPrvoSkupino). */
    private static final String OBRNJEN = "257-20261129-213000";
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final Path POSNETKI;

    static {
        try {
            POSNETKI = Files.createTempDirectory("turnirko-prenos");
            razpakiraj("257-zreb", POSNETKI.resolve(ZREB));
            razpakiraj("257-konec", POSNETKI.resolve(KONEC));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    @DynamicPropertySource
    static void mapaPosnetkov(DynamicPropertyRegistry r) {
        r.add("turnirko.uvoz.posnetki", POSNETKI::toString);
    }

    @MockitoBean StupaOdjemalec odjemalec;
    @Autowired PrenosZrebaStoritev prenos;
    @Autowired PrepisStupaStoritev prepis;
    @Autowired UvozStupeStoritev uvoz;
    @Autowired TekmaStoritev tekme;
    @Autowired ZrebStoritev zreb;
    @Autowired IzlocilniZrebStoritev izlocilni;
    @Autowired TurnirRepozitorij turnirji;
    @Autowired JdbcTemplate jdbc;

    private Long idTurnir;

    @BeforeEach
    void turnir() throws Exception {
        pocisti();
        Turnir t = new Turnir();
        t.setIme("2. OT za člane U-21");
        t.setDatumZacetka(LocalDate.of(2026, 11, 28));
        t.setRaven(RavenTekmovanja.URADNO);
        idTurnir = turnirji.save(t).getId();
        Mockito.when(odjemalec.dogodki()).thenReturn(List.of(
                JSON.readTree(POSNETKI.resolve(ZREB).resolve("dogodek.json").toFile())));
    }

    // ---------- Prenos skupin ----------

    @Test
    void predlagaDogodekIstegaDne() {
        PovezavaStupeDto p = prenos.povezava(idTurnir);
        assertNull(p.idDogodkaStupe());
        assertEquals(1, p.kandidati().size());
        assertTrue(p.kandidati().get(0).predlagan());
    }

    @Test
    void predogledNeZapiseNicesar() {
        PrenosZrebaDto r = prenos.predogled(idTurnir, zahteva(ZREB));
        assertEquals(2, r.kategorije().size());
        for (PrenosZrebaDto.Kategorija k : r.kategorije()) {
            assertNull(k.zadrzek(), k.toString());
            assertEquals(StanjeDela.NOVO, k.deli().get(0).stanje());
            assertFalse(k.zapisano());
        }
        assertEquals(48, r.noviIgralci().size(), "vsak igralec zreba enkrat");
        assertTrue(r.odlocitve().isEmpty(), r.odlocitve().toString());
        assertEquals(0, stevilo("dogodek") + stevilo("igralec") + stevilo("stupa_turnir"));
    }

    @Test
    void skupineSoEnakeStupi() throws Exception {
        PrenosZrebaDto r = prenesi(ZREB);
        r.kategorije().forEach(k -> assertTrue(k.zapisano(), k.toString()));
        assertEquals(66, stevilo("tekma"));
        assertEquals(13, stevilo("skupina"));
        assertEquals(48, stevilo("prijava"));
        // vsaka tekma: ista igralca na istih straneh in v istem kolu kot v Stupi
        Map<Long, JsonNode> vir = tekmeVira(ZREB);
        for (Map<String, Object> t : povezaneTekme()) {
            JsonNode v = vir.get(((Number) t.get("vir")).longValue());
            assertEquals(v.path("round").path("order").asInt(), ((Number) t.get("kolo")).intValue());
            for (JsonNode s : v.path("participants")) {
                // razdelitev izmisljenega imena na ime in priimek zna obrniti vrstni red
                assertEquals(besede(s.path("participant_name").asText()),
                        besede((String) t.get("igralec" + s.path("order").asInt())));
            }
        }
        // sistem caka izlocilni del, racunalniskega zreba ni
        Long idDogodek = jdbc.queryForObject("SELECT MIN(id) FROM dogodek", Long.class);
        assertEquals(SistemTekmovanja.SKUPINE_IZLOCILNI.name(),
                jdbc.queryForObject("SELECT sistem_tekmovanja FROM dogodek WHERE id = ?", String.class, idDogodek));
        assertThrows(DomenskaIzjema.class, () -> zreb.izvediZreb(idDogodek));
        assertThrows(DomenskaIzjema.class, () -> izlocilni.izvediZreb(idDogodek));
    }

    @Test
    void ponovniPrenosJeBrezSpremembInPopravljenZrebSeNadomesti() {
        prenesi(ZREB);
        PrenosZrebaDto isti = prenesi(ZREB);
        isti.kategorije().forEach(k -> assertEquals(StanjeDela.ENAKO, k.deli().get(0).stanje(), k.toString()));

        // zveza je zreb ponovila: v Turnirku je zdaj drugacen
        zamenjajIgralca();
        PrenosZrebaDto nov = prenos.predogled(idTurnir, zahteva(ZREB));
        assertTrue(nov.kategorije().stream().anyMatch(k -> k.deli().get(0).stanje() == StanjeDela.SPREMENJENO
                && !k.deli().get(0).spremembe().isEmpty()), nov.toString());
        prenesi(ZREB);
        assertEquals(66, stevilo("tekma"));
        assertEquals(48, stevilo("igralec"), "igralci se ob ponovnem prenosu ne podvojijo");
        prenesi(ZREB).kategorije().forEach(k -> assertEquals(StanjeDela.ENAKO, k.deli().get(0).stanje()));
    }

    @Test
    void zacetaKategorijaSeNeNadomesti() throws Exception {
        prenesi(ZREB);
        zamenjajIgralca();
        Map<String, Object> prva = povezaneTekme().get(0);
        tekme.vnesiRezultat((Long) prva.get("id"), new VnosRezultata(null, 3, 0, null, null));
        PrenosZrebaDto r = prenesi(ZREB);
        assertTrue(r.kategorije().stream().anyMatch(k -> k.deli().get(0).stanje() == StanjeDela.ZAKLENJENO));
        assertEquals("KONCANA", jdbc.queryForObject("SELECT status FROM tekma WHERE id = ?", String.class, prva.get("id")));
    }

    // ---------- Izlocilni del ----------

    @Test
    void celotenTurnirSeKoncaKotVStupi() throws Exception {
        prenesi(ZREB);
        odigraj(true, 0);
        PrenosZrebaDto r = prenesi(KONEC);
        for (PrenosZrebaDto.Kategorija k : r.kategorije()) {
            assertNull(k.zadrzek(), k.toString());
            assertEquals(StanjeDela.ENAKO, k.deli().get(0).stanje());
            assertEquals(StanjeDela.NOVO, k.deli().get(1).stanje(), k.toString());
            assertTrue(k.opozorila().stream().noneMatch(o -> o.contains("ne ujema")), k.opozorila().toString());
        }
        odigraj(false, 0);
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM tekma WHERE status <> 'KONCANA'", Integer.class));
        assertEquals(90, povezaneTekme().size(), "vsaka tekma Stupe ima svojo tekmo v Turnirku");
        // zmagovalec vsake kategorije je zmagovalec finala v Stupi
        List<String> uradni = new ArrayList<>();
        for (JsonNode t : tekmeVira(KONEC).values()) {
            if ("Final".equalsIgnoreCase(t.path("round").path("name").asText())
                    || "Finals".equalsIgnoreCase(t.path("round").path("name").asText())) {
                t.path("participants").forEach(s -> {
                    if (s.path("participant_id").asLong() == t.path("winner").asLong()) {
                        uradni.add(s.path("participant_name").asText());
                    }
                });
            }
        }
        List<String> moji = jdbc.queryForList("SELECT i.ime || ' ' || i.priimek FROM prijava p"
                + " JOIN igralec i ON i.id = p.id_igralec WHERE p.koncno_mesto = 1", String.class);
        assertEquals(uradni.stream().map(PrenosZrebaTest::besede).sorted().toList(),
                moji.stream().map(PrenosZrebaTest::besede).sorted().toList());
        assertEquals(2, moji.size());
        // Preverba v Stupi vse najde enako in odkljuka
        Mockito.when(odjemalec.tekme(DOGODEK)).thenReturn(List.copyOf(tekmeVira(KONEC).values()));
        PrepisStupaDto.Preverba preverba = prepis.preveri(idTurnir);
        assertEquals(List.of(), preverba.razlike());
        assertEquals(90, preverba.potrjenih());
    }

    @Test
    void manjkajociIzidiUstavijoMrezoInSePrevzamejoNaZeljo() throws Exception {
        prenesi(ZREB);
        odigraj(true, 2);
        PrenosZrebaDto brez = prenesi(KONEC);
        assertTrue(brez.kategorije().stream().anyMatch(k -> k.deli().get(1).stanje() == StanjeDela.CAKA_IZIDE
                && k.manjkajociIzidi().size() == 2 && k.manjkajociIzidi().get(0).izid() != null), brez.toString());

        List<Long> vse = brez.kategorije().stream().map(PrenosZrebaDto.Kategorija::idKategorije).toList();
        PrenosZrebaDto s = prenos.prenesi(idTurnir, new PrenosZrebaZahtevaDto(DOGODEK, KONEC, List.of(), null, vse));
        s.kategorije().forEach(k -> assertTrue(k.zapisano() && k.deli().get(1).stanje() != StanjeDela.CAKA_IZIDE,
                k.toString()));
        // prevzeta izida sta v Stupi ze vpisana
        assertEquals(2, prepis.seznam(idTurnir).kategorije().stream().flatMap(k -> k.tekme().stream())
                .filter(PrepisStupaDto.TekmaPrepisa::vpisano).count());
    }

    /* Vrstni red izenacenih doloci zveza: lestvica ga pokaze in to pove. */
    @Test
    void uradniVrstniRedPrevladaNadIzracunom() throws Exception {
        prenesi(ZREB);
        odigraj(true, 0);
        prenesi(KONEC);
        Integer brez = jdbc.queryForObject("SELECT COUNT(*) FROM prijava WHERE uradno_mesto IS NULL", Integer.class);
        assertEquals(0, brez);
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM prijava WHERE mesto_v_skupini <> uradno_mesto",
                Integer.class));
    }

    /* Popravek izida uradni red skupine razveljavi (nastal je iz starega izida); ponovni
       prenos ga vrne, ko se izidi spet ujemajo - tudi, ko je mreza ze prenesena. */
    @Test
    void popravekIzidaRazveljaviUradniRedPonovniPrenosGaVrne() throws Exception {
        prenesi(ZREB);
        odigraj(true, 0);
        prenesi(KONEC);
        String mesta = "SELECT id || ':' || mesto_v_skupini FROM prijava ORDER BY id";
        List<String> prej = jdbc.queryForList(mesta, String.class);
        Map<String, Object> t = jdbc.queryForMap("SELECT id, id_skupina, dobljeni_nizi_1 AS n1, dobljeni_nizi_2 AS n2"
                + " FROM tekma WHERE faza = 'SKUPINA' ORDER BY id LIMIT 1");
        Long id = (Long) t.get("id");
        int n1 = ((Number) t.get("n1")).intValue();
        int n2 = ((Number) t.get("n2")).intValue();

        popravi(id, n2, n1);
        String brezUradnega = "SELECT COUNT(*) FROM prijava WHERE uradno_mesto IS NULL AND id_skupina = ?";
        int clanov = jdbc.queryForObject("SELECT COUNT(*) FROM prijava WHERE id_skupina = ?", Integer.class,
                t.get("id_skupina"));
        assertEquals(clanov, jdbc.queryForObject(brezUradnega, Integer.class, t.get("id_skupina")));
        assertEquals(clanov, jdbc.queryForObject("SELECT COUNT(*) FROM prijava WHERE uradno_mesto IS NULL",
                Integer.class), "druge skupine ga obdrzijo");

        // izid se ne ujema s Stupo: njen red velja za drug izid in se ne vrne
        prenesi(KONEC);
        assertEquals(clanov, jdbc.queryForObject(brezUradnega, Integer.class, t.get("id_skupina")));

        popravi(id, n1, n2);
        prenesi(KONEC);
        assertEquals(prej, jdbc.queryForList(mesta, String.class));
    }

    /* Uradni red, ki nasprotuje zmagam (v arhivu Stupe se to zgodi), se ne zapise. */
    @Test
    void uradniRedProtiZmagamJeOpozorilo() throws Exception {
        obrniPrvoSkupino(POSNETKI.resolve(OBRNJEN));
        prenesi(ZREB);
        odigraj(true, 0);
        PrenosZrebaDto r = prenesi(OBRNJEN);
        assertEquals(1, r.kategorije().stream().flatMap(k -> k.opozorila().stream())
                .filter(o -> o.contains("nasprotuje zmagam")).count(), r.toString());
        List<Long> brez = jdbc.queryForList(
                "SELECT DISTINCT id_skupina FROM prijava WHERE uradno_mesto IS NULL", Long.class);
        assertEquals(1, brez.size());
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM prijava WHERE id_skupina = ? AND mesto_v_skupini = 1",
                Integer.class, brez.get(0)), "mesta po izracunu Turnirka");
        r.kategorije().forEach(k -> assertTrue(k.zapisano(), "mreza se vseeno prenese"));
    }

    /* Zveza red po prenosu pokvari: z njim gredo tudi mesta, ki so bila zapisana po njem. */
    @Test
    void zavrnjenUradniRedVrneMestaPoLestvici() throws Exception {
        obrniPrvoSkupino(POSNETKI.resolve(OBRNJEN));
        prenesi(ZREB);
        odigraj(true, 0);
        String mesta = "SELECT id || ':' || mesto_v_skupini FROM prijava ORDER BY id";
        List<String> poLestvici = jdbc.queryForList(mesta, String.class);
        prenesi(KONEC);
        // kot da bi prejsnji uradni red vsem skupinam zamenjal prvi dve mesti
        jdbc.update("UPDATE prijava SET mesto_v_skupini = 3 - mesto_v_skupini, uradno_mesto = 3 - mesto_v_skupini"
                + " WHERE mesto_v_skupini IN (1, 2)");
        prenesi(OBRNJEN);
        assertEquals(poLestvici, jdbc.queryForList(mesta, String.class));
    }

    /* Izid skupine je drugacen kot v Stupi: mreza se prenese, uradni red te skupine pa ne. */
    @Test
    void prviPrenosMrezeObDrugacnemIziduNeZapiseUradnegaReda() throws Exception {
        prenesi(ZREB);
        odigraj(true, 0);
        Map<String, Object> t = jdbc.queryForMap("SELECT id, id_skupina, dobljeni_nizi_1 AS n1, dobljeni_nizi_2 AS n2"
                + " FROM tekma WHERE faza = 'SKUPINA' ORDER BY id LIMIT 1");
        Long id = (Long) t.get("id");
        int n1 = ((Number) t.get("n1")).intValue();
        int n2 = ((Number) t.get("n2")).intValue();
        popravi(id, n2, n1);

        PrenosZrebaDto r = prenesi(KONEC);
        r.kategorije().forEach(k -> assertTrue(k.zapisano(), k.toString()));
        assertEquals(1, r.kategorije().stream().flatMap(k -> k.opozorila().stream())
                .filter(o -> o.contains("Izid se ne ujema")).count(), r.toString());
        assertEquals(List.of(t.get("id_skupina")), jdbc.queryForList(
                "SELECT DISTINCT id_skupina FROM prijava WHERE uradno_mesto IS NULL", Long.class));

        popravi(id, n1, n2);
        prenesi(KONEC);
        assertEquals(0, jdbc.queryForObject(
                "SELECT COUNT(*) FROM prijava WHERE uradno_mesto IS DISTINCT FROM mesto_v_skupini"
                        + " AND uradno_mesto IS NOT NULL", Integer.class));
    }

    /* Zveza po zacetku zamenja igralca v skupini: del je zaklenjen, prenos ne pade. */
    @Test
    void neznanClanSkupineUradnegaRedaNeZapise() throws Exception {
        prenesi(ZREB);
        odigraj(true, 0);
        prenesi(KONEC);
        // igralec brez tekme v mrezi: ta ostane enaka, zato prenos pride do uradnega reda
        Long prijava = jdbc.queryForObject("SELECT MAX(p.id) FROM prijava p WHERE p.id_skupina IS NOT NULL"
                + " AND NOT EXISTS (SELECT 1 FROM tekma t WHERE t.faza <> 'SKUPINA'"
                + " AND p.id IN (t.id_prijava_1, t.id_prijava_2))", Long.class);
        Long skupina = jdbc.queryForObject("SELECT id_skupina FROM prijava WHERE id = ?", Long.class, prijava);
        jdbc.update("UPDATE prijava SET uradno_mesto = NULL, mesto_v_skupini = 9 WHERE id_skupina = ?", skupina);
        jdbc.update("UPDATE stupa_prijava SET id_udelezenca = -id_udelezenca WHERE id_prijava = ?", prijava);

        PrenosZrebaDto r = prenesi(KONEC);
        assertTrue(r.kategorije().stream().flatMap(k -> k.deli().stream())
                .anyMatch(d -> d.stanje() == PrenosZrebaDto.StanjeDela.ZAKLENJENO), r.toString());
        r.kategorije().forEach(k -> assertNull(k.zadrzek(), k.toString()));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(uradno_mesto) FROM prijava WHERE id_skupina = ?",
                Integer.class, skupina));
    }

    private void popravi(Long id, int nizi1, int nizi2) {
        VnosRezultata vnos = new VnosRezultata(null, nizi1, nizi2, null, null);
        boolean izbira = !tekme.predogledPopravka(id, vnos).izbire().isEmpty();
        tekme.popraviRezultat(id, vnos, izbira ? NacinPopravka.OHRANI_NASLEDNJI_DEL : null);
    }

    /* Posnetek konca, v katerem ima prva predtekmovalna skupina uradna mesta v obratnem redu. */
    private static void obrniPrvoSkupino(Path cilj) throws Exception {
        Files.createDirectories(cilj);
        Path vir = POSNETKI.resolve(KONEC);
        for (String f : PosnetekDogodka.DATOTEKE) {
            Files.copy(vir.resolve(f), cilj.resolve(f), StandardCopyOption.REPLACE_EXISTING);
        }
        JsonNode skupine = JSON.readTree(vir.resolve("skupine.json").toFile());
        JsonNode clani = skupine.path("data").path(0).path("participants");
        for (JsonNode c : clani) {
            ((ObjectNode) c).put("group_rank", clani.size() + 1 - c.path("group_rank").asInt());
        }
        JSON.writeValue(cilj.resolve("skupine.json").toFile(), skupine);
    }

    /* Vsak z vsakim nima drugega dela, ob katerem bi se prenesel uradni vrstni red: prinese ga
       ponovni prenos po koncu, tudi ce zveza izenacene razvrsti drugace kot izracun. */
    @Test
    void vsakZVsakimDobiUradniVrstniRedPoKoncu() throws Exception {
        String zacetek = "257-20261128-090000";
        String konec = "257-20261129-230000";
        enaSkupina(ZREB, zacetek);
        enaSkupina(KONEC, konec);
        List<Long> dekleta = List.of(DEKLETA);
        PrenosZrebaDto r = prenos.prenesi(idTurnir,
                new PrenosZrebaZahtevaDto(DOGODEK, zacetek, List.of(), dekleta, null));
        PrenosZrebaDto.Kategorija k = r.kategorije().stream().filter(PrenosZrebaDto.Kategorija::zapisano).findFirst()
                .orElseThrow();
        assertEquals(PrenosZrebaDto.VrstaDela.VSAK_Z_VSAKIM, k.deli().get(0).vrsta());
        odigraj(true, 0, konec);
        String mesta = "SELECT u.id_udelezenca FROM prijava p"
                + " JOIN stupa_prijava u ON u.id_prijava = p.id ORDER BY p.koncno_mesto";
        List<Long> prej = jdbc.queryForList(mesta, Long.class);
        List<Long> uradno = List.of(prej.get(1), prej.get(0), prej.get(2));
        uradniRed(konec, uradno);

        PrenosZrebaZahtevaDto drugi = new PrenosZrebaZahtevaDto(DOGODEK, konec, List.of(), dekleta, null);
        PrenosZrebaDto s = prenos.prenesi(idTurnir, drugi);
        assertTrue(s.kategorije().stream().flatMap(x -> x.deli().stream())
                .anyMatch(d -> d.vrsta() == PrenosZrebaDto.VrstaDela.VRSTNI_RED), s.toString());
        assertEquals(uradno, jdbc.queryForList(mesta, Long.class));
        // drugic ni vec nicesar novega
        assertTrue(prenos.predogled(idTurnir, drugi).kategorije().stream().flatMap(x -> x.deli().stream())
                .noneMatch(d -> d.vrsta() == PrenosZrebaDto.VrstaDela.VRSTNI_RED));
    }

    /* Posnetek, v katerem imajo dekleta samo prvo skupino in nobenega nadaljevanja; zadnja
       premaga prvo, zato so vse tri v krogu in jih razvrsti zveza. */
    private static void enaSkupina(String izvor, String oznaka) throws Exception {
        Path vir = POSNETKI.resolve(izvor);
        Path cilj = POSNETKI.resolve(oznaka);
        Files.createDirectories(cilj);
        Files.copy(vir.resolve("dogodek.json"), cilj.resolve("dogodek.json"), StandardCopyOption.REPLACE_EXISTING);
        for (String f : PosnetekDogodka.DATOTEKE) {
            Files.copy(vir.resolve(f), cilj.resolve(f), StandardCopyOption.REPLACE_EXISTING);
        }
        JsonNode stopnje = JSON.readTree(vir.resolve("stopnje.json").toFile());
        JsonNode skupine = JSON.readTree(vir.resolve("skupine.json").toFile());
        long prva = 0;
        ArrayNode s = (ArrayNode) stopnje.path("data");
        for (int i = s.size() - 1; i >= 0; i--) {
            if (s.get(i).path("event_category_id").asLong() == DEKLETA) {
                if (s.get(i).path("format_id").asInt() == 1) {
                    prva = s.get(i).path("id").asLong();
                } else {
                    s.remove(i);
                }
            }
        }
        ArrayNode g = (ArrayNode) skupine.path("data");
        JsonNode obdrzana = null;
        for (int i = 0; i < g.size(); i++) {
            if (g.get(i).path("stage_id").asLong() != prva) {
                continue;
            }
            if (obdrzana != null) {
                g.remove(i--);
                continue;
            }
            obdrzana = g.get(i);
        }
        JSON.writeValue(cilj.resolve("stopnje.json").toFile(), stopnje);
        JSON.writeValue(cilj.resolve("skupine.json").toFile(), skupine);
        sklenjenKrog(cilj.resolve("tekme.json"), obdrzana);
    }

    /* Tekmi med prvo in zadnjo skupine zamenja izid; brez izidov (zreb) ne stori nicesar. */
    private static void sklenjenKrog(Path datoteka, JsonNode skupina) throws Exception {
        JsonNode vse = JSON.readTree(datoteka.toFile());
        Map<Long, Integer> zmage = new HashMap<>();
        List<JsonNode> tekmeSkupine = new ArrayList<>();
        for (JsonNode t : vse.path("matches")) {
            if (t.path("group_id").asLong() == skupina.path("id").asLong() && t.path("winner").asLong() > 0) {
                tekmeSkupine.add(t);
                zmage.merge(t.path("winner").asLong(), 1, Integer::sum);
            }
        }
        for (JsonNode t : tekmeSkupine) {
            ObjectNode a = (ObjectNode) t.path("participants").path(0);
            ObjectNode b = (ObjectNode) t.path("participants").path(1);
            long idA = a.path("participant_id").asLong();
            long idB = b.path("participant_id").asLong();
            if (Math.abs(zmage.getOrDefault(idA, 0) - zmage.getOrDefault(idB, 0)) == 2) {
                for (String polje : List.of("sets", "points", "sets_won")) {
                    JsonNode odA = a.get(polje);
                    a.set(polje, b.get(polje));
                    b.set(polje, odA);
                }
                ((ObjectNode) t).put("winner", t.path("winner").asLong() == idA ? idB : idA);
            }
        }
        JSON.writeValue(datoteka.toFile(), vse);
    }

    private static void uradniRed(String oznaka, List<Long> poVrsti) throws Exception {
        Path datoteka = POSNETKI.resolve(oznaka).resolve("skupine.json");
        JsonNode skupine = JSON.readTree(datoteka.toFile());
        for (JsonNode g : skupine.path("data")) {
            for (JsonNode c : g.path("participants")) {
                int mesto = poVrsti.indexOf(c.path("participant_id").asLong()) + 1;
                if (mesto > 0) {
                    ((ObjectNode) c).put("group_rank", mesto);
                }
            }
        }
        JSON.writeValue(datoteka.toFile(), skupine);
    }

    /* Finalne skupine za mesta: v arhivu jih pri posamicnih se ni, zato so tu sestavljene -
       zmagovalke skupin igrajo za prva mesta, drugouvrscene za naslednja. */
    @Test
    void finalneSkupineSePrenesejoPoPredtekmovanju() throws Exception {
        String oznaka = "257-20261129-220000";
        finalneSkupine(POSNETKI.resolve(oznaka));
        prenesi(ZREB);
        odigraj(true, 0);
        PrenosZrebaDto r = prenesi(oznaka);
        PrenosZrebaDto.Kategorija k = r.kategorije().stream().filter(x -> x.idKategorije() == DEKLETA).findFirst()
                .orElseThrow();
        assertNull(k.zadrzek(), k.toString());
        assertEquals(PrenosZrebaDto.VrstaDela.FINALNE_SKUPINE, k.deli().get(1).vrsta());
        assertEquals(StanjeDela.NOVO, k.deli().get(1).stanje(), k.toString());
        assertEquals(SistemTekmovanja.SKUPINE_ZA_MESTA.name(), jdbc.queryForObject(
                "SELECT sistem_tekmovanja FROM dogodek WHERE id = ?", String.class, k.idDogodek()));
        List<Map<String, Object>> finalne = jdbc.queryForList(
                "SELECT oznaka, prvo_mesto FROM skupina WHERE id_dogodek = ? AND stopnja = 2 ORDER BY prvo_mesto",
                k.idDogodek());
        assertEquals(2, finalne.size());
        assertEquals("M1", finalne.get(0).get("oznaka"));
        // nespremenjeno ob ponovitvi
        prenesi(oznaka).kategorije().stream().filter(x -> x.idKategorije() == DEKLETA)
                .forEach(x -> assertEquals(StanjeDela.ENAKO, x.deli().get(1).stanje(), x.toString()));
        // ko so odigrane, imajo vsa dekleta teh skupin koncno mesto
        for (Map<String, Object> t : jdbc.queryForList("SELECT id FROM tekma WHERE id_dogodek = ?"
                + " AND status <> 'KONCANA' ORDER BY id", k.idDogodek())) {
            tekme.vnesiRezultat((Long) t.get("id"), new VnosRezultata(null, 3, 0, null, null));
        }
        assertEquals(2 * steviloSkupinDeklet, jdbc.queryForObject("SELECT COUNT(DISTINCT koncno_mesto) FROM prijava"
                + " WHERE id_dogodek = ? AND koncno_mesto <= ?", Integer.class, k.idDogodek(), 2 * steviloSkupinDeklet));
    }

    private int steviloSkupinDeklet;

    private void finalneSkupine(Path cilj) throws Exception {
        Files.createDirectories(cilj);
        Path vir = POSNETKI.resolve(KONEC);
        for (String f : PosnetekDogodka.DATOTEKE) {
            Files.copy(vir.resolve(f), cilj.resolve(f), StandardCopyOption.REPLACE_EXISTING);
        }
        JsonNode stopnje = JSON.readTree(vir.resolve("stopnje.json").toFile());
        JsonNode skupine = JSON.readTree(vir.resolve("skupine.json").toFile());
        JsonNode tekmeVira = JSON.readTree(vir.resolve("tekme.json").toFile());
        long prva = 0;
        long druga = 0;
        for (JsonNode s : stopnje.path("data")) {
            if (s.path("event_category_id").asLong() == DEKLETA) {
                if (s.path("format_id").asInt() == 1) {
                    prva = s.path("id").asLong();
                } else {
                    druga = s.path("id").asLong();
                    ((ObjectNode) s).put("format_id", 1).put("name", "Final groups");
                }
            }
        }
        List<List<JsonNode>> pasovi = List.of(new ArrayList<>(), new ArrayList<>());
        ArrayNode seznam = (ArrayNode) skupine.path("data");
        List<Long> stare = new ArrayList<>();
        for (int i = seznam.size() - 1; i >= 0; i--) {
            JsonNode g = seznam.get(i);
            if (g.path("stage_id").asLong() == druga) {
                stare.add(g.path("id").asLong());
                seznam.remove(i);
            } else if (g.path("stage_id").asLong() == prva) {
                for (JsonNode c : g.path("participants")) {
                    if (c.path("group_rank").asInt() <= 2) {
                        pasovi.get(c.path("group_rank").asInt() - 1).add(c);
                    }
                }
            }
        }
        steviloSkupinDeklet = pasovi.get(0).size();
        ArrayNode matches = (ArrayNode) tekmeVira.path("matches");
        for (int i = matches.size() - 1; i >= 0; i--) {
            if (stare.contains(matches.get(i).path("group_id").asLong())) {
                matches.remove(i);
            }
        }
        long id = 900_000;
        for (int pas = 0; pas < 2; pas++) {
            List<JsonNode> clani = pasovi.get(pas);
            int od = pas * clani.size() + 1;
            ObjectNode g = seznam.addObject().put("id", 900 + pas).put("stage_id", druga).put("order", pas + 1)
                    .put("name", "Places " + od + "-" + (od + clani.size() - 1));
            ArrayNode p = g.putArray("participants");
            clani.forEach(c -> p.add(((ObjectNode) c.deepCopy()).put("group_rank", 0)));
            int kolo = 0;
            for (int a = 0; a < clani.size(); a++) {
                for (int b = a + 1; b < clani.size(); b++) {
                    ObjectNode t = matches.addObject().put("id", id++).put("group_id", 900 + pas).put("order", 1)
                            .put("status", "NOT_STARTED");
                    t.putObject("round").put("order", ++kolo);
                    ArrayNode strani = t.putArray("participants");
                    for (int stran = 1; stran <= 2; stran++) {
                        ObjectNode s = strani.addObject().put("order", stran)
                                .put("participant_id", clani.get(stran == 1 ? a : b).path("participant_id").asLong());
                        ArrayNode nizi = s.putArray("sets");
                        for (int n = 0; n < 5; n++) {
                            nizi.add(0);
                        }
                    }
                }
            }
        }
        JSON.writeValue(cilj.resolve("stopnje.json").toFile(), stopnje);
        JSON.writeValue(cilj.resolve("skupine.json").toFile(), skupine);
        ((ObjectNode) tekmeVira).put("total_count", matches.size());
        JSON.writeValue(cilj.resolve("tekme.json").toFile(), tekmeVira);
    }

    private static String besede(String ime) {
        return String.join(" ", java.util.Arrays.stream(ime.split(" ")).sorted().toList());
    }

    // ---------- Prepis ----------

    @Test
    void kljukicaPrepisaVeljaZaIzid() throws Exception {
        prenesi(ZREB);
        Map<String, Object> prva = povezaneTekme().get(0);
        Long id = (Long) prva.get("id");
        tekme.vnesiRezultat(id, new VnosRezultata(null, 3, 1, null, null));
        PrepisStupaDto.TekmaPrepisa t = edina();
        assertFalse(t.vpisano());
        assertThrows(DomenskaIzjema.class,
                () -> prepis.oznaci(idTurnir, id, new PrepisStupaDto.Kljukica(true, "IGRANO|1|3:0|")));
        prepis.oznaci(idTurnir, id, new PrepisStupaDto.Kljukica(true, t.odtis()));
        assertTrue(edina().vpisano());
        // popravek vrne tekmo med nevpisane
        jdbc.update("UPDATE tekma SET dobljeni_nizi_2 = 2 WHERE id = ?", id);
        assertFalse(edina().vpisano());
        assertTrue(edina().popravljen());
    }

    @Test
    void preverbaPokazeTipkarskoNapako() throws Exception {
        prenesi(ZREB);
        odigraj(true, 0);
        List<JsonNode> vir = new ArrayList<>(tekmeVira(KONEC).values());
        long pokvarjena = ((Number) povezaneTekme().get(0).get("vir")).longValue();
        vir.replaceAll(t -> {
            if (t.path("id").asLong() != pokvarjena) {
                return t;
            }
            JsonNode kopija = t.deepCopy();
            ((ArrayNode) kopija.path("participants").path(0).path("points")).set(0, 99);
            return kopija;
        });
        Mockito.when(odjemalec.tekme(DOGODEK)).thenReturn(vir);
        PrepisStupaDto.Preverba p = prepis.preveri(idTurnir);
        assertEquals(1, p.razlike().size());
        assertEquals(65, p.potrjenih());
    }

    // ---------- Zascita uvoza ----------

    @Test
    void povezanegaDogodkaUvozNeUvozi() {
        prenesi(ZREB);
        assertThrows(DomenskaIzjema.class, () -> uvoz.predogled(DOGODEK, null));
        assertThrows(DomenskaIzjema.class,
                () -> uvoz.uvozi(DOGODEK, new UvozZahtevaDto(KONEC, List.of(), false)));
        assertNotNull(prenos.povezava(idTurnir).prenesenoOb());
    }

    // ---------- Pomozno ----------

    private PrepisStupaDto.TekmaPrepisa edina() {
        List<PrepisStupaDto.TekmaPrepisa> vse = prepis.seznam(idTurnir).kategorije().stream()
                .flatMap(k -> k.tekme().stream()).toList();
        assertEquals(1, vse.size());
        return vse.get(0);
    }

    private static PrenosZrebaZahtevaDto zahteva(String posnetek) {
        return new PrenosZrebaZahtevaDto(DOGODEK, posnetek, List.of(), null, null);
    }

    private PrenosZrebaDto prenesi(String posnetek) {
        return prenos.prenesi(idTurnir, zahteva(posnetek));
    }

    private int stevilo(String tabela) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM " + tabela, Integer.class);
    }

    /* Zamenja nasprotnika prvih dveh tekem istega kola - zreb ni vec uraden. */
    private void zamenjajIgralca() {
        List<Map<String, Object>> t = jdbc.queryForList("SELECT id, id_prijava_2 AS p FROM tekma"
                + " WHERE id_dogodek = (SELECT MIN(id) FROM dogodek) AND kolo = 1 ORDER BY id LIMIT 2");
        jdbc.update("UPDATE tekma SET id_prijava_2 = ? WHERE id = ?", t.get(1).get("p"), t.get(0).get("id"));
        jdbc.update("UPDATE tekma SET id_prijava_2 = ? WHERE id = ?", t.get(0).get("p"), t.get(1).get("id"));
    }

    private List<Map<String, Object>> povezaneTekme() {
        return jdbc.queryForList("""
                SELECT t.id AS id, t.kolo AS kolo, t.faza AS faza, s.id_tekme_stupe AS vir,
                       u1.id_udelezenca AS u1, u2.id_udelezenca AS u2,
                       i1.ime || ' ' || i1.priimek AS igralec1, i2.ime || ' ' || i2.priimek AS igralec2
                FROM tekma t JOIN stupa_tekma s ON s.id_tekma = t.id
                LEFT JOIN prijava p1 ON p1.id = t.id_prijava_1 LEFT JOIN igralec i1 ON i1.id = p1.id_igralec
                LEFT JOIN prijava p2 ON p2.id = t.id_prijava_2 LEFT JOIN igralec i2 ON i2.id = p2.id_igralec
                LEFT JOIN stupa_prijava u1 ON u1.id_prijava = p1.id
                LEFT JOIN stupa_prijava u2 ON u2.id_prijava = p2.id
                ORDER BY t.id""");
    }

    /* Vpise izide iz koncnega posnetka; zadnjih izpusti tekem iste kategorije ne vpise. */
    private void odigraj(boolean skupine, int izpusti) throws Exception {
        odigraj(skupine, izpusti, KONEC);
    }

    private void odigraj(boolean skupine, int izpusti, String posnetek) throws Exception {
        Map<Long, JsonNode> vir = tekmeVira(posnetek);
        for (int kolo = 1; kolo <= 8; kolo++) {
            List<Map<String, Object>> kola = new ArrayList<>();
            for (Map<String, Object> t : povezaneTekme()) {
                if ("SKUPINA".equals(t.get("faza")) == skupine && ((Number) t.get("kolo")).intValue() == kolo) {
                    kola.add(t);
                }
            }
            for (Map<String, Object> t : kola) {
                if (izpusti > 0) {
                    izpusti--;
                    continue;
                }
                IzidStupe izid = IzidStupe.beri(vir.get(((Number) t.get("vir")).longValue()),
                        ((Number) t.get("u1")).longValue(), ((Number) t.get("u2")).longValue());
                assertNotNull(izid, "igralca tekme sta ista kot v Stupi: " + t);
                tekme.vnesiRezultat((Long) t.get("id"), izid.vVnos());
            }
        }
    }

    private static Map<Long, JsonNode> tekmeVira(String posnetek) throws Exception {
        Map<Long, JsonNode> r = new HashMap<>();
        JsonNode vse = JSON.readTree(POSNETKI.resolve(posnetek).resolve("tekme.json").toFile());
        vse.path("matches").forEach(t -> r.put(t.path("id").asLong(), t));
        return r;
    }

    @AfterEach
    void pocisti() {
        for (String sql : List.of("DELETE FROM rating_zgodovina", "DELETE FROM rating_stanje", "DELETE FROM niz",
                "UPDATE tekma SET id_izvor_tekma_1 = NULL, id_izvor_tekma_2 = NULL, id_prenesena = NULL",
                "DELETE FROM tekma", "DELETE FROM prijava", "DELETE FROM skupina", "DELETE FROM dogodek",
                "DELETE FROM turnir", "DELETE FROM zunanja_povezava", "DELETE FROM uvoz_zagon",
                "DELETE FROM igralec", "DELETE FROM klub")) {
            jdbc.update(sql);
        }
    }

    private static void razpakiraj(String ime, Path mapa) throws Exception {
        Files.createDirectories(mapa);
        Path izvor = Path.of(PrenosZrebaTest.class.getResource("/stupa/" + ime).toURI());
        try (var datoteke = Files.list(izvor)) {
            for (Path gz : datoteke.toList()) {
                try (InputStream in = new GZIPInputStream(Files.newInputStream(gz))) {
                    Files.copy(in, mapa.resolve(gz.getFileName().toString().replace(".gz", "")),
                            StandardCopyOption.REPLACE_EXISTING);
                }
            }
        }
    }
}
