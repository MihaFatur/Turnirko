/* Iztek preizkusa Premium (V90): ena e-posta s seznamom zaklenjenega in kodo za 10 %,
   ki velja 24 ur; popust gre kot Stripov kupon na prvo placilo, seja placila pa se zapre
   z rokom ponudbe. */
package si.turnirko.storitve;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import si.turnirko.dto.NadgradnjaVnos;
import si.turnirko.dto.NarocninaDto;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.modeli.CiklusPlacila;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.Narocnina;
import si.turnirko.modeli.Paket;
import si.turnirko.modeli.StatusNarocnine;
import si.turnirko.modeli.StatusRacuna;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.Vloga;
import si.turnirko.posta.PomnilniskiPosiljatelj;
import si.turnirko.repozitoriji.NarocninaRepozitorij;
import si.turnirko.repozitoriji.UporabnikRepozitorij;

class PonudbaPoPreizkusuTest extends IntegracijskiTest {

    private static final String KUPON = "co_preizkus10";

    @Autowired private PonudbaPoPreizkusuStoritev ponudba;
    @Autowired private PreizkusPremiumStoritev preizkus;
    @Autowired private PlacilaStoritev placila;
    @Autowired private UpravljanjeNarocnineStoritev upravljanje;
    @Autowired private UporabnikRepozitorij uporabnikRepozitorij;
    @Autowired private NarocninaRepozitorij narocninaRepozitorij;
    @Autowired private PomnilniskiPosiljatelj posta;
    @MockitoBean private StripeNarocnine stripe;

    private final LocalDateTime zdaj = LocalDateTime.now().truncatedTo(ChronoUnit.MILLIS);

    @BeforeEach
    void pripravi() {
        posta.pocisti();
        ponudba.pozabiKupon();
        when(stripe.ustvariKupon("Po preizkusu Premium 10 %", 10)).thenReturn(KUPON);
    }

    @AfterEach
    void pocisti() {
        SecurityContextHolder.clearContext();
    }

    // ---------- e-posta ----------

    @Test
    void obIztekuGreEnaEpostaSKodoCenamiInSeznamom() {
        Uporabnik u = igralec("ana@test.si");
        Narocnina n = preizkus(u, zdaj.minusMinutes(20));

        assertEquals(1, ponudba.obvestiOIzteku(zdaj));

        assertTrue(n.getPonudbaKoda().matches("PREMIUM-[A-Z2-9]{4}"), n.getPonudbaKoda());
        assertEquals(zdaj.plusHours(24).truncatedTo(ChronoUnit.MINUTES), n.getPonudbaVeljaDo());
        PomnilniskiPosiljatelj.Sporocilo s = posta.zadnje("ana@test.si").orElseThrow();
        assertTrue(s.zadeva().contains("preizkus Premium je potekel"), s.zadeva());
        for (String del : List.of(n.getPonudbaKoda(), "Forma in nasprotniki", "Napoved tekme",
                "17,99 €", "19,99 €", "2,69 €", "2,99 €", "/narocnina", "prvo plačilo")) {
            assertTrue(s.besedilo().contains(del), "v e-posti manjka: " + del + "\n" + s.besedilo());
        }

        assertEquals(0, ponudba.obvestiOIzteku(zdaj.plusHours(1)), "e-posta gre samo enkrat");
        assertEquals(1, posta.vsa().size());
    }

    @Test
    void mlajsiOd21LetVidiSvojoCeno() {
        Uporabnik u = igralec("mladi@test.si");
        u.setPrijavljeniDatumRojstva(LocalDate.now().minusYears(17));
        preizkus(u, zdaj.minusMinutes(20));

        ponudba.obvestiOIzteku(zdaj);

        String besedilo = posta.zadnje("mladi@test.si").orElseThrow().besedilo();
        assertTrue(besedilo.contains("8,99 €") && besedilo.contains("1,79 €"), besedilo);
        assertFalse(besedilo.contains("19,99 €"), besedilo);
    }

