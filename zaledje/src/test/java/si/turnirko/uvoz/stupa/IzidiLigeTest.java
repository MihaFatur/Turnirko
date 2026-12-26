/* Prenos izidov lige iz Stupe v ligo, ki se vodi v Turnirku (IzidiLigeStoritev): kaj
   nastane v bazi, kaj ostane nedotaknjeno in kdaj srecanje pocaka na admina.

   Namenoma brez @Transactional: vsako srecanje se vpise v svoji transakciji in prav to,
   da se neuspelo razveljavi, ostala pa ostanejo, je tu predmet preverbe. */
package si.turnirko.uvoz.stupa;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.file.Path;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import si.turnirko.dto.EkipaVnos;
import si.turnirko.dto.KaderVnos;
import si.turnirko.dto.LigaVnos;
import si.turnirko.dto.PorociloSamodejnegaUvozaDto;
import si.turnirko.dto.SrecanjeDto;
import si.turnirko.modeli.FormatSrecanja;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.Klub;
import si.turnirko.modeli.RavenTekmovanja;
import si.turnirko.modeli.Spol;
import si.turnirko.modeli.SpolKategorija;
import si.turnirko.repozitoriji.IgralecRepozitorij;
import si.turnirko.repozitoriji.KlubRepozitorij;
import si.turnirko.storitve.LigaStoritev;
import si.turnirko.storitve.SrecanjeStoritev;
import si.turnirko.uvoz.stupa.TestnaLigaStupe.Oseba;

@SpringBootTest
@ActiveProfiles("test")
class IzidiLigeTest {

    private static final long DOGODEK = 9250;
    private static final LocalDate DANES = LocalDate.of(2026, 10, 19);
    private static final LocalDate OD = DANES.minusDays(45);

    @Autowired IzidiLigeStoritev izidi;
    @Autowired LigaStoritev lige;
    @Autowired SrecanjeStoritev srecanja;
    @Autowired IgralecRepozitorij igralci;
    @Autowired KlubRepozitorij klubi;
    @Autowired JdbcTemplate jdbc;

    @TempDir Path mapa;

    private final TestnaLigaStupe stupa = new TestnaLigaStupe(DOGODEK);
    private VodenoVTurnirku.Liga zapis;
    private long prvo;    // Alfa : Beta
    private long drugo;   // Beta : Alfa
    private Long klubBeta;
    private final long[] alfa = new long[5];
    private final long[] beta = new long[5];

    @BeforeEach
    void ligaZDvemaEkipama() {
        Long liga = lige.ustvari(new LigaVnos("Testna liga", "2026/27", SpolKategorija.MOSKI, FormatSrecanja.SNTL_PRVA,
                5, 4, true, 2, 1, 0, false, false, RavenTekmovanja.URADNO, false, null,
                LocalDateTime.of(2026, 10, 3, 10, 0), 7)).id();
        ekipa(liga, "Alfa", alfa);
        klubBeta = ekipa(liga, "Beta", beta);
        lige.generirajRazpored(liga);
        for (SrecanjeDto s : srecanja.zaLigo(liga)) {
            String domaci = jdbc.queryForObject("SELECT e.ime FROM srecanje s JOIN ekipa e ON e.id = s.id_ekipa_domaci"
                    + " WHERE s.id = ?", String.class, s.id());
            if ("Alfa".equals(domaci)) {
                prvo = s.id();
            } else {
                drugo = s.id();
            }
        }
        zapis = new VodenoVTurnirku.Liga(DOGODEK, liga, "Testna liga", Map.of());
    }

