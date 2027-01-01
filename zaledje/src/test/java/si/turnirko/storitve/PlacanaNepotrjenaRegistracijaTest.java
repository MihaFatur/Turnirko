/* Placana registracija, pri kateri oseba kode ni vpisala in se z istim naslovom
   registrira znova (najdeno 30. 12. 2026). Nova registracija je prej izbrisala
   nepotrjen racun skupaj z narocnino, Stripe pa je zaracunaval naprej. Zdaj
   placan racun ostane, na naslov pa gre nova koda zanj - po brezplacni poti,
   ob zacetku novega placila in pri dveh hkrati placanih sejah. */
package si.turnirko.storitve;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import jakarta.persistence.EntityManager;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import si.turnirko.dto.PlacanaRegistracijaVnos;
import si.turnirko.dto.PlacilnaSejaDto;
import si.turnirko.dto.PotrditevKodeVnos;
import si.turnirko.dto.PotrditevOdgovorDto;
import si.turnirko.dto.RegistracijaOdgovorDto;
import si.turnirko.dto.RegistracijaVnos;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.modeli.CakajocaRegistracija;
import si.turnirko.modeli.CiklusPlacila;
import si.turnirko.modeli.Paket;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.posta.PomnilniskiPosiljatelj;
import si.turnirko.repozitoriji.CakajocaRegistracijaRepozitorij;
import si.turnirko.repozitoriji.NarocninaRepozitorij;
import si.turnirko.repozitoriji.UporabnikRepozitorij;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class PlacanaNepotrjenaRegistracijaTest {

    private static final String IP = "10.0.0.9";
    private static final String EMAIL = "ana@test.si";
    private static final String ADMIN = "admin@turnirko.test";
    private static final String GESLO_OB_PLACILU = "geslo-ob-placilu";
    private static final String NOVO_GESLO = "cisto-drugo-geslo";
    private static final LocalDate ODRASEL = LocalDate.of(1990, 5, 20);
    private static final Pattern KODA = Pattern.compile("\\b(\\d{6})\\b");

    @Autowired private PlacilaStoritev placila;
    @Autowired private RegistracijaStoritev registracija;
    @Autowired private OmejevalnikPoskusov omejevalnik;
    @Autowired private UporabnikRepozitorij uporabniki;
    @Autowired private NarocninaRepozitorij narocnine;
    @Autowired private CakajocaRegistracijaRepozitorij cakajoce;
    @Autowired private PasswordEncoder kodirnik;
    @Autowired private PomnilniskiPosiljatelj posta;
    @Autowired private EntityManager em;

    @BeforeEach
    void pripravi() {
        posta.pocisti();
        omejevalnik.pocistiVse();
    }

    @Test
    void brezplacnaRegistracijaPlacanegaRacunaNeIzbrise() {
        Long id = placaj("prva", null).getId();
        posta.pocisti();

        RegistracijaOdgovorDto odgovor = registracija.registriraj(vnos("Anja"), IP);

        // odgovor je enak kot za prost naslov: da je racun placan, pove samo posta
        assertEquals(new RegistracijaOdgovorDto(EMAIL, false), odgovor);
        em.flush();
        em.clear();
        Uporabnik u = racun();
        assertEquals(id, u.getId(), "racun je isti");
        assertEquals("Ana", u.getPrijavljenoIme());
        assertTrue(kodirnik.matches(GESLO_OB_PLACILU, u.getGesloHash()),
                "novo geslo ne sme veljati, preden klicatelj dokaze lastnistvo naslova");
        assertEquals("sub_prva", narocnine.findByUporabnikId(id).orElseThrow().getStripeNarocninaId());

        List<PomnilniskiPosiljatelj.Sporocilo> poslano = za(EMAIL);
        assertEquals(1, poslano.size());
        assertTrue(poslano.get(0).besedilo().contains("že plačana"), poslano.get(0).besedilo());
        assertTrue(poslano.get(0).besedilo().contains("geslo, ki je bilo vpisano ob plačilu"));

        PotrditevOdgovorDto potrjen = registracija.potrdiEposto(new PotrditevKodeVnos(EMAIL, koda(EMAIL)));
        assertEquals(Paket.PREMIUM, potrjen.placanPaket(), "vmesnik pokaze dejanski paket");
        assertEquals(CiklusPlacila.MESECNO, potrjen.placanCiklus());
        assertTrue(racun().jeEmailPotrjen());
    }

    /* Drugo placilo za isti naslov bi pomenilo dve narocnini: seje ne zacnemo. */
    @Test
    void novegaPlacilaNeZacneInPosljeKodo() {
        Long id = placaj("prva", null).getId();
        posta.pocisti();
        PlacanaRegistracijaVnos drugo =
                new PlacanaRegistracijaVnos(vnos("Ana"), Paket.PREMIUM, CiklusPlacila.LETNO);

        PlacilnaSejaDto seja = placila.zacniRegistracijskoPlacilo(drugo, IP);

        assertTrue(seja.zePlacana());
        assertNull(seja.url(), "na Stripe ne gre");
        assertEquals(0, cakajoce.count(), "cakajoce registracije ni");
        assertEquals(1, za(EMAIL).size());
        String koda = koda(EMAIL);

        // ponoven klik v isti minuti: oseba gre na vpis kode, ki ji je ze prisla
        assertTrue(placila.zacniRegistracijskoPlacilo(drugo, IP).zePlacana());
        assertEquals(1, za(EMAIL).size(), "nova koda bi prejsnjo razveljavila");
        registracija.potrdiEposto(new PotrditevKodeVnos(EMAIL, koda));
        assertEquals(id, racun().getId());
        assertEquals("sub_prva", narocnine.findByUporabnikId(id).orElseThrow().getStripeNarocninaId());

        // potrjen naslov je zaseden kot vedno
        omejevalnik.pocistiVse();
        assertThrows(NeveljavenVnosIzjema.class, () -> placila.zacniRegistracijskoPlacilo(drugo, IP));
    }

    /* Dve Stripovi strani, odprti hkrati in obe placani: prva narocnina ostane,
       drugo placilo obravnava admin - vedeti mora, katera narocnina ze tece. */
    @Test
    void drugoPlaciloIstegaNaslovaPustiPrvoInObvestiAdmina() {
        Long id = placaj("prva", null).getId();
        posta.pocisti();

        placaj("druga", null);

        em.flush();
        em.clear();
        assertEquals(id, racun().getId());
        assertEquals("sub_prva", narocnine.findByUporabnikId(id).orElseThrow().getStripeNarocninaId());
        assertTrue(narocnine.findByStripeNarocninaId("sub_druga").isEmpty());
        assertEquals("NASLOV_ZASEDEN", cakajoce.findByZeton("zeton-druga").orElseThrow().getRazlogZastoja());
        List<PomnilniskiPosiljatelj.Sporocilo> adminu = za(ADMIN);
        assertEquals(1, adminu.size());
        assertTrue(adminu.get(0).besedilo().contains("sub_prva"), adminu.get(0).besedilo());
        assertTrue(adminu.get(0).besedilo().contains("sub_druga"), adminu.get(0).besedilo());
        assertNotNull(koda(EMAIL), "placnik caka na vpis kode, zato dobi kodo za prvi racun");
    }

    @Test
    void mlajsemuOd15PosljeTudiKodoSkrbnika() {
        placaj("otrok", "stars@test.si");
        posta.pocisti();

        registracija.registriraj(vnos("Ana"), IP);

        PotrditevOdgovorDto potrjen = registracija.potrdiEposto(new PotrditevKodeVnos(EMAIL, koda(EMAIL)));
        assertTrue(potrjen.potrebnaKodaSkrbnika());
        registracija.potrdiSkrbnika(new PotrditevKodeVnos(EMAIL, koda("stars@test.si")));
        assertFalse(racun().cakaSkrbnika());
    }

    /* Brez placila se ne spremeni nic: ostanek nova registracija zamenja in placilo se sme zaceti. */
    @Test
    void neplacanOstanekSeVednoZamenja() {
        registracija.registriraj(vnos("Ana"), IP);
        Long stari = racun().getId();
        assertFalse(registracija.posljiKodoZePlacani(EMAIL, IP));
        assertFalse(registracija.posljiKodoZePlacani("nihce@test.si", IP));

        omejevalnik.pocistiVse();
        registracija.registriraj(vnos("Anja"), IP);

        assertFalse(uporabniki.existsById(stari));
        PotrditevOdgovorDto potrjen = registracija.potrdiEposto(new PotrditevKodeVnos(EMAIL, koda(EMAIL)));
        assertNull(potrjen.placanPaket());
    }

    // ---------- Pomozno ----------

    private static RegistracijaVnos vnos(String ime) {
        return new RegistracijaVnos(ime, "Novak", null, EMAIL, NOVO_GESLO, false, ODRASEL, null);
    }

    /* Placilo skozi webhook, kot ga poslje Stripe (sub_<oznaka>). */
    private Uporabnik placaj(String oznaka, String emailSkrbnika) {
        cakajoce.save(new CakajocaRegistracija("zeton-" + oznaka, "Ana", "Novak", null, EMAIL,
                kodirnik.encode(GESLO_OB_PLACILU), false,
                emailSkrbnika == null ? ODRASEL : LocalDate.now().minusYears(12), emailSkrbnika,
                LocalDateTime.now()));
        String telo = TestniStripeDogodek.zakljucenaSeja(oznaka,
                TestniStripeDogodek.registracija("zeton-" + oznaka, "PREMIUM"));
        placila.obdelajDogodek(telo, TestniStripeDogodek.podpisi(telo));
        return racun();
    }

    private Uporabnik racun() {
        return uporabniki.findByUporabniskoImeIgnoreCase(EMAIL).orElseThrow();
    }

    private List<PomnilniskiPosiljatelj.Sporocilo> za(String prejemnik) {
        return posta.vsa().stream().filter(s -> s.prejemnik().equals(prejemnik)).toList();
    }

    private String koda(String prejemnik) {
        List<PomnilniskiPosiljatelj.Sporocilo> poslano = za(prejemnik);
        Matcher m = KODA.matcher(poslano.get(poslano.size() - 1).besedilo());
        assertTrue(m.find(), "sporocilo nosi kodo");
        return m.group(1);
    }
}
