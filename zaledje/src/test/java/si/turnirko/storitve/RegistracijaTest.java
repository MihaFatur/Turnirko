/* Registracija s potrditvijo e-poste, kode, skrbnik, pozabljeno geslo,
   samodejna povezava z igralcem in nocno ciscenje.

   Koda se prebere iz sporocila v pomnilniskem posiljatelju (profil test):
   v bazi je le zgostitev, kar je hkrati preverba, da nikoli ne pride v
   cistopisu nikamor drugam kot v posto. */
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

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import si.turnirko.dto.IgralecJavniDto;
import si.turnirko.dto.IgralecVnos;
import si.turnirko.dto.NovoGesloVnos;
import si.turnirko.dto.PonovnoPosiljanjeVnos;
import si.turnirko.dto.PotrditevKodeVnos;
import si.turnirko.dto.PotrditevOdgovorDto;
import si.turnirko.dto.PotrditevRacunaVnos;
import si.turnirko.dto.PredogledZapisaDto;
import si.turnirko.dto.PredogledZapisaVnos;
import si.turnirko.dto.PrejsnjaRegistracija;
import si.turnirko.dto.RegistracijaVnos;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.izjeme.PrevecZahtevIzjema;
import si.turnirko.modeli.CiklusPlacila;
import si.turnirko.modeli.NamenKode;
import si.turnirko.modeli.Narocnina;
import si.turnirko.modeli.Paket;
import si.turnirko.modeli.PotrditvenaKoda;
import si.turnirko.modeli.Spol;
import si.turnirko.modeli.StatusNarocnine;
import si.turnirko.modeli.StatusRacuna;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.VirPovezave;
import si.turnirko.posta.PomnilniskiPosiljatelj;
import si.turnirko.posta.PostaStoritev;
import si.turnirko.repozitoriji.NarocninaRepozitorij;
import si.turnirko.repozitoriji.PotrditvenaKodaRepozitorij;
import si.turnirko.repozitoriji.UporabnikRepozitorij;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class RegistracijaTest {

    private static final String IP = "10.0.0.1";
    private static final LocalDate ODRASEL = LocalDate.of(1990, 5, 20);
    private static final String GESLO = "geslo1234";
    private static final Pattern KODA = Pattern.compile("\\b(\\d{6})\\b");

    @Autowired RegistracijaStoritev registracija;
    @Autowired RacuniStoritev racuni;
    @Autowired IgralciStoritev igralci;
    @Autowired CiscenjeRacunovStoritev ciscenje;
    @Autowired DostopDoProfila dostopDoProfila;
    @Autowired UporabnikRepozitorij uporabnikRepozitorij;
    @Autowired NarocninaRepozitorij narocninaRepozitorij;
    @Autowired PotrditvenaKodaRepozitorij kodaRepozitorij;
    @Autowired PomnilniskiPosiljatelj posta;
    @Autowired OmejevalnikPoskusov omejevalnik;
    @Autowired PasswordEncoder kodirnik;
    @Autowired jakarta.persistence.EntityManager em;
    @Value("${turnirko.posta.admin}") String naslovAdmina;

    @BeforeEach
    void pripravi() {
        omejevalnik.pocistiVse();
        posta.pocisti();
    }

    // ---------- Potrditev naslova ----------

    @Test
    void registracijaPosljeKodoInPotrditevOznaciNaslov() {
        long cakajocihPrej = racuni.steviloCakajocih();
        registracija.registriraj(igralec("Ana", "Novak", "ana@test.si"), IP);

        Uporabnik u = racun("ana@test.si");
        assertEquals(StatusRacuna.CAKA, u.getStatus());
        assertFalse(u.jeEmailPotrjen());
        assertEquals(cakajocihPrej, racuni.steviloCakajocih(),
                "nepotrjena registracija admina ne zaposluje");

        String koda = koda("ana@test.si");
        assertFalse(kodaRepozitorij.findByRacunIdAndNamen(u.getId(), NamenKode.EPOSTA).get(0)
                .getKodaHash().contains(koda), "v bazi je le zgostitev kode");

        PotrditevOdgovorDto odgovor = registracija.potrdiEposto(new PotrditevKodeVnos("ana@test.si", koda));
        assertFalse(odgovor.povezan(), "brez igralca v sifrantu ni samodejne povezave");
        assertTrue(racun("ana@test.si").jeEmailPotrjen());
        assertEquals(cakajocihPrej + 1, racuni.steviloCakajocih());
    }

    /* Casi kode in racuna morajo prezivi zapis v bazo Z URO. Gonilnik
       sqlite-jdbc bi LocalDateTime zapisal kot "2026-09-17" in koda bi potekla
       ob polnoci pred nastankom. @Transactional test tega sam ne vidi (entiteta
       pride iz predpomnilnika seje), zato izrecni flush() + clear(). Napaka je
       bila najdena sele ob preverbi v brskalniku. */
    @Test
    void kodaInCasiRacunaPrezivijoZapisVBazo() {
        registracija.registriraj(igralec("Ana", "Novak", "ana@test.si"), IP);
        String koda = koda("ana@test.si");
        em.flush();
        em.clear();

        PotrditvenaKoda zapis = kodaRepozitorij
                .findByRacunIdAndNamen(racun("ana@test.si").getId(), NamenKode.EPOSTA).get(0);
        assertTrue(zapis.getPoteceOb().isAfter(LocalDateTime.now().plusMinutes(9)),
                "potek kode mora imeti uro: " + zapis.getPoteceOb());
        em.clear();

        registracija.potrdiEposto(new PotrditevKodeVnos("ana@test.si", koda));
        em.flush();
        em.clear();

        Uporabnik u = racun("ana@test.si");
        assertTrue(u.getEmailPotrjenOb().isAfter(LocalDateTime.now().minusMinutes(1)),
                "cas potrditve mora imeti uro: " + u.getEmailPotrjenOb());
        assertTrue(u.getUstvarjenOb().isAfter(LocalDateTime.now().minusMinutes(1)),
                "cas nastanka mora imeti uro: " + u.getUstvarjenOb());
    }

    /* Ciscenje steje ure, ne dni - brez ure v bazi bi registracija izpred
       ene ure padla v ciscenje ze po 24 urah oz. sele po 72. */
    @Test
    void ciscenjeStejeUreSkoziBazo() {
        registracija.registriraj(igralec("Ana", "Novak", "ana@test.si"), IP);
        em.flush();
        em.clear();

        ciscenje.pocisti(LocalDateTime.now().plusHours(47));
        em.flush();
        em.clear();
        assertTrue(uporabnikRepozitorij.findByUporabniskoIme("ana@test.si").isPresent(),
                "po 47 urah registracija se ostane");

        ciscenje.pocisti(LocalDateTime.now().plusHours(49));
        em.flush();
        em.clear();
        assertTrue(uporabnikRepozitorij.findByUporabniskoIme("ana@test.si").isEmpty(),
                "po 49 urah je registracija izbrisana");
    }

    @Test
    void kodaSePorabiInPresledkiNeMotijo() {
        registracija.registriraj(igralec("Ana", "Novak", "ana@test.si"), IP);
        String koda = koda("ana@test.si");
        String sPresledki = koda.substring(0, 3) + " " + koda.substring(3);

        registracija.potrdiEposto(new PotrditevKodeVnos("Ana@Test.si", sPresledki));

        // ista koda drugic ne velja vec
        assertThrows(NeveljavenVnosIzjema.class,
                () -> registracija.potrdiEposto(new PotrditevKodeVnos("ana@test.si", koda)));
    }

    @Test
    void petNapacnihVnosovUbijeKodo() {
        registracija.registriraj(igralec("Ana", "Novak", "ana@test.si"), IP);
        String prava = koda("ana@test.si");
        String napacna = prava.equals("000000") ? "000001" : "000000";

        for (int i = 0; i < KodeStoritev.NAJVEC_POSKUSOV; i++) {
            assertThrows(NeveljavenVnosIzjema.class,
                    () -> registracija.potrdiEposto(new PotrditevKodeVnos("ana@test.si", napacna)));
        }
        assertThrows(NeveljavenVnosIzjema.class,
                () -> registracija.potrdiEposto(new PotrditevKodeVnos("ana@test.si", prava)),
                "po zadnjem dovoljenem poskusu tudi prava koda ne velja vec");
        assertFalse(racun("ana@test.si").jeEmailPotrjen());
    }

    @Test
    void poteklaKodaNeVelja() {
        registracija.registriraj(igralec("Ana", "Novak", "ana@test.si"), IP);
        String koda = koda("ana@test.si");
        PotrditvenaKoda zapis = kodaRepozitorij
                .findByRacunIdAndNamen(racun("ana@test.si").getId(), NamenKode.EPOSTA).get(0);
        zapis.setPoteceOb(LocalDateTime.now().minusMinutes(1));
        kodaRepozitorij.save(zapis);

        assertThrows(NeveljavenVnosIzjema.class,
                () -> registracija.potrdiEposto(new PotrditevKodeVnos("ana@test.si", koda)));
    }

    @Test
    void ponovnoPosiljanjeDaNovoKodoInStaroRazveljavi() {
        registracija.registriraj(igralec("Ana", "Novak", "ana@test.si"), IP);
        String prva = koda("ana@test.si");
        omejevalnik.pocistiVse();

        registracija.ponovnoPoslji(new PonovnoPosiljanjeVnos("ana@test.si", NamenKode.EPOSTA), IP);
        String druga = koda("ana@test.si");

        assertEquals(1, kodaRepozitorij.findByRacunIdAndNamen(racun("ana@test.si").getId(),
                NamenKode.EPOSTA).size(), "ziva je najvec ena koda");
        if (!prva.equals(druga)) {
            assertThrows(NeveljavenVnosIzjema.class,
                    () -> registracija.potrdiEposto(new PotrditevKodeVnos("ana@test.si", prva)));
        }
        registracija.potrdiEposto(new PotrditevKodeVnos("ana@test.si", druga));
        assertTrue(racun("ana@test.si").jeEmailPotrjen());
    }

    // ---------- Zatipkana domena ----------

    /* Dec 2026: ista oseba je naredila racuna z gmail.co in gmail.con, kode ni
       dobila na nobenega in oba sta se izbrisala. */
    @Test
    void zatipkanaDomenaNeUstvariRacuna() {
        for (String email : List.of("ana@gmail.con", "ana@gmail.co")) {
            NeveljavenVnosIzjema napaka = assertThrows(NeveljavenVnosIzjema.class,
                    () -> registracija.registriraj(igralec("Ana", "Novak", email), IP));
            assertTrue(napaka.getMessage().contains("»gmail.com«"), napaka.getMessage());
            assertTrue(uporabnikRepozitorij.findByUporabniskoImeIgnoreCase(email).isEmpty());
        }
        // zavrnitev ne porabi omejitve posiljanja: popravljen naslov gre takoj skozi
        registracija.registriraj(igralec("Ana", "Novak", "ana@gmail.com"), IP);
        assertNotNull(koda("ana@gmail.com"));
    }

    @Test
    void zatipkanaDomenaSkrbnikaNeUstvariRacuna() {
        NeveljavenVnosIzjema napaka = assertThrows(NeveljavenVnosIzjema.class,
                () -> registracija.registriraj(new RegistracijaVnos("Tim", "Mali", null, "tim@test.si",
                        "geslo1234", false, LocalDate.now().minusYears(10), "stars@gmial.com"), IP));
        assertTrue(napaka.getMessage().contains("skrbnika"), napaka.getMessage());
        assertTrue(uporabnikRepozitorij.findByUporabniskoImeIgnoreCase("tim@test.si").isEmpty());
    }

    /* Po placilu je prepozno: placan racun mora nastati, tudi ce bi seznam
       zatipkanih domen med placilom postal strozji. */
    @Test
    void poPlaciluDomenaRacunaNeUstavi() {
        assertTrue(registracija.registrirajPoPlacilu(igralec("Ana", "Novak", "ana@gmail.con"), "zgostitev")
                .isPresent());
    }

    // ---------- Popravek naslova na koraku s kodo ----------

    @Test
    void popravekNaslovaZamenjaPrejsnjoRegistracijo() {
        registracija.registriraj(igralec("Ana", "Novak", "aan@test.si"), IP);
        String staraKoda = koda("aan@test.si");

        registracija.registriraj(popravek("ana@test.si", " Aan@Test.si ", GESLO), IP);
        em.flush();
        em.clear();

        assertTrue(uporabnikRepozitorij.findByUporabniskoIme("aan@test.si").isEmpty(),
                "racun z napacnim naslovom ne caka na nocno ciscenje");
        assertThrows(NeveljavenVnosIzjema.class,
                () -> registracija.potrdiEposto(new PotrditevKodeVnos("aan@test.si", staraKoda)));
        registracija.potrdiEposto(new PotrditevKodeVnos("ana@test.si", koda("ana@test.si")));
        assertTrue(racun("ana@test.si").jeEmailPotrjen());
    }

    /* Naslov tuje registracije lahko navede kdorkoli, zato brez njenega gesla ne izgine;
       nova registracija kljub temu nastane, odgovor pa neuspeha ne pove. */
    @Test
    void popravekBrezPravegaGeslaPrejsnjeNeIzbrise() {
        registracija.registriraj(igralec("Ana", "Novak", "ana@test.si"), IP);

        registracija.registriraj(popravek("bor@test.si", "ana@test.si", "drugo-geslo"), IP);
        registracija.registriraj(popravek("cene@test.si", "ana@test.si", null), IP);

        registracija.potrdiEposto(new PotrditevKodeVnos("ana@test.si", koda("ana@test.si")));
        assertTrue(racun("ana@test.si").jeEmailPotrjen());
        assertNotNull(racun("bor@test.si"));
        assertNotNull(racun("cene@test.si"));
    }

    @Test
    void popravekPotrjenegaZavrnjenegaInPlacanegaRacunaNeIzbrise() {
        registracija.registriraj(igralec("Ana", "Novak", "potrjena@test.si"), IP);
        registracija.potrdiEposto(new PotrditevKodeVnos("potrjena@test.si", koda("potrjena@test.si")));
        registracija.registriraj(igralec("Bor", "Novak", "zavrnjen@test.si"), IP);
        racun("zavrnjen@test.si").setStatus(StatusRacuna.ZAVRNJEN);
        registracija.registriraj(igralec("Cene", "Novak", "placan@test.si"), IP);
        Narocnina placana = new Narocnina(racun("placan@test.si"), Paket.PREMIUM);
        placana.setStatus(StatusNarocnine.AKTIVNA);
        narocninaRepozitorij.save(placana);
        em.flush();

        for (String prejsnji : List.of("potrjena@test.si", "zavrnjen@test.si", "placan@test.si")) {
            registracija.registriraj(popravek("nov-" + prejsnji, prejsnji, GESLO), IP);
            assertTrue(uporabnikRepozitorij.findByUporabniskoIme(prejsnji).isPresent(), prejsnji);
        }
    }

    /* Zamenjava preveri geslo, zato ne sme biti obvoz okoli omejitve prijav. */
    @Test
    void zamenjaveSoOmejenePoIp() {
        registracija.registriraj(igralec("Ana", "Novak", "aan@test.si"), IP);
        for (int i = 0; i < RegistracijaStoritev.NA_IP_NA_URO_ZAMENJAVA; i++) {
            omejevalnik.zabelezi("zamenjava-ip:" + IP);
        }

        registracija.registriraj(popravek("ana@test.si", "aan@test.si", GESLO), IP);

        assertTrue(uporabnikRepozitorij.findByUporabniskoIme("aan@test.si").isPresent());
        assertNotNull(racun("ana@test.si"), "popravljena registracija nastane tudi cez mejo");
    }

    private static RegistracijaVnos popravek(String email, String prejsnjiEmail, String prejsnjeGeslo) {
        return new RegistracijaVnos("Ana", "Novak", null, email, GESLO, null, ODRASEL, null, null, null, null,
                new PrejsnjaRegistracija(prejsnjiEmail, prejsnjeGeslo));
    }

    // ---------- Naslov, ki ze obstaja ----------

    @Test
    void nepotrjenNaslovNovaRegistracijaZamenja() {
        registracija.registriraj(igralec("Ana", "Novak", "ana@test.si"), IP);
        omejevalnik.pocistiVse();
        registracija.registriraj(igralec("Anja", "Novak", "ana@test.si"), IP);

        List<Uporabnik> vsi = uporabnikRepozitorij.findAll().stream()
                .filter(u -> u.getUporabniskoIme().equals("ana@test.si")).toList();
        assertEquals(1, vsi.size());
        assertEquals("Anja", vsi.get(0).getPrijavljenoIme());
    }

    @Test
    void potrjenNaslovOstaneZasedenBrezRazkritja() {
        registracija.registriraj(igralec("Ana", "Novak", "ana@test.si"), IP);
        registracija.potrdiEposto(new PotrditevKodeVnos("ana@test.si", koda("ana@test.si")));
        omejevalnik.pocistiVse();

        var odgovor = registracija.registriraj(igralec("Nekdo", "Drug", "ana@test.si"), IP);

        assertEquals("ana@test.si", odgovor.email());
        Uporabnik u = racun("ana@test.si");
        assertEquals("Ana", u.getPrijavljenoIme(), "obstojeci racun ostane nedotaknjen");
        assertTrue(posta.zadnje("ana@test.si").orElseThrow().zadeva().contains("že obstaja"),
                "lastnik dobi obvestilo, klicatelj pa enak odgovor kot sicer");
    }

    @Test
    void zavrnjenRacunNaslovZasedeTudiBrezPotrditve() {
        registracija.registriraj(igralec("Ana", "Novak", "ana@test.si"), IP);
        Long id = racun("ana@test.si").getId();
        racuni.zavrni(id);
        omejevalnik.pocistiVse();

        registracija.registriraj(igralec("Ana", "Novak", "ana@test.si"), IP);

        assertEquals(id, racun("ana@test.si").getId(), "zavrnjenega racuna registracija ne zamenja");
        assertEquals(StatusRacuna.ZAVRNJEN, racun("ana@test.si").getStatus());

        // ciscenje ga ne odnese (naslov ostane zaseden, dokler ga admin ne izbrise)
        ciscenje.pocisti(LocalDateTime.now().plusDays(3));
        assertTrue(uporabnikRepozitorij.findByUporabniskoIme("ana@test.si").isPresent());
    }

    @Test
    void omejitevPosiljanjaKodNaIstiNaslov() {
        registracija.registriraj(igralec("Ana", "Novak", "ana@test.si"), IP);
        assertThrows(PrevecZahtevIzjema.class,
                () -> registracija.ponovnoPoslji(new PonovnoPosiljanjeVnos("ana@test.si", NamenKode.EPOSTA), IP));
        assertThrows(PrevecZahtevIzjema.class,
                () -> registracija.registriraj(igralec("Ana", "Novak", "ana@test.si"), IP));
    }

    // ---------- Predogled zapisa (pred registracijo) ----------

    @Test
    void predogledZapisaVrneZadetekBrezRacuna() {
        IgralecJavniDto igralec = igralecVSifrantu("Žiga", "Šuštar", ODRASEL);

        PredogledZapisaDto odgovor = registracija.predogledZapisa(
                new PredogledZapisaVnos("ZIGA", "Sustar", ODRASEL), IP);

        assertTrue(odgovor.najden());
        assertEquals(igralec.id(), odgovor.idIgralec());
        assertEquals("Žiga", odgovor.ime());
        assertEquals("Šuštar", odgovor.priimek());
    }

    @Test
    void predogledZapisaBrezZadetkaAliDrugDatum() {
        assertFalse(registracija.predogledZapisa(
                new PredogledZapisaVnos("Ne", "Obstaja", ODRASEL), IP).najden());

        igralecVSifrantu("Ana", "Kovač", ODRASEL);
        assertFalse(registracija.predogledZapisa(
                new PredogledZapisaVnos("Ana", "Kovač", ODRASEL.plusDays(1)), IP).najden(),
                "drug datum rojstva ni isti clovek");

        igralecVSifrantu("Ana", "Kovač", ODRASEL); // soimenjakinja z istim datumom
        assertFalse(registracija.predogledZapisa(
                new PredogledZapisaVnos("Ana", "Kovač", ODRASEL), IP).najden(),
                "dva zadetka - odloci admin, predogled ne izbira");
    }

    @Test
    void predogledZapisaIgralcaZRacunomNeVrneZadetka() {
        IgralecJavniDto igralec = igralecVSifrantu("Ana", "Kovač", ODRASEL);
        registracija.registriraj(igralec("Ana", "Kovač", "ana@test.si"), IP);
        racuni.potrdi(racun("ana@test.si").getId(), new PotrditevRacunaVnos(igralec.id()));

        assertFalse(registracija.predogledZapisa(
                new PredogledZapisaVnos("Ana", "Kovač", ODRASEL), IP).najden(),
                "igralec ze ima racun - poveze ga lahko samo admin");
    }

    @Test
    void omejitevPredogledaPoIp() {
        for (int i = 0; i < RegistracijaStoritev.NA_IP_NA_URO_PREDOGLED; i++) {
            registracija.predogledZapisa(new PredogledZapisaVnos("Ana", "Kovač", ODRASEL), IP);
        }
        assertThrows(PrevecZahtevIzjema.class, () -> registracija.predogledZapisa(
                new PredogledZapisaVnos("Ana", "Kovač", ODRASEL), IP));
    }

    // ---------- Samodejna povezava ----------

    @Test
    void enZadetekPoImenuPriimkuInDatumuPovezeSamodejno() {
        IgralecJavniDto igralec = igralecVSifrantu("Žiga", "Šuštar", ODRASEL);
        // vpis brez sumnikov in z velikimi crkami se mora ujeti
        registracija.registriraj(igralec("ZIGA", "Sustar", "ziga@test.si"), IP);

        PotrditevOdgovorDto odgovor = registracija.potrdiEposto(
                new PotrditevKodeVnos("ziga@test.si", koda("ziga@test.si")));

        assertTrue(odgovor.povezan());
        Uporabnik u = racun("ziga@test.si");
        assertEquals(StatusRacuna.POTRJEN, u.getStatus());
        assertEquals(igralec.id(), u.getIgralec().getId());
        assertEquals(VirPovezave.SAMODEJNO, u.getVirPovezave());
        assertNotNull(u.getPovezanOb());
        // povezava zacne preizkus Premium, s katerim sme videti svoj zasebni profil
        assertEquals(StatusNarocnine.PREIZKUS,
                narocninaRepozitorij.findByUporabnikId(u.getId()).orElseThrow().getStatus());
        dostopDoProfila.preveriLastnistvo(igralec.id(), "ziga@test.si");
    }

    /* Ugiban datum (V64) je lahko 1. 1. letnika, ki ga kdo pozna ali ugane, zato
       ni dokaz za prevzem profila: tak zapis poveze samo admin. */
    @Test
    void ugibanDatumRojstvaNePovezeSamodejnoInNiVPredogledu() {
        igralci.ustvari(new IgralecVnos("Žiga", "Ugibač", Spol.MOSKI, ODRASEL,
                null, null, null, null, "SLO", null, null, null, null, true));

        assertFalse(registracija.predogledZapisa(
                new PredogledZapisaVnos("Žiga", "Ugibač", ODRASEL), IP).najden(),
                "zapis z ugibanim datumom se v predogledu ne ponudi");

        registracija.registriraj(igralec("Žiga", "Ugibač", "ugiban@test.si"), IP);
        PotrditevOdgovorDto odgovor = registracija.potrdiEposto(
                new PotrditevKodeVnos("ugiban@test.si", koda("ugiban@test.si")));

        assertFalse(odgovor.povezan(), "ugiban datum ne povezuje racuna z zapisom");
        assertTrue(racun("ugiban@test.si").jeZacasnoPovezan(), "do odlocitve deluje kot povezan");
        assertEquals(StatusRacuna.CAKA, racun("ugiban@test.si").getStatus(), "racun caka na admina");
    }

    @Test
    void drugDatumRojstvaAliDvaZadetkaNePovezeta() {
        igralecVSifrantu("Ana", "Kovač", ODRASEL);
        registracija.registriraj(new RegistracijaVnos("Ana", "Kovač", null, "ana@test.si",
                "geslo1234", false, ODRASEL.plusDays(1), null), IP);
        registracija.potrdiEposto(new PotrditevKodeVnos("ana@test.si", koda("ana@test.si")));
        assertNull(racun("ana@test.si").getIgralec(), "drug datum rojstva ni isti clovek");

        igralecVSifrantu("Ana", "Kovač", ODRASEL); // soimenjakinja z istim datumom
        registracija.registriraj(igralec("Ana", "Kovač", "ana2@test.si"), IP);
        registracija.potrdiEposto(new PotrditevKodeVnos("ana2@test.si", koda("ana2@test.si")));
        assertNull(racun("ana2@test.si").getIgralec(), "dva zadetka - odloci admin");
        assertEquals(StatusRacuna.CAKA, racun("ana2@test.si").getStatus());
    }

    @Test
    void igralecZRacunomSeNePovezeSeEnkrat() {
        IgralecJavniDto igralec = igralecVSifrantu("Ana", "Kovač", ODRASEL);
        registracija.registriraj(igralec("Ana", "Kovač", "prva@test.si"), IP);
        racuni.potrdi(racun("prva@test.si").getId(), new PotrditevRacunaVnos(igralec.id()));
        assertEquals(VirPovezave.ADMIN, racun("prva@test.si").getVirPovezave());

        registracija.registriraj(igralec("Ana", "Kovač", "druga@test.si"), IP);
        registracija.potrdiEposto(new PotrditevKodeVnos("druga@test.si", koda("druga@test.si")));

        assertNull(racun("druga@test.si").getIgralec());
    }

    @Test
    void razvezavaVrneRacunVCakanjeInDovoliNovoPovezavo() {
        IgralecJavniDto igralec = igralecVSifrantu("Ana", "Kovač", ODRASEL);
        registracija.registriraj(igralec("Ana", "Kovač", "ana@test.si"), IP);
        registracija.potrdiEposto(new PotrditevKodeVnos("ana@test.si", koda("ana@test.si")));
        Long id = racun("ana@test.si").getId();
        assertNotNull(racun("ana@test.si").getIgralec());

        racuni.razvezi(id);

        Uporabnik u = racun("ana@test.si");
        assertNull(u.getIgralec());
        assertEquals(StatusRacuna.CAKA, u.getStatus());
        assertNull(u.getVirPovezave());

        racuni.potrdi(id, new PotrditevRacunaVnos(igralec.id()));
        assertEquals(igralec.id(), racun("ana@test.si").getIgralec().getId());
    }

    // ---------- Skrbnik (mlajsi od 15 let) ----------

    @Test
    void mlajsiOd15PotrebujeSkrbnikaInNjegovoKodo() {
        // ne "danes pred 12 leti": 1. januarja bi to pomenilo samo letnik, ki se ne poveze sam
        LocalDate otrok = LocalDate.of(LocalDate.now().getYear() - 12, 6, 15);
        assertThrows(NeveljavenVnosIzjema.class, () -> registracija.registriraj(
                new RegistracijaVnos("Tim", "Mali", null, "tim@test.si", "geslo1234", false, otrok, null), IP));
        assertThrows(NeveljavenVnosIzjema.class, () -> registracija.registriraj(
                new RegistracijaVnos("Tim", "Mali", null, "tim@test.si", "geslo1234", false, otrok,
                        "tim@test.si"), IP), "skrbnik mora imeti drug naslov");

        IgralecJavniDto igralec = igralecVSifrantu("Tim", "Mali", otrok);
        var odgovorReg = registracija.registriraj(new RegistracijaVnos("Tim", "Mali", null, "tim@test.si",
                "geslo1234", false, otrok, "Stars@test.si"), IP);
        assertTrue(odgovorReg.potrebnaKodaSkrbnika());
        assertEquals("stars@test.si", racun("tim@test.si").getEmailSkrbnika());

        String kodaOtroka = koda("tim@test.si");
        String kodaSkrbnika = koda("stars@test.si");
        assertTrue(posta.zadnje("stars@test.si").orElseThrow().besedilo().contains("Tim Mali"));

        // skrbnikova koda ne velja kot otrokova in obratno
        assertThrows(NeveljavenVnosIzjema.class,
                () -> registracija.potrdiEposto(new PotrditevKodeVnos("tim@test.si", kodaSkrbnika)));

        PotrditevOdgovorDto poOtroku = registracija.potrdiEposto(new PotrditevKodeVnos("tim@test.si", kodaOtroka));
        assertFalse(poOtroku.povezan(), "brez soglasja skrbnika ni povezave");
        assertTrue(poOtroku.potrebnaKodaSkrbnika());

        PotrditevOdgovorDto poSkrbniku = registracija.potrdiSkrbnika(
                new PotrditevKodeVnos("tim@test.si", kodaSkrbnika));
        assertTrue(poSkrbniku.povezan());
        assertFalse(poSkrbniku.potrebnaKodaSkrbnika());
        assertEquals(igralec.id(), racun("tim@test.si").getIgralec().getId());
    }

    @Test
    void odraslemuSkrbnikNiPotreben() {
        var odgovor = registracija.registriraj(igralec("Ana", "Novak", "ana@test.si"), IP);
        assertFalse(odgovor.potrebnaKodaSkrbnika());
        assertNull(racun("ana@test.si").getEmailSkrbnika());
        assertTrue(posta.vsa().stream().allMatch(s -> s.prejemnik().equals("ana@test.si")));
    }

    // ---------- Pozabljeno geslo ----------

    @Test
    void pozabljenoGesloNastaviNovoSKodo() {
        registracija.registriraj(igralec("Ana", "Novak", "ana@test.si"), IP);
        registracija.potrdiEposto(new PotrditevKodeVnos("ana@test.si", koda("ana@test.si")));
        omejevalnik.pocistiVse();

        registracija.pozabljenoGeslo("ana@test.si", IP);
        String koda = koda("ana@test.si");
        assertTrue(posta.zadnje("ana@test.si").orElseThrow().zadeva().contains("geslo"));

        assertThrows(NeveljavenVnosIzjema.class, () -> registracija.novoGeslo(
                new NovoGesloVnos("ana@test.si", "999999".equals(koda) ? "999998" : "999999", "novoGeslo1")));
        registracija.novoGeslo(new NovoGesloVnos("ana@test.si", koda, "novoGeslo1"));

        assertTrue(kodirnik.matches("novoGeslo1", racun("ana@test.si").getGesloHash()));
        assertFalse(kodirnik.matches("geslo1234", racun("ana@test.si").getGesloHash()));
    }

    @Test
    void pozabljenoGesloBrezPotrjenegaNaslovaAliRacunaNePosljeNicesar() {
        registracija.registriraj(igralec("Ana", "Novak", "ana@test.si"), IP);
        int poslanih = posta.vsa().size();
        omejevalnik.pocistiVse();

        registracija.pozabljenoGeslo("ana@test.si", IP);   // naslov se ni potrjen
        registracija.pozabljenoGeslo("nihce@test.si", IP); // racuna ni

        assertEquals(poslanih, posta.vsa().size());
        assertThrows(NeveljavenVnosIzjema.class, () -> registracija.novoGeslo(
                new NovoGesloVnos("nihce@test.si", "123456", "novoGeslo1")));
    }

    // ---------- Ciscenje ----------

    @Test
    void ciscenjeOdneseNepotrjeneRacuneInPustiPotrjene() {
        registracija.registriraj(igralec("Ana", "Novak", "nepotrjena@test.si"), IP);
        registracija.registriraj(igralec("Bor", "Novak", "potrjen@test.si"), IP);
        registracija.potrdiEposto(new PotrditevKodeVnos("potrjen@test.si", koda("potrjen@test.si")));
        LocalDate otrok = LocalDate.now().minusYears(10);
        registracija.registriraj(new RegistracijaVnos("Tim", "Mali", null, "otrok@test.si",
                "geslo1234", false, otrok, "stars@test.si"), IP);
        registracija.potrdiEposto(new PotrditevKodeVnos("otrok@test.si", koda("otrok@test.si")));

        // cez en dan se nic ne zgodi
        ciscenje.pocisti(LocalDateTime.now().plusDays(1));
        assertTrue(uporabnikRepozitorij.findByUporabniskoIme("nepotrjena@test.si").isPresent());

        // cez tri dni odpade nepotrjeni, potrjeni in otrok brez soglasja ostaneta
        ciscenje.pocisti(LocalDateTime.now().plusDays(3));
        assertTrue(uporabnikRepozitorij.findByUporabniskoIme("nepotrjena@test.si").isEmpty());
        assertTrue(uporabnikRepozitorij.findByUporabniskoIme("potrjen@test.si").isPresent());
        assertTrue(uporabnikRepozitorij.findByUporabniskoIme("otrok@test.si").isPresent());

        // cez mesec dni odpade tudi otrok brez soglasja skrbnika
        ciscenje.pocisti(LocalDateTime.now().plusDays(31));
        assertTrue(uporabnikRepozitorij.findByUporabniskoIme("otrok@test.si").isEmpty());
        assertTrue(uporabnikRepozitorij.findByUporabniskoIme("potrjen@test.si").isPresent());
    }

    // ---------- Placilni tok (PlacilaStoritev klice registrirajPoPlacilu) ----------

    /* Geslo je ze zgosceno PRED klicem (izracunano ob zacetku Stripe placila) -
       registrirajPoPlacilu ga ne sme znova zgostiti, drugace se uporabnik ne
       bi mogel prijaviti s svojim geslom. */
    @Test
    void registracijaPoPlaciluUporabiZeZgoscenoGeslo() {
        String zeZgosceno = kodirnik.encode("mojeGeslo123");
        var racun = registracija.registrirajPoPlacilu(igralec("Ana", "Novak", "placano@test.si"),
                zeZgosceno);

        assertTrue(racun.isPresent());
        assertEquals(zeZgosceno, racun.get().getGesloHash());
        assertEquals(StatusRacuna.CAKA, racun.get().getStatus());
        // koda za potrditev e-poste je bila poslana enako kot pri brezplacni poti
        assertNotNull(koda("placano@test.si"));
    }

    /* Naslov, ki med Stripe placilom postane potrjen racun nekoga drugega,
       se ne sme prepisati - placilo ostane brez novega racuna (rocna obravnava). */
    @Test
    void registracijaPoPlaciluNaPotrjenNaslovNeUstvariRacuna() {
        registracija.registriraj(igralec("Ana", "Novak", "zaseden@test.si"), IP);
        registracija.potrdiEposto(new PotrditevKodeVnos("zaseden@test.si", koda("zaseden@test.si")));
        assertEquals(StatusRacuna.CAKA, racun("zaseden@test.si").getStatus());

        var rezultat = registracija.registrirajPoPlacilu(
                igralec("Ana", "Novak", "zaseden@test.si"), kodirnik.encode("drugoGeslo"));

        assertTrue(rezultat.isEmpty());
        assertEquals(1, uporabnikRepozitorij.findAll().stream()
                .filter(u -> u.getUporabniskoIme().equals("zaseden@test.si")).count());
    }

    // ---------- Obvestilo adminu ----------

    @Test
    void racunBrezPovezaveJavljaAdminuSeleKoJeNaslovPotrjen() {
        registracija.registriraj(igralec("Ana", "Novak", "ana@test.si"), IP);
        assertTrue(poslanoAdminu().isEmpty(), "nepotrjen naslov je le rezervacija - admina ne zadeva");

        registracija.potrdiEposto(new PotrditevKodeVnos("ana@test.si", koda("ana@test.si")));

        List<PomnilniskiPosiljatelj.Sporocilo> poslano = poslanoAdminu();
        assertEquals(1, poslano.size());
        PomnilniskiPosiljatelj.Sporocilo m = poslano.get(0);
        assertEquals("Turnirko: račun čaka na potrditev · Ana Novak", m.zadeva());
        assertTrue(m.besedilo().contains("ana@test.si"), m.besedilo());
        assertTrue(m.besedilo().contains("Brezplačno"), m.besedilo());
        assertTrue(m.besedilo().contains("ni igralca"), "razlog: v sifrantu ga ni - " + m.besedilo());
        assertNotNull(m.html(), "sporocilo ima HTML z znamko Turnirko");
    }

    @Test
    void samodejnoPovezanRacunAdminaNeZaposluje() {
        igralecVSifrantu("Ana", "Novak", ODRASEL);
        registracija.registriraj(igralec("Ana", "Novak", "ana@test.si"), IP);
        assertTrue(registracija.potrdiEposto(new PotrditevKodeVnos("ana@test.si", koda("ana@test.si"))).povezan());

        assertTrue(poslanoAdminu().isEmpty());
    }

    @Test
    void razlogJeVecZadetkovAliZeZasedenZapis() {
        igralecVSifrantu("Ana", "Kovač", ODRASEL);
        igralecVSifrantu("Ana", "Kovač", ODRASEL); // soimenjakinja z istim datumom
        registracija.registriraj(igralec("Ana", "Kovač", "dva@test.si"), IP);
        registracija.potrdiEposto(new PotrditevKodeVnos("dva@test.si", koda("dva@test.si")));
        assertTrue(poslanoAdminu().get(0).besedilo().contains("več igralcev"), poslanoAdminu().get(0).besedilo());

        posta.pocisti();
        IgralecJavniDto edina = igralecVSifrantu("Bor", "Kos", ODRASEL);
        registracija.registriraj(igralec("Bor", "Kos", "prvi@test.si"), IP);
        racuni.potrdi(racun("prvi@test.si").getId(), new PotrditevRacunaVnos(edina.id()));
        registracija.registriraj(igralec("Bor", "Kos", "drugi@test.si"), IP);
        registracija.potrdiEposto(new PotrditevKodeVnos("drugi@test.si", koda("drugi@test.si")));
        assertTrue(poslanoAdminu().get(0).besedilo().contains("že ima drug račun"), poslanoAdminu().get(0).besedilo());
    }

    @Test
    void placanPremiumJeVObvestiluSCikloInCeno() {
        Uporabnik nov = registracija.registrirajPoPlacilu(igralec("Ana", "Novak", "premium@test.si"),
                kodirnik.encode("geslo1234")).orElseThrow();
        Narocnina n = new Narocnina(nov, Paket.PREMIUM);
        n.setCiklus(CiklusPlacila.LETNO);
        n.setCenaObSklenitvi(9.99);
        n.setStarejsiOd21(true);
        n.setStatus(StatusNarocnine.AKTIVNA);
        narocninaRepozitorij.save(n);

        registracija.potrdiEposto(new PotrditevKodeVnos("premium@test.si", koda("premium@test.si")));

        PomnilniskiPosiljatelj.Sporocilo m = poslanoAdminu().get(0);
        assertEquals("Turnirko: račun čaka na potrditev · Ana Novak · Premium", m.zadeva());
        assertTrue(m.besedilo().contains("Igralec Premium · letno · 9,99 € · plačano"), m.besedilo());
    }

    @Test
    void mlajsiOd15JavljaAdminuSeleKoImaObeKodi() {
        LocalDate otrok = LocalDate.now().minusYears(12);
        registracija.registriraj(new RegistracijaVnos("Tim", "Mali", null, "tim@test.si",
                "geslo1234", false, otrok, "stars@test.si"), IP);
        String kodaOtroka = koda("tim@test.si");
        String kodaSkrbnika = koda("stars@test.si");

        registracija.potrdiEposto(new PotrditevKodeVnos("tim@test.si", kodaOtroka));
        assertTrue(poslanoAdminu().isEmpty(), "brez soglasja skrbnika racun se ne caka na admina");

        registracija.potrdiSkrbnika(new PotrditevKodeVnos("tim@test.si", kodaSkrbnika));
        assertEquals(1, poslanoAdminu().size());
        assertTrue(poslanoAdminu().get(0).besedilo().contains("soglasje potrjeno"), poslanoAdminu().get(0).besedilo());
        assertFalse(poslanoAdminu().get(0).besedilo().contains("stars@test.si"), "naslov skrbnika ne gre v posto");
    }

    @Test
    void vrstniRedKodNeSpremeniStevilaObvestil() {
        LocalDate otrok = LocalDate.now().minusYears(12);
        registracija.registriraj(new RegistracijaVnos("Tim", "Mali", null, "tim@test.si",
                "geslo1234", false, otrok, "stars@test.si"), IP);
        String kodaOtroka = koda("tim@test.si");
        String kodaSkrbnika = koda("stars@test.si");

        registracija.potrdiSkrbnika(new PotrditevKodeVnos("tim@test.si", kodaSkrbnika));
        assertTrue(poslanoAdminu().isEmpty(), "naslov otroka se ni potrjen");
        registracija.potrdiEposto(new PotrditevKodeVnos("tim@test.si", kodaOtroka));
        assertEquals(1, poslanoAdminu().size());
    }

    @Test
    void organizatorJavljaAdminuSeleKoJeNaslovPotrjen() {
        registracija.registriraj(new RegistracijaVnos("Org", "Test", null, "org@test.si",
                "geslo1234", true, null, null), IP);
        assertTrue(poslanoAdminu().isEmpty(), "nepotrjen naslov admina ne zadeva");

        registracija.potrdiEposto(new PotrditevKodeVnos("org@test.si", koda("org@test.si")));

        assertEquals(1, poslanoAdminu().size());
        PomnilniskiPosiljatelj.Sporocilo m = poslanoAdminu().get(0);
        assertEquals("Turnirko: organizator čaka na potrditev · Org Test", m.zadeva());
        assertTrue(m.besedilo().contains("org@test.si"), m.besedilo());
        assertTrue(m.besedilo().contains("Potrdi organizatorja"), m.besedilo());
        assertFalse(m.besedilo().contains("ni igralca"), "razloga iskanja v sifrantu pri organizatorju ni");
        assertNotNull(m.html());
    }

    @Test
    void placanOrganizatorImaVObvestiluSvojPaket() {
        Uporabnik nov = registracija.registrirajPoPlacilu(new RegistracijaVnos("Org", "Plus", null,
                "plus@test.si", "geslo1234", true, null, null), kodirnik.encode("geslo1234")).orElseThrow();
        Narocnina n = new Narocnina(nov, Paket.ORGANIZATOR_PLUS);
        n.setCiklus(CiklusPlacila.LETNO);
        n.setCenaObSklenitvi(169.99);
        n.setStatus(StatusNarocnine.AKTIVNA);
        narocninaRepozitorij.save(n);

        registracija.potrdiEposto(new PotrditevKodeVnos("plus@test.si", koda("plus@test.si")));

        PomnilniskiPosiljatelj.Sporocilo m = poslanoAdminu().get(0);
        assertEquals("Turnirko: organizator čaka na potrditev · Org Plus · Plus", m.zadeva());
        assertTrue(m.besedilo().contains("Organizator Plus · letno · 169,99 € · plačano"), m.besedilo());
    }

    @Test
    void brezNaslovaAdminaObvestilaNi() {
        registracija.registriraj(igralec("Ana", "Novak", "ana@test.si"), IP);
        int poslanih = posta.vsa().size();
        ObvestiloAdminuStoritev brez = new ObvestiloAdminuStoritev(new PostaStoritev(posta),
                narocninaRepozitorij, "  ", "https://turnirko.test");

        brez.zahtevaCaka(racun("ana@test.si"), "razlog");

        assertEquals(poslanih, posta.vsa().size());
    }

    // ---------- Pomozno ----------

    private List<PomnilniskiPosiljatelj.Sporocilo> poslanoAdminu() {
        return posta.vsa().stream().filter(s -> s.prejemnik().equals(naslovAdmina)).toList();
    }

    private static RegistracijaVnos igralec(String ime, String priimek, String email) {
        return new RegistracijaVnos(ime, priimek, null, email, GESLO, false, ODRASEL, null);
    }

    private IgralecJavniDto igralecVSifrantu(String ime, String priimek, LocalDate datumRojstva) {
        return igralci.ustvari(new IgralecVnos(ime, priimek, Spol.MOSKI, datumRojstva,
                null, null, null, null, "SLO", null, null, null, null));
    }

    private Uporabnik racun(String email) {
        return uporabnikRepozitorij.najdiZVsem(email).orElseThrow();
    }

    /* Koda iz zadnjega sporocila za naslov. */
    private String koda(String email) {
        String besedilo = posta.zadnje(email).orElseThrow(
                () -> new AssertionError("ni sporocila za " + email)).besedilo();
        Matcher m = KODA.matcher(besedilo);
        assertTrue(m.find(), "v sporocilu ni kode: " + besedilo);
        return m.group(1);
    }
}