    @Test
    void odigranoSrecanjeJeVpisanoKotZapisnik() {
        odigrano(1, "Alfa", "Beta", a(1), a(2), a(3), b(1), b(2), b(3));
        List<LocalDate> predVpisom = new ArrayList<>();

        IzidiLigeStoritev.Izid r = izidi.prenesi(stupa.posnetek(mapa), zapis, false, DANES, OD, "samodejno",
                predVpisom::add);

        PorociloSamodejnegaUvozaDto.Liga p = r.porocilo();
        assertNull(p.napaka());
        assertEquals(List.of(), p.cakajo());
        assertEquals("4 : 1", p.vpisana().get(0).izid());
        assertEquals(1, p.brezIzida().size(), "povratno srecanje je mimo, izida pri Stupi pa ni");
        assertEquals(LocalDate.of(2026, 10, 4), r.preracunOd());
        assertEquals(List.of(LocalDate.of(2026, 10, 4)), predVpisom);

        assertEquals("KONCANO 4:1 2026-10-04 11:30", srecanje(prvo), "termin je dan in ura iz Stupe");
        assertEquals("A" + alfa[1] + " B" + alfa[2] + " C" + alfa[3] + " X" + beta[1] + " Y" + beta[2] + " Z" + beta[3],
                jdbc.queryForObject("SELECT string_agg(pozicija || id_igralec, ' ' ORDER BY pozicija)"
                        + " FROM postava_srecanja WHERE id_srecanje = ?", String.class, prvo));
        assertEquals("11:7,11:8,9:11,11:6", jdbc.queryForObject("SELECT string_agg(n.tocke_domaci || ':' || n.tocke_gost,"
                + " ',' ORDER BY n.zaporedna_st) FROM niz_srecanja n JOIN tekma_srecanja t ON t.id = n.id_tekma_srecanja"
                + " WHERE t.id_srecanje = ? AND t.zaporedje = 2", String.class, prvo));
        assertEquals("RAZPORED", srecanje(drugo).split(" ")[0]);
        assertEquals(1, stevilo("SELECT COUNT(*) FROM uvoz_zagon WHERE izvedel = 'samodejno' AND izid = 'USPEH'"));
    }

    @Test
    void drugiZagonNeSpremeniNicesarRazlikoPaSamoJavi() {
        odigrano(1, "Alfa", "Beta", a(1), a(2), a(3), b(1), b(2), b(3));
        prenesi(false);
        String prej = tekme();

        PorociloSamodejnegaUvozaDto.Liga znova = prenesi(false);
        assertEquals(0, znova.vpisana().size());
        assertEquals(List.of(), znova.razlike());

        // popravek pri Stupi po vpisu
        jdbc.update("UPDATE tekma_srecanja SET dobljeni_nizi_gost = 2 WHERE id_srecanje = ? AND zaporedje = 3", prvo);
        String popravljeno = tekme();
        PorociloSamodejnegaUvozaDto.Liga razlika = prenesi(false);
        assertEquals(1, razlika.razlike().size());
        assertTrue(razlika.razlike().get(0).contains("3. tekma"), () -> razlika.razlike().toString());
        assertEquals(popravljeno, tekme(), "ze vpisanega srecanja uvoz ne spremeni");
        assertTrue(!prej.equals(popravljeno));
    }

    @Test
    void poskusniZagonNePustiSledi() {
        odigrano(1, "Alfa", "Beta", a(1), a(2), a(3), b(1), b(2), nov(77, "Nov Izmišljen"));
        int igralcev = stevilo("SELECT COUNT(*) FROM igralec");
        List<LocalDate> predVpisom = new ArrayList<>();

        PorociloSamodejnegaUvozaDto.Liga p = izidi.prenesi(stupa.posnetek(mapa), zapis, true, DANES, OD, "admin",
                predVpisom::add).porocilo();

        assertEquals(1, p.vpisana().size());
        assertEquals(1, p.vpisana().get(0).noviIgralci().size());
        assertEquals("RAZPORED", srecanje(prvo).split(" ")[0]);
        assertEquals(igralcev, stevilo("SELECT COUNT(*) FROM igralec"));
        assertEquals(0, stevilo("SELECT COUNT(*) FROM uvoz_zagon"));
        assertEquals(0, stevilo("SELECT COUNT(*) FROM postava_srecanja"));
        assertEquals(List.of(), predVpisom);
    }

    @Test
    void novIgralecDobiKlubEkipeInMestoVKadru() {
        odigrano(1, "Alfa", "Beta", a(1), a(2), a(3), b(1), b(2), nov(77, "Nov Izmišljen"));

        PorociloSamodejnegaUvozaDto.Liga p = prenesi(false);

        assertEquals(List.of(), p.cakajo());
        assertEquals(1, p.vpisana().get(0).noviIgralci().size());
        assertEquals(1, stevilo("SELECT COUNT(*) FROM igralec i JOIN kader_ekipe k ON k.id_igralec = i.id"
                + " WHERE i.ntzs_licenca = '077/26/27' AND i.id_klub = " + klubBeta));
        assertEquals(1, stevilo("SELECT COUNT(*) FROM zunanja_povezava WHERE vrsta = 'IGRALEC' AND zunanji_id = '77'"));
    }