    @Test
    void predIztekomInDavnoPotekliEposteNeDobijo() {
        Narocnina tece = preizkus(igralec("tece@test.si"), zdaj.plusHours(1));
        Narocnina davno = preizkus(igralec("davno@test.si"), zdaj.minusDays(4));

        assertEquals(0, ponudba.obvestiOIzteku(zdaj));

        assertTrue(posta.vsa().isEmpty());
        assertNull(tece.getIztekObvescenOb(), "preizkus, ki tece, pride na vrsto ob izteku");
        assertNull(davno.getPonudbaKoda());
        // isti preizkus dobi e-posto, ko res potece
        tece.setTrenutnoObdobjeDo(zdaj.minusMinutes(1));
        assertEquals(1, ponudba.obvestiOIzteku(zdaj));
        assertTrue(posta.zadnje("tece@test.si").isPresent());
    }

    @Test
    void otrokNeaktivenInRacunBrezIgralcaEposteNeDobijo() {
        Uporabnik otrok = igralec("otrok@test.si");
        otrok.setEmailSkrbnika("stars@test.si");
        Uporabnik neaktiven = igralec("neaktiven@test.si");
        neaktiven.setAktiven(false);
        Uporabnik brez = igralec("brez@test.si");
        brez.setStatus(StatusRacuna.CAKA); // razvezan racun znova caka na administratorja
        brez.setIgralec(null);
        List<Narocnina> vse = List.of(preizkus(otrok, zdaj.minusHours(1)),
                preizkus(neaktiven, zdaj.minusHours(1)), preizkus(brez, zdaj.minusHours(1)));

        assertEquals(0, ponudba.obvestiOIzteku(zdaj));

        assertTrue(posta.vsa().isEmpty());
        for (Narocnina n : vse) {
            assertNull(n.getPonudbaKoda());
            assertNotNull(n.getIztekObvescenOb(), "obdelano, da se ne preverja vsako uro znova");
        }
    }

    @Test
    void placnikEposteNeDobi() {
        Narocnina n = preizkus(igralec("placnik@test.si"), zdaj.minusHours(1));
        n.setStatus(StatusNarocnine.AKTIVNA);
        narocninaRepozitorij.save(n);

        assertEquals(0, ponudba.obvestiOIzteku(zdaj));
        assertTrue(posta.vsa().isEmpty());
    }

    // ---------- nakup ----------

    @Test
    void nakupSKodoDobiKuponInSejoDoRokaPonudbe() {
        Uporabnik u = igralec("kupec@test.si");
        Narocnina n = sPonudbo(u);

        Map<String, Object> seja = seja(u, n.getPonudbaKoda());

        assertEquals(KUPON, kupon(seja));
        long rok = ((Number) seja.get("expires_at")).longValue();
        long konecPonudbe = n.getPonudbaVeljaDo().atZone(ZoneId.systemDefault()).toEpochSecond();
        assertTrue(rok <= konecPonudbe && rok >= konecPonudbe - 60,
                "odprta stran placila ne sme drzati popusta dlje od roka: " + rok + " / " + konecPonudbe);
    }

    /* Oglas Premium kupuje brez kode: ponudba je racuna, zato popust vseeno dobi. */
    @Test
    void nakupBrezKodeDobiIstiPopustDokazaVelja() {
        Uporabnik u = igralec("oglas@test.si");
        sPonudbo(u);

        assertEquals(KUPON, kupon(seja(u, null)));
    }

    @Test
    void poRokuJeKodaZavrnjenaNakupPoRedniCeniPaGre() {
        Uporabnik u = igralec("pozen@test.si");
        Narocnina n = sPonudbo(u);
        n.nastaviPonudbo(n.getPonudbaKoda(), zdaj.minusMinutes(1));

        NeveljavenVnosIzjema napaka = assertThrows(NeveljavenVnosIzjema.class, () -> seja(u, n.getPonudbaKoda()));
        assertEquals(PonudbaPoPreizkusuStoritev.POTEKLA, napaka.getMessage());

        Map<String, Object> redna = seja(u, null);
        assertNull(redna.get("discounts"));
        assertNull(redna.get("expires_at"));
        verify(stripe, never()).ustvariKupon(anyString(), anyInt());
    }

