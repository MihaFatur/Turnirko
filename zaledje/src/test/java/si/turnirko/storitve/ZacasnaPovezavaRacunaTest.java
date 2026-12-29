/* Zacasna povezava racuna, ki caka na admina (odlocitev lastnika, 29. 12. 2026):
   racun se do odlocitve obnasa kot povezan, pravice izgubi sele z zavrnitvijo.
   Zraven: »znan je samo letnik« ni dokaz o osebi, admin vidi razlog in datum iz
   sifranta, ob potrditvi se zapise pravi datum rojstva in gre e-posta. */
package si.turnirko.storitve;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import si.turnirko.dto.PotrditevKodeVnos;
import si.turnirko.dto.PotrditevOdgovorDto;
import si.turnirko.dto.PotrditevRacunaVnos;
import si.turnirko.dto.PredogledZapisaVnos;
import si.turnirko.dto.RacunIgralcaDto;
import si.turnirko.dto.RacunIgralcaDto.NatancnostDatuma;
import si.turnirko.dto.RegistracijaVnos;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.izjeme.PrepovedanoIzjema;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.Spol;
import si.turnirko.modeli.StatusNarocnine;
import si.turnirko.modeli.StatusRacuna;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.VirPovezave;
import si.turnirko.posta.PomnilniskiPosiljatelj;
import si.turnirko.repozitoriji.IgralecRepozitorij;
import si.turnirko.repozitoriji.NarocninaRepozitorij;
import si.turnirko.repozitoriji.UporabnikRepozitorij;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class ZacasnaPovezavaRacunaTest {

    private static final String IP = "10.0.0.7";
    private static final Pattern KODA = Pattern.compile("\\b(\\d{6})\\b");
    private static final LocalDate ROJEN = LocalDate.of(1996, 3, 15);
    private static final LocalDate SAMO_LETNIK = LocalDate.of(1996, 1, 1);

    @Autowired RegistracijaStoritev registracija;
    @Autowired RacuniStoritev racuni;
    @Autowired DostopDoProfila dostopDoProfila;
    @Autowired UserDetailsService uporabniki;
    @Autowired IgralecRepozitorij igralecRepozitorij;
    @Autowired UporabnikRepozitorij uporabnikRepozitorij;
    @Autowired NarocninaRepozitorij narocninaRepozitorij;
    @Autowired PomnilniskiPosiljatelj posta;
    @Autowired OmejevalnikPoskusov omejevalnik;
    @Autowired jakarta.persistence.EntityManager em;
    @Value("${turnirko.posta.admin}") String naslovAdmina;

    @BeforeEach
    void pripravi() {
        omejevalnik.pocistiVse();
        posta.pocisti();
    }

    // ---------- Med cakanjem ----------

    @Test
    void racunSSamimLetnikomCakaInMedtemDelujeKotPovezan() {
        Igralec tim = igralec("Tim", "Gaber", SAMO_LETNIK, false);
        long cakajocihPrej = racuni.steviloCakajocih();

        PotrditevOdgovorDto odgovor = registriraj("tim", "GABER", "tim@test.si", ROJEN);

        assertFalse(odgovor.povezan(), "1. januar letnika ni dokaz o osebi");
        assertTrue(odgovor.zacasno());
        assertNotNull(odgovor.preizkusDo(), "preizkus Premium tece od zacasne povezave");
        Uporabnik u = racun("tim@test.si");
        assertEquals(StatusRacuna.CAKA, u.getStatus());
        assertTrue(u.jeZacasnoPovezan());
        assertEquals(tim.getId(), u.getIgralec().getId());
        assertNull(u.getVirPovezave(), "povezave se ni nihce potrdil");
        assertEquals(StatusNarocnine.PREIZKUS,
                narocninaRepozitorij.findByUporabnikId(u.getId()).orElseThrow().getStatus());

        assertTrue(imaPravico("tim@test.si", "ROLE_IGRALEC"));
        assertDoesNotThrow(() -> dostopDoProfila.preveriLastnistvo(tim.getId(), "tim@test.si"));
        assertEquals(cakajocihPrej + 1, racuni.steviloCakajocih(), "admin ga vidi med cakajocimi kot prej");
    }

    /* Kdor vpise 1. januar pravega letnika, je do zdaj dobil samodejno povezavo. */
    @Test
    void vpisPrvegaJanuarjaNiSamodejnaPovezava() {
        igralec("Tim", "Gaber", SAMO_LETNIK, false);

        assertFalse(registracija.predogledZapisa(
                new PredogledZapisaVnos("Tim", "Gaber", SAMO_LETNIK), IP).najden());
        PotrditevOdgovorDto odgovor = registriraj("Tim", "Gaber", "tujec@test.si", SAMO_LETNIK);

        assertFalse(odgovor.povezan());
        assertEquals(StatusRacuna.CAKA, racun("tujec@test.si").getStatus());
    }

    @Test
    void neznanInUgibanDatumSeZacasnoPovezeta() {
        igralec("Neznan", "Rojstni", Igralec.NEZNANO_ROJSTVO, false);
        igralec("Ugiban", "Rojstni", LocalDate.of(1999, 1, 1), true);

        assertTrue(registriraj("Neznan", "Rojstni", "neznan@test.si", ROJEN).zacasno());
        assertTrue(registriraj("Ugiban", "Rojstni", "ugiban@test.si", ROJEN).zacasno(), "letnik odstopa za tri leta");
    }

    @Test
    void nasprotujocDatumAliVecMoznihNeDaZacasnePovezave() {
        igralec("Drug", "Datum", ROJEN.plusDays(1), false);
        igralec("Drug", "Letnik", LocalDate.of(1995, 1, 1), false);
        igralec("Ugiban", "Predalec", LocalDate.of(2012, 1, 1), true);
        igralec("Dva", "Mozna", SAMO_LETNIK, false);
        igralec("Dva", "Mozna", Igralec.NEZNANO_ROJSTVO, false);

        for (String[] ime : new String[][] {{"Drug", "Datum"}, {"Drug", "Letnik"}, {"Ugiban", "Predalec"},
                {"Dva", "Mozna"}, {"Nihce", "Takega"}}) {
            String email = ime[1].toLowerCase() + ime[0].toLowerCase() + "@test.si";
            PotrditevOdgovorDto odgovor = registriraj(ime[0], ime[1], email, ROJEN);
            assertFalse(odgovor.povezan() || odgovor.zacasno(), ime[0] + " " + ime[1]);
            assertNull(racun(email).getIgralec());
            assertFalse(imaPravico(email, "ROLE_IGRALEC"));
        }
    }

    @Test
    void soimenjakSTocnimDrugimDatumomNeOviraEdinegaMoznega() {
        igralec("Oce", "Insin", LocalDate.of(1965, 6, 6), false);
        Igralec sin = igralec("Oce", "Insin", SAMO_LETNIK, false);

        assertTrue(registriraj("Oce", "Insin", "sin@test.si", ROJEN).zacasno());
        assertEquals(sin.getId(), racun("sin@test.si").getIgralec().getId());
    }

    @Test
    void otrokBrezSoglasjaSkrbnikaNiZacasnoPovezan() {
        LocalDate rojen = LocalDate.now().minusYears(12);
        igralec("Mali", "Otrok", LocalDate.of(rojen.getYear(), 1, 1), false);
        registracija.registriraj(new RegistracijaVnos("Mali", "Otrok", null, "mali@test.si",
                "geslo1234", false, rojen, "stars@test.si"), IP);
        String kodaSkrbnika = koda("stars@test.si");

        assertFalse(registracija.potrdiEposto(new PotrditevKodeVnos("mali@test.si", koda("mali@test.si"))).zacasno());
        assertNull(racun("mali@test.si").getIgralec());

        assertTrue(registracija.potrdiSkrbnika(new PotrditevKodeVnos("mali@test.si", kodaSkrbnika)).zacasno());
    }

    // ---------- »Ni moj zapis« ----------

    /* Igralec z istim imenom in datumom rojstva obstaja, oseba pa ga je ob
       registraciji zavrnila: prej se je racun ob vpisu kode vseeno povezal z njim. */
    @Test
    void zavrnjenZapisSeNePovezeSam() {
        Igralec soimenjak = igralec("Tim", "Gaber", ROJEN, false);

        PotrditevOdgovorDto odgovor = registrirajZZavrnjenimZapisom("tim@test.si");
        em.flush();
        em.clear();

        assertFalse(odgovor.povezan() || odgovor.zacasno());
        assertNull(odgovor.preizkusDo(), "brez povezave Premium ne tece");
        Uporabnik u = racun("tim@test.si");
        assertEquals(StatusRacuna.CAKA, u.getStatus());
        assertNull(u.getIgralec());
        assertFalse(imaPravico("tim@test.si", "ROLE_IGRALEC"));
        assertThrows(PrepovedanoIzjema.class,
                () -> dostopDoProfila.preveriLastnistvo(soimenjak.getId(), "tim@test.si"));

        RacunIgralcaDto z = zahteva("tim@test.si");
        assertTrue(z.niMojZapis());
        assertTrue(z.razlogCakanja().contains("»Ni moj zapis«"), z.razlogCakanja());
        String m = posta.vsa().stream().filter(s -> s.prejemnik().equals(naslovAdmina)).findFirst().orElseThrow()
                .besedilo();
        assertTrue(m.contains("»Ni moj zapis«"), m);

        // zapis ostane prost za pravega lastnika
        assertTrue(registriraj("Tim", "Gaber", "pravi@test.si", ROJEN).povezan());
    }

    @Test
    void zavrnjenZapisTudiZacasnoNiPovezan() {
        igralec("Tim", "Gaber", SAMO_LETNIK, false);

        assertFalse(registrirajZZavrnjenimZapisom("tim@test.si").zacasno());
        assertNull(racun("tim@test.si").getIgralec());
    }

    @Test
    void adminZavrnjenZapisVseenoLahkoPoveze() {
        Igralec tim = igralec("Tim", "Gaber", ROJEN, false);
        registrirajZZavrnjenimZapisom("tim@test.si");
        Long id = racun("tim@test.si").getId();

        racuni.potrdi(id, new PotrditevRacunaVnos(tim.getId()));

        assertTrue(racun("tim@test.si").jePovezanIgralec());
        racuni.razvezi(id);
        assertTrue(zahteva("tim@test.si").razlogCakanja().contains("razvezana"), zahteva("tim@test.si").razlogCakanja());
    }

    // ---------- Odlocitev admina ----------

    @Test
    void zavrnitevOdvzamePravice() {
        Igralec tim = igralec("Tim", "Gaber", SAMO_LETNIK, false);
        registriraj("Tim", "Gaber", "tim@test.si", ROJEN);
        posta.pocisti();

        racuni.zavrni(racun("tim@test.si").getId());

        Uporabnik u = racun("tim@test.si");
        assertEquals(StatusRacuna.ZAVRNJEN, u.getStatus());
        assertNull(u.getIgralec());
        assertFalse(u.jePovezanIgralec());
        assertThrows(PrepovedanoIzjema.class, () -> dostopDoProfila.preveriLastnistvo(tim.getId(), "tim@test.si"));
        assertThrows(UsernameNotFoundException.class, () -> uporabniki.loadUserByUsername("tim@test.si"));
        assertTrue(posta.zadnje("tim@test.si").isEmpty(), "zavrnitev poste ne poslje");
        assertEquals(SAMO_LETNIK, igralecRepozitorij.findById(tim.getId()).orElseThrow().getDatumRojstva());
    }

    @Test
    void potrditevZapisePraviDatumInPosljePosto() {
        Igralec tim = igralec("Tim", "Gaber", SAMO_LETNIK, false);
        registriraj("Tim", "Gaber", "tim@test.si", ROJEN);
        posta.pocisti();

        racuni.potrdi(racun("tim@test.si").getId(), new PotrditevRacunaVnos(tim.getId()));
        em.flush();
        em.clear();

        Uporabnik u = racun("tim@test.si");
        assertEquals(StatusRacuna.POTRJEN, u.getStatus());
        assertEquals(VirPovezave.ADMIN, u.getVirPovezave());
        assertEquals(ROJEN, igralecRepozitorij.findById(tim.getId()).orElseThrow().getDatumRojstva());
        PomnilniskiPosiljatelj.Sporocilo m = posta.zadnje("tim@test.si").orElseThrow();
        assertEquals("Turnirko: račun je potrjen", m.zadeva());
        assertTrue(m.besedilo().contains("Tim Gaber"), m.besedilo());
        assertTrue(m.besedilo().contains("/moj-profil"), m.besedilo());
        assertEquals(1, posta.vsa().size());
    }

    @Test
    void potrditevUgibanemuDatumuVzameZnacko() {
        Igralec ugiban = igralec("Ugiban", "Rojstni", LocalDate.of(1999, 1, 1), true);
        registriraj("Ugiban", "Rojstni", "ugiban@test.si", ROJEN);

        racuni.potrdi(racun("ugiban@test.si").getId(), new PotrditevRacunaVnos(ugiban.getId()));

        Igralec po = igralecRepozitorij.findById(ugiban.getId()).orElseThrow();
        assertEquals(ROJEN, po.getDatumRojstva());
        assertFalse(po.isDatumRojstvaUgiban());
    }

    @Test
    void potrditevNePrepiseTocnegaDatumaInNeDrugegaLetnika() {
        LocalDate tocen = ROJEN.plusDays(3);
        Igralec drug = igralec("Drug", "Datum", tocen, false);
        registriraj("Drug", "Datum", "drug@test.si", ROJEN);
        racuni.potrdi(racun("drug@test.si").getId(), new PotrditevRacunaVnos(drug.getId()));
        assertEquals(tocen, igralecRepozitorij.findById(drug.getId()).orElseThrow().getDatumRojstva());

        // stars, ki je otroku navedel svoj datum rojstva
        Igralec otrok = igralec("Otrok", "Letnik", LocalDate.of(2012, 1, 1), false);
        registriraj("Otrok", "Letnik", "otrok@test.si", ROJEN);
        racuni.potrdi(racun("otrok@test.si").getId(), new PotrditevRacunaVnos(otrok.getId()));
        assertEquals(LocalDate.of(2012, 1, 1),
                igralecRepozitorij.findById(otrok.getId()).orElseThrow().getDatumRojstva());
    }

    @Test
    void nepotrjenNaslovObPotrditviNeDobiPoste() {
        Igralec tim = igralec("Tim", "Gaber", SAMO_LETNIK, false);
        registracija.registriraj(vnos("Tim", "Gaber", "tim@test.si", ROJEN), IP);
        posta.pocisti();

        racuni.potrdi(racun("tim@test.si").getId(), new PotrditevRacunaVnos(tim.getId()));

        assertTrue(posta.vsa().isEmpty());
    }

    @Test
    void razvezavaZacasnePovezaveNeVrne() {
        Igralec tim = igralec("Tim", "Gaber", SAMO_LETNIK, false);
        registriraj("Tim", "Gaber", "tim@test.si", ROJEN);
        Long id = racun("tim@test.si").getId();
        racuni.potrdi(id, new PotrditevRacunaVnos(tim.getId()));

        racuni.razvezi(id);

        assertFalse(racun("tim@test.si").jePovezanIgralec());
        assertTrue(zahteva("tim@test.si").razlogCakanja().contains("razvezana"), zahteva("tim@test.si").razlogCakanja());
    }

    // ---------- Vec racunov za istega igralca ----------

    @Test
    void potrditevDrugegaRacunaIzrineZacasnoPovezavo() {
        Igralec tim = igralec("Tim", "Gaber", SAMO_LETNIK, false);
        registriraj("Tim", "Gaber", "prvi@test.si", ROJEN);

        assertFalse(registriraj("Tim", "Gaber", "drugi@test.si", ROJEN).zacasno(), "igralca ze drzi prvi racun");
        RacunIgralcaDto drugi = zahteva("drugi@test.si");
        assertTrue(drugi.razlogCakanja().contains("še en račun"), drugi.razlogCakanja());
        assertFalse(drugi.predlogi().get(0).zeImaRacun(), "zacasna povezava admina ne ovira");
        assertTrue(drugi.predlogi().get(0).cakaDrugRacun());

        racuni.potrdi(drugi.id(), new PotrditevRacunaVnos(tim.getId()));
        em.flush();
        em.clear();

        assertEquals(tim.getId(), racun("drugi@test.si").getIgralec().getId());
        Uporabnik prvi = racun("prvi@test.si");
        assertNull(prvi.getIgralec());
        assertEquals(StatusRacuna.CAKA, prvi.getStatus());
        assertThrows(DomenskaIzjema.class,
                () -> racuni.potrdi(prvi.getId(), new PotrditevRacunaVnos(tim.getId())),
                "potrjenega racuna drug ne izrine");
    }

    /* Uvoz iz Stupe medtem dopolni pravi datum: lastnik se z njim poveze sam,
       ceprav igralca zacasno drzi nekdo drug. */
    @Test
    void natancnoUjemanjeIzrineZacasnoPovezavo() {
        Igralec tim = igralec("Tim", "Gaber", SAMO_LETNIK, false);
        registriraj("Tim", "Gaber", "tujec@test.si", LocalDate.of(1996, 8, 8));
        tim.setDatumRojstva(ROJEN);
        igralecRepozitorij.saveAndFlush(tim);

        assertTrue(registracija.predogledZapisa(new PredogledZapisaVnos("Tim", "Gaber", ROJEN), IP).najden());
        assertTrue(registriraj("Tim", "Gaber", "pravi@test.si", ROJEN).povezan());

        assertEquals(tim.getId(), racun("pravi@test.si").getIgralec().getId());
        assertNull(racun("tujec@test.si").getIgralec());
        assertTrue(zahteva("tujec@test.si").razlogCakanja().contains("datum rojstva v šifrantu pa je drug"),
                zahteva("tujec@test.si").razlogCakanja());
    }

    // ---------- Kaj vidi admin ----------

    @Test
    void adminVidiRazlogInDatumIzSifranta() {
        Igralec tim = igralec("Tim", "Gaber", SAMO_LETNIK, false);
        igralec("Drug", "Gaber", LocalDate.of(1980, 5, 5), false);
        registriraj("Tim", "Gaber", "tim@test.si", ROJEN);

        RacunIgralcaDto z = zahteva("tim@test.si");
        assertTrue(z.razlogCakanja().contains("samo letnik 1996"), z.razlogCakanja());
        assertEquals(tim.getId(), z.idIgralec());
        RacunIgralcaDto.PredlogIgralcaDto prvi = z.predlogi().get(0);
        assertEquals(tim.getId(), prvi.idIgralec());
        assertFalse(prvi.zeImaRacun(), "lastna zacasna povezava predloga ne zapre");
        assertEquals(SAMO_LETNIK, prvi.datumRojstva());
        assertEquals(NatancnostDatuma.SAMO_LETNIK, prvi.natancnostDatuma());
        assertTrue(prvi.datumSeUjema());
        RacunIgralcaDto.PredlogIgralcaDto drugi = z.predlogi().get(1);
        assertEquals(NatancnostDatuma.TOCEN, drugi.natancnostDatuma());
        assertFalse(drugi.datumSeUjema());

        String m = posta.vsa().stream().filter(s -> s.prejemnik().equals(naslovAdmina)).findFirst().orElseThrow()
                .besedilo();
        assertTrue(m.contains("samo letnik 1996"), m);
        assertTrue(m.contains("že deluje kot povezan z igralcem Tim Gaber"), m);
        assertFalse(m.contains("15. 3. 1996"), "datuma rojstva v posti ni: " + m);
    }

    // ---------- Pomozno ----------

    private PotrditevOdgovorDto registriraj(String ime, String priimek, String email, LocalDate rojen) {
        registracija.registriraj(vnos(ime, priimek, email, rojen), IP);
        PotrditevOdgovorDto odgovor = registracija.potrdiEposto(new PotrditevKodeVnos(email, koda(email)));
        omejevalnik.pocistiVse();
        return odgovor;
    }

    private PotrditevOdgovorDto registrirajZZavrnjenimZapisom(String email) {
        registracija.registriraj(new RegistracijaVnos("Tim", "Gaber", null, email, "geslo1234", false, ROJEN,
                null, null, false, true), IP);
        PotrditevOdgovorDto odgovor = registracija.potrdiEposto(new PotrditevKodeVnos(email, koda(email)));
        omejevalnik.pocistiVse();
        return odgovor;
    }

    private static RegistracijaVnos vnos(String ime, String priimek, String email, LocalDate rojen) {
        return new RegistracijaVnos(ime, priimek, null, email, "geslo1234", false, rojen, null);
    }

    private Igralec igralec(String ime, String priimek, LocalDate rojen, boolean ugiban) {
        Igralec i = new Igralec();
        i.setIme(ime);
        i.setPriimek(priimek);
        i.setSpol(Spol.MOSKI);
        i.setDatumRojstva(rojen);
        i.setDatumRojstvaUgiban(ugiban);
        return igralecRepozitorij.saveAndFlush(i);
    }

    private RacunIgralcaDto zahteva(String email) {
        List<RacunIgralcaDto> vsi = racuni.racuni();
        return vsi.stream().filter(r -> r.email().equals(email)).findFirst().orElseThrow();
    }

    private Uporabnik racun(String email) {
        return uporabnikRepozitorij.najdiZVsem(email).orElseThrow();
    }

    private boolean imaPravico(String email, String pravica) {
        return uporabniki.loadUserByUsername(email).getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals(pravica));
    }

    private String koda(String email) {
        String besedilo = posta.zadnje(email).orElseThrow().besedilo();
        Matcher m = KODA.matcher(besedilo);
        assertTrue(m.find(), besedilo);
        return m.group(1);
    }
}