    /* Dvom o enem igralcu ustavi njegovo srecanje, drugega pa ne. */
    @Test
    void nezanesljivaOsebaUstaviSamoSvojeSrecanje() {
        Igralec soimenjak = igralec("Dvomljiv", "Izmišljen", LocalDate.of(1900, 1, 1), null);
        odigrano(1, "Alfa", "Beta", a(1), a(2), a(3), b(1), b(2), b(3));
        odigrano(2, "Beta", "Alfa", b(1), b(2), b(3), a(1), a(2), nov(78, "Izmišljen Dvomljiv"));
        int igralcev = stevilo("SELECT COUNT(*) FROM igralec");
        String prej = srecanje(drugo); // kolo in s tem termin doloci zreb
        List<LocalDate> predVpisom = new ArrayList<>();

        PorociloSamodejnegaUvozaDto.Liga p = izidi.prenesi(stupa.posnetek(mapa), zapis, false, DANES, OD,
                "samodejno", predVpisom::add).porocilo();

        assertEquals(List.of(LocalDate.of(2026, 10, 4)), predVpisom, "cakajoce srecanje ne sprozi preracuna");
        assertEquals(1, p.vpisana().size());
        assertEquals(1, p.cakajo().size());
        assertTrue(p.cakajo().get(0).razlog().contains("Dvomljiv"), () -> p.cakajo().toString());
        assertEquals("KONCANO", srecanje(prvo).split(" ")[0]);
        assertTrue(prej.startsWith("RAZPORED 0:0"));
        assertEquals(prej, srecanje(drugo), "tudi termin ostane");
        assertEquals(0, stevilo("SELECT COUNT(*) FROM postava_srecanja WHERE id_srecanje = " + drugo));
        assertEquals(0, stevilo("SELECT COUNT(*) FROM kader_ekipe WHERE id_igralec = " + soimenjak.getId()));
        assertEquals(igralcev, stevilo("SELECT COUNT(*) FROM igralec"));

        // admin osebo poveze (uvoz turnirja, /uvoz) - naslednji zagon srecanje vpise
        jdbc.update("INSERT INTO zunanja_povezava (vir, vrsta, zunanji_id, id_lokalni)"
                + " VALUES ('STUPA', 'IGRALEC', '78', ?)", soimenjak.getId());
        assertEquals(1, prenesi(false).vpisana().size());
        assertEquals("KONCANO", srecanje(drugo).split(" ")[0]);
    }

    /* Prestavljeno v Turnirku, pri Stupi pa je ostal dan kola: velja termin Turnirka, sicer
       bi rating tekme uvrstil prezgodaj. Popravljen dan pri Stupi (izven kola) velja. */
    @Test
    void prestavljenoSrecanjeObdrziTerminTurnirka() {
        long srecanje = ligaSStirimiEkipami();
        String danKola = srecanje(srecanje).split(" ")[2];
        jdbc.update("UPDATE srecanje SET predviden_zacetek = '2026-10-18 17:00' WHERE id = ?", srecanje);

        odigrano(9, srecanje, danKola + "T11:30:00");
        IzidiLigeStoritev.Izid r = izidi.prenesi(stupa.posnetek(mapa), zapis, true, DANES, OD, "samodejno", d -> {});
        assertEquals(List.of(), r.porocilo().cakajo());
        assertEquals(LocalDate.of(2026, 10, 18), r.preracunOd());
        assertEquals(LocalDateTime.of(2026, 10, 18, 17, 0), r.porocilo().vpisana().get(0).zacetek());
        assertEquals(1, r.porocilo().opombe().size(), "dvom o dnevu je v porocilu");

        // Stupa ima svoj dan izven kola: tam so termin popravili, zato velja njihov
        jdbc.update("UPDATE srecanje SET predviden_zacetek = (SELECT max(x.predviden_zacetek) FROM srecanje x"
                + " WHERE x.id_liga = srecanje.id_liga AND x.kolo = srecanje.kolo AND x.id <> srecanje.id)"
                + " WHERE id = ?", srecanje);
        stupa.pobrisi();
        odigrano(9, srecanje, "2026-10-18T11:30:00");
        assertEquals(1, prenesi(false).vpisana().size());
        assertEquals("KONCANO 4:1 2026-10-18 11:30", srecanje(srecanje));
    }