    @Test
    void tujaKodaNeDelujeInDrugRacunPopustaNima() {
        Narocnina prva = sPonudbo(igralec("prva@test.si"));
        Uporabnik druga = igralec("druga@test.si");

        assertThrows(NeveljavenVnosIzjema.class, () -> seja(druga, prva.getPonudbaKoda()));
        assertNull(seja(druga, null).get("discounts"));
    }

    @Test
    void poNakupuPonudbeNiVec() {
        Narocnina n = sPonudbo(igralec("po@test.si"));
        assertTrue(n.imaPonudbo(zdaj));

        n.setStatus(StatusNarocnine.AKTIVNA);
        assertFalse(n.imaPonudbo(zdaj));
        n.setStatus(StatusNarocnine.PREKLICANA);
        assertFalse(n.imaPonudbo(zdaj), "preklic popusta ne vrne");
    }

    @Test
    void konecSejeOstaneVStripovihMejah() {
        assertEquals(zdaj.plusMinutes(31), PonudbaPoPreizkusuStoritev.konecSeje(zdaj.plusMinutes(5), zdaj));
        assertEquals(zdaj.plusHours(5), PonudbaPoPreizkusuStoritev.konecSeje(zdaj.plusHours(5), zdaj));
        assertEquals(zdaj.plusHours(24).minusMinutes(1),
                PonudbaPoPreizkusuStoritev.konecSeje(zdaj.plusHours(24), zdaj));
    }

    // ---------- stran Narocnina ----------

    @Test
    void stranNarocninaPokazePonudboSamoDoRoka() {
        Uporabnik u = igralec("stran@test.si");
        Narocnina n = sPonudbo(u);
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                u.getUporabniskoIme(), null, List.of(new SimpleGrantedAuthority("ROLE_IGRALEC"))));

        NarocninaDto dto = upravljanje.pregled();
        assertFalse(dto.aktivna());
        assertEquals(n.getPonudbaKoda(), dto.ponudba().koda());
        assertEquals(10, dto.ponudba().odstotek());

        n.nastaviPonudbo(n.getPonudbaKoda(), zdaj.minusMinutes(1));
        assertNull(upravljanje.pregled().ponudba());
    }

    // ---------- priprava ----------

    private Map<String, Object> seja(Uporabnik u, String koda) {
        return placila.pripraviNadgradnjo(u, new NadgradnjaVnos(Paket.PREMIUM, CiklusPlacila.LETNO, koda)).toMap();
    }

    @SuppressWarnings("unchecked")
    private static String kupon(Map<String, Object> seja) {
        return (String) ((List<Map<String, Object>>) seja.get("discounts")).get(0).get("coupon");
    }

    private Narocnina sPonudbo(Uporabnik u) {
        Narocnina n = preizkus(u, zdaj.minusMinutes(20));
        ponudba.obvestiOIzteku(zdaj);
        assertNotNull(n.getPonudbaKoda());
        return n;
    }

    private Narocnina preizkus(Uporabnik u, LocalDateTime konec) {
        Narocnina n = new Narocnina(u, Paket.PREMIUM);
        n.setStatus(StatusNarocnine.PREIZKUS);
        n.setTrenutnoObdobjeDo(konec);
        return narocninaRepozitorij.save(n);
    }

    private Uporabnik igralec(String email) {
        Igralec igralec = noviIgralec("Ime", email.replace("@test.si", ""));
        Uporabnik u = new Uporabnik(email, "{bcrypt}x", Vloga.IGRALEC);
        u.setStatus(StatusRacuna.POTRJEN);
        u.setEmailPotrjenOb(zdaj.minusMonths(1));
        u.setPrijavljeniDatumRojstva(LocalDate.of(1990, 5, 20));
        u.setIgralec(igralec);
        return uporabnikRepozitorij.save(u);
    }
}