    /* Prestavljeno je vec srecanj istega kola: nasi termini takrat ne povedo, kdaj je bilo
       kolo, povedo pa dnevi pri Stupi. */
    @Test
    void prestavljenoCeloKoloObdrziTermineTurnirka() {
        long prvoKola = ligaSStirimiEkipami();
        long drugoKola = jdbc.queryForObject("SELECT x.id FROM srecanje s JOIN srecanje x ON x.id_liga = s.id_liga"
                + " AND x.kolo = s.kolo AND x.id <> s.id WHERE s.id = ?", Long.class, prvoKola);
        String danKola = srecanje(prvoKola).split(" ")[2];
        jdbc.update("UPDATE srecanje SET predviden_zacetek = '2026-10-18 17:00' WHERE id IN (?, ?)", prvoKola, drugoKola);
        odigrano(9, prvoKola, danKola + "T11:30:00");
        odigrano(10, drugoKola, danKola + "T11:30:00");

        PorociloSamodejnegaUvozaDto.Liga p = prenesi(false);
        assertEquals(List.of(), p.cakajo());
        assertEquals("KONCANO 4:1 2026-10-18 17:00", srecanje(prvoKola));
        assertEquals("KONCANO 4:1 2026-10-18 17:00", srecanje(drugoKola));
        assertEquals(2, p.opombe().size());
    }

    /* Stupa ima povratno srecanje vpisano z isto domaco ekipo kot prvo, ki je pri nas ze
       koncano: izida ni kam dati, tiho pa ne sme izginiti. */
    @Test
    void odvecniIzidPriStupiJeRazlika() {
        odigrano(1, "Alfa", "Beta", a(1), a(2), a(3), b(1), b(2), b(3));
        assertEquals(1, prenesi(false).vpisana().size());
        odigrano(2, "Alfa", "Beta", a(1), a(2), a(3), b(1), b(2), b(3));

        PorociloSamodejnegaUvozaDto.Liga p = prenesi(false);
        assertEquals(0, p.vpisana().size());
        assertEquals(1, p.razlike().size());
        assertTrue(p.razlike().get(0).contains("povratno"), () -> p.razlike().toString());
    }

    @Test
    void menjavaGreVZapisnikInNeVPostavo() {
        TestnaLigaStupe.Srecanje s = stupa.srecanje(1, "Alfa", "Beta", "2026-10-04T11:30:00").izid(4, 1);
        s.tekma(1, List.of(a(1), a(2)), List.of(b(1), b(2)), 11, 7, 11, 8, 11, 6)
                .tekma(2, List.of(a(2)), List.of(b(1)), 11, 7, 11, 8, 11, 6)
                .tekma(3, List.of(a(1)), List.of(b(3)), 7, 11, 8, 11, 6, 11)
                .tekma(4, List.of(a(3)), List.of(b(2)), 11, 7, 11, 8, 11, 6)
                .tekma(5, List.of(a(4)), List.of(b(3)), 11, 7, 11, 8, 11, 6)
                .tekma(6, List.of(a(3)), List.of(b(1))).tekma(7, List.of(a(1)), List.of(b(2)));

        assertEquals(List.of(), prenesi(false).cakajo());
        assertEquals(alfa[2], jdbc.queryForObject("SELECT id_igralec FROM postava_srecanja WHERE id_srecanje = ?"
                + " AND pozicija = 'B'", Long.class, prvo));
        assertEquals(alfa[4], jdbc.queryForObject("SELECT id_igralec_domaci FROM tekma_srecanja WHERE id_srecanje = ?"
                + " AND zaporedje = 5", Long.class, prvo));
    }

    @Test
    void izidKiSePoVpisuNeUjemaSeRazveljavi() {
        odigrano(1, "Alfa", "Beta", a(1), a(2), a(3), b(1), b(2), b(3)).izid(4, 2);

        PorociloSamodejnegaUvozaDto.Liga p = prenesi(false);

        assertEquals(0, p.vpisana().size());
        assertTrue(p.cakajo().get(0).razlog().contains("4 : 2"), () -> p.cakajo().toString());
        assertEquals("RAZPORED", srecanje(prvo).split(" ")[0]);
        assertEquals(0, stevilo("SELECT COUNT(*) FROM tekma_srecanja WHERE id_srecanje = " + prvo));
    }

    /* Id lige je id iz baze - v drugi bazi je pod njim lahko druga liga. */
    @Test
    void ligaZDrugimImenomSeNeSpremeni() {
        odigrano(1, "Alfa", "Beta", a(1), a(2), a(3), b(1), b(2), b(3));
        zapis = new VodenoVTurnirku.Liga(DOGODEK, zapis.liga(), "Neka druga liga", Map.of());

        PorociloSamodejnegaUvozaDto.Liga p = prenesi(false);

        assertNotNull(p.napaka());
        assertEquals("RAZPORED", srecanje(prvo).split(" ")[0]);
    }

    @Test
    void neznanaEkipaInDvaIzidaCakataAdmina() {
        odigrano(1, "Alfa", "Beta", a(1), a(2), a(3), b(1), b(2), b(3));
        odigrano(2, "Alfa", "Beta", a(1), a(2), a(3), b(1), b(2), b(3));
        odigrano(3, "Alfa", "Gama", a(1), a(2), a(3), b(1), b(2), b(3));

        PorociloSamodejnegaUvozaDto.Liga p = prenesi(false);

        assertEquals(0, p.vpisana().size());
        assertEquals(2, p.cakajo().size());
        assertEquals("RAZPORED", srecanje(prvo).split(" ")[0]);
    }

    /* Stupa ima srecanje samo z zamenjano domaco ekipo, povratnega v ligi pa je: izid ne
       sme pristati pri povratnem. */
    @Test
    void srecanjePovratnegaKolaNiPrvo() {
        odigrano(1, "Beta", "Alfa", b(1), b(2), b(3), a(1), a(2), a(3));

        assertEquals(1, prenesi(false).vpisana().size());
        assertEquals("RAZPORED", srecanje(prvo).split(" ")[0]);
        assertEquals("KONCANO", srecanje(drugo).split(" ")[0]);
    }

    @AfterEach
    void pocisti() {
        for (String sql : List.of("DELETE FROM rating_zgodovina", "DELETE FROM rating_stanje",
                "DELETE FROM niz_srecanja", "DELETE FROM tekma_srecanja", "DELETE FROM postava_srecanja",
                "DELETE FROM srecanje", "DELETE FROM kader_ekipe", "DELETE FROM ekipa", "DELETE FROM liga",
                "DELETE FROM zunanja_povezava", "DELETE FROM uvoz_zagon", "DELETE FROM igralec", "DELETE FROM klub")) {
            jdbc.update(sql);
        }
    }

    // ---------- Pomozno ----------

    private PorociloSamodejnegaUvozaDto.Liga prenesi(boolean poskus) {
        return izidi.prenesi(stupa.posnetek(mapa), zapis, poskus, DANES, OD, "samodejno", dan -> {}).porocilo();
    }

    /* 4 : 1, zadnji tekmi neodigrani (dvojice, B-X, A-Z, C-Y, B-Z). */
    private TestnaLigaStupe.Srecanje odigrano(long id, String domaci, String gost, Oseba a, Oseba b, Oseba c,
                                              Oseba x, Oseba y, Oseba z) {
        return odigrano(id, domaci, gost, id == 1 ? "2026-10-04T11:30:00" : "2026-10-11T00:00:00", a, b, c, x, y, z);
    }

    private TestnaLigaStupe.Srecanje odigrano(long id, String domaci, String gost, String zacetek, Oseba a, Oseba b,
                                              Oseba c, Oseba x, Oseba y, Oseba z) {
        return stupa.srecanje(id, domaci, gost, zacetek).izid(4, 1)
                .tekma(1, List.of(a, b), List.of(x, y), 11, 7, 11, 8, 11, 6)
                .tekma(2, List.of(b), List.of(x), 11, 7, 11, 8, 9, 11, 11, 6)
                .tekmaObrnjena(3, List.of(a), List.of(z), 7, 11, 8, 11, 6, 11)
                .tekma(4, List.of(c), List.of(y), 11, 7, 11, 8, 11, 6)
                .tekma(5, List.of(b), List.of(z), 11, 7, 11, 8, 11, 6)
                .tekma(6, List.of(c), List.of(x))
                .tekma(7, List.of(a), List.of(y));
    }

    /* Srecanje Turnirka, odigrano pri Stupi: ekipi in igralci so iz razporeda. */
    private void odigrano(long id, long srecanje, String zacetek) {
        String[] ekipi = jdbc.queryForObject("SELECT d.ime || '|' || g.ime FROM srecanje s"
                + " JOIN ekipa d ON d.id = s.id_ekipa_domaci JOIN ekipa g ON g.id = s.id_ekipa_gost WHERE s.id = ?",
                String.class, srecanje).split("\\|");
        odigrano(id, ekipi[0], ekipi[1], zacetek, oseba(ekipi[0], 1), oseba(ekipi[0], 2), oseba(ekipi[0], 3),
                oseba(ekipi[1], 1), oseba(ekipi[1], 2), oseba(ekipi[1], 3));
    }

    private static Oseba oseba(String ekipa, int i) {
        return Oseba.samoIme(100L * (1 + List.of("Alfa", "Beta", "Gama", "Delta").indexOf(ekipa)) + i,
                ekipa + " " + stevnik(i));
    }

    /* Kolo z dvema srecanjema: iz drugega se vidi, kdaj je bilo kolo. Vrne srecanje
       Alfe in Bete; zapis kaze na novo ligo. */
    private long ligaSStirimiEkipami() {
        Long liga = lige.ustvari(new LigaVnos("Velika liga", "2026/27", SpolKategorija.MOSKI, FormatSrecanja.SNTL_PRVA,
                5, 4, false, 2, 1, 0, false, false, RavenTekmovanja.URADNO, false, null,
                LocalDateTime.of(2026, 9, 26, 10, 0), 7)).id();
        for (String ime : List.of("Alfa", "Beta", "Gama", "Delta")) {
            if (!"Alfa".equals(ime) && !"Beta".equals(ime)) {
                ekipa(liga, ime, new long[5]);
                continue;
            }
            Long klub = jdbc.queryForObject("SELECT id FROM klub WHERE ime = ?", Long.class, "NTK " + ime);
            Long ekipa = lige.dodajEkipo(liga, new EkipaVnos(klub, null, ime)).id();
            long[] kader = "Alfa".equals(ime) ? alfa : beta;
            for (int i = 1; i < kader.length; i++) {
                lige.dodajVKader(ekipa, new KaderVnos(kader[i], i));
            }
        }
        lige.generirajRazpored(liga);
        zapis = new VodenoVTurnirku.Liga(DOGODEK, liga, "Velika liga", Map.of());
        return jdbc.queryForObject("SELECT s.id FROM srecanje s JOIN ekipa d ON d.id = s.id_ekipa_domaci"
                + " JOIN ekipa g ON g.id = s.id_ekipa_gost WHERE s.id_liga = ? AND d.ime IN ('Alfa', 'Beta')"
                + " AND g.ime IN ('Alfa', 'Beta')", Long.class, liga);
    }

    private Long ekipa(Long liga, String ime, long[] kader) {
        Klub klub = klubi.save(new Klub("NTK " + ime, null));
        Long ekipa = lige.dodajEkipo(liga, new EkipaVnos(klub.getId(), null, ime)).id();
        for (int i = 1; i < kader.length; i++) {
            kader[i] = igralec(stevnik(i), ime, LocalDate.of(1990, 3, i), klub).getId();
            lige.dodajVKader(ekipa, new KaderVnos(kader[i], i));
        }
        return klub.getId();
    }

    private Igralec igralec(String ime, String priimek, LocalDate rojstvo, Klub klub) {
        Igralec i = new Igralec();
        i.setIme(ime);
        i.setPriimek(priimek);
        i.setSpol(Spol.MOSKI);
        i.setDatumRojstva(rojstvo);
        i.setKlub(klub);
        return igralci.save(i);
    }

    private static String stevnik(int i) {
        return List.of("", "Prvi", "Drugi", "Tretji", "Četrti").get(i);
    }

    private static Oseba a(int i) {
        return Oseba.samoIme(100 + i, "Alfa " + stevnik(i));
    }

    private static Oseba b(int i) {
        return Oseba.samoIme(200 + i, "Beta " + stevnik(i));
    }

    private static Oseba nov(long id, String ime) {
        return new Oseba(id, ime, "2001-02-03", "Male", "0" + id + "/26/27");
    }

    private String srecanje(long id) {
        return jdbc.queryForObject("SELECT status || ' ' || dobljene_domaci || ':' || dobljene_gost || ' '"
                + " || to_char(predviden_zacetek, 'YYYY-MM-DD HH24:MI') FROM srecanje WHERE id = ?", String.class, id);
    }

    private String tekme() {
        return jdbc.queryForObject("SELECT string_agg(zaporedje || '=' || dobljeni_nizi_domaci || ':'"
                + " || dobljeni_nizi_gost || status, ' ' ORDER BY id) FROM tekma_srecanja", String.class);
    }

    private int stevilo(String sql) {
        return jdbc.queryForObject(sql, Integer.class);
    }
}
