/* Onboarding organizatorja: registracija ustvari racun v stanju CAKA z vlogo
   ORGANIZATOR (in nepotrjenim naslovom); administrator ga potrdi in mu
   (neobvezno) dodeli klub. */
package si.turnirko.storitve;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import si.turnirko.dto.PotrditevKodeVnos;
import si.turnirko.dto.PotrditevRacunaVnos;
import si.turnirko.dto.RegistracijaVnos;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.modeli.Klub;
import si.turnirko.modeli.StatusRacuna;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.Vloga;
import si.turnirko.posta.PomnilniskiPosiljatelj;
import si.turnirko.repozitoriji.KlubRepozitorij;
import si.turnirko.repozitoriji.UporabnikRepozitorij;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class RacuniOrganizatorTest {

    private static final String IP = "127.0.0.1";
    private static final Pattern KODA = Pattern.compile("\\b(\\d{6})\\b");

    @Autowired RacuniStoritev racuniStoritev;
    @Autowired RegistracijaStoritev registracijaStoritev;
    @Autowired OmejevalnikPoskusov omejevalnik;
    @Autowired UporabnikRepozitorij uporabnikRepozitorij;
    @Autowired KlubRepozitorij klubRepozitorij;
    @Autowired PomnilniskiPosiljatelj posta;

    /* Omejevalnik zivi v pomnilniku cez vse teste; isti naslovi se tu
       registrirajo veckrat zapored. Enako posta. */
    @BeforeEach
    void pocistiOmejitveInPosto() {
        omejevalnik.pocistiVse();
        posta.pocisti();
    }

    private static RegistracijaVnos organizator(String ime, String priimek, String email) {
        return new RegistracijaVnos(ime, priimek, null, email, "geslo1234", true, null, null);
    }

    private static RegistracijaVnos igralec(String ime, String priimek, String email) {
        return new RegistracijaVnos(ime, priimek, null, email, "geslo1234", false,
                LocalDate.of(1990, 1, 1), null);
    }

    /* Registracija organizatorja -> CAKA + vloga ORGANIZATOR; potrditev s
       klubom -> POTRJEN + klub dodeljen. */
    @Test
    void registracijaInPotrditevOrganizatorja() {
        registracijaStoritev.registriraj(organizator("NTK", "Vodja", "org@test.si"), IP);

        Uporabnik racun = uporabnikRepozitorij.findByUporabniskoIme("org@test.si").orElseThrow();
        assertEquals(Vloga.ORGANIZATOR, racun.getVloga());
        assertEquals(StatusRacuna.CAKA, racun.getStatus());
        assertFalse(racun.jeEmailPotrjen(), "naslov je potrjen sele s kodo");
        Klub klub = klubRepozitorij.save(new Klub("Namizni klub", "NK"));

        racuniStoritev.potrdiOrganizatorja(racun.getId(), klub.getId());

        Uporabnik potrjen = uporabnikRepozitorij.najdiZVsemPoId(racun.getId()).orElseThrow();
        assertEquals(StatusRacuna.POTRJEN, potrjen.getStatus());
        assertEquals(Vloga.ORGANIZATOR, potrjen.getVloga());
        assertEquals(klub.getId(), potrjen.getKlub().getId());
    }

    /* Organizator je lahko potrjen tudi brez kluba (upravlja samo svoje). */
    @Test
    void potrditevOrganizatorjaBrezKluba() {
        registracijaStoritev.registriraj(organizator("Solo", "Vodja", "solo@test.si"), IP);
        Uporabnik racun = uporabnikRepozitorij.findByUporabniskoIme("solo@test.si").orElseThrow();

        racuniStoritev.potrdiOrganizatorja(racun.getId(), null);

        Uporabnik potrjen = uporabnikRepozitorij.najdiZVsemPoId(racun.getId()).orElseThrow();
        assertEquals(StatusRacuna.POTRJEN, potrjen.getStatus());
        assertNull(potrjen.getKlub());
    }

    /* Organizator o potrditvi dobi natanko eno sporocilo, s povezavo do plosce. */
    @Test
    void potrditevOrganizatorjuPosljePosto() {
        Long id = registriranSPotrjenimNaslovom("org@test.si");

        racuniStoritev.potrdiOrganizatorja(id, null);

        assertEquals(1, posta.vsa().size());
        PomnilniskiPosiljatelj.Sporocilo m = posta.zadnje("org@test.si").orElseThrow();
        assertEquals("Turnirko: račun je potrjen", m.zadeva());
        assertTrue(m.besedilo().contains("/moj-profil\n"), m.besedilo());
    }

    /* Na naslov, ki ga oseba ni potrdila s kodo, ne gre nic. */
    @Test
    void nepotrjenNaslovObPotrditviNeDobiPoste() {
        registracijaStoritev.registriraj(organizator("NTK", "Vodja", "org@test.si"), IP);
        posta.pocisti();

        racuniStoritev.potrdiOrganizatorja(racun("org@test.si").getId(), null);

        assertEquals(StatusRacuna.POTRJEN, racun("org@test.si").getStatus());
        assertTrue(posta.vsa().isEmpty());
    }

    /* Sporocilo gre samo ob prehodu iz cakanja: ne ob zamenjavi kluba in ne ob
       potrditvi racuna, ki je bil ze zavrnjen. */
    @Test
    void ponovnaPotrditevOrganizatorjaJeBrezPoste() {
        Long id = registriranSPotrjenimNaslovom("org@test.si");
        racuniStoritev.potrdiOrganizatorja(id, null);
        posta.pocisti();

        Klub klub = klubRepozitorij.save(new Klub("Drugi klub", "DK"));
        racuniStoritev.potrdiOrganizatorja(id, klub.getId());
        assertEquals(klub.getId(), racun("org@test.si").getKlub().getId());
        assertTrue(posta.vsa().isEmpty(), "zamenjava kluba ni nova potrditev");

        racuniStoritev.zavrni(id);
        racuniStoritev.potrdiOrganizatorja(id, null);
        assertEquals(StatusRacuna.POTRJEN, racun("org@test.si").getStatus());
        assertTrue(posta.vsa().isEmpty(), "zavrnjen racun ni cakal");
    }

    /* Registracija organizatorja z vpisano kodo; posta je potem prazna. */
    private Long registriranSPotrjenimNaslovom(String email) {
        registracijaStoritev.registriraj(organizator("NTK", "Vodja", email), IP);
        Matcher koda = KODA.matcher(posta.zadnje(email).orElseThrow().besedilo());
        assertTrue(koda.find(), "v sporocilu ni kode");
        registracijaStoritev.potrdiEposto(new PotrditevKodeVnos(email, koda.group(1)));
        posta.pocisti();
        return racun(email).getId();
    }

    private Uporabnik racun(String email) {
        return uporabnikRepozitorij.findByUporabniskoIme(email).orElseThrow();
    }

    /* Poti potrjevanja se ne smeta mesati: igralca ni mogoce potrditi kot
       organizatorja in obratno. */
    @Test
    void potiPotrjevanjaSeNeMesajo() {
        registracijaStoritev.registriraj(igralec("Ana", "Igralka", "igralka@test.si"), IP);
        Uporabnik igralec = uporabnikRepozitorij.findByUporabniskoIme("igralka@test.si").orElseThrow();
        assertEquals(Vloga.IGRALEC, igralec.getVloga());
        assertThrows(DomenskaIzjema.class,
                () -> racuniStoritev.potrdiOrganizatorja(igralec.getId(), null));

        registracijaStoritev.registriraj(organizator("NTK", "Vodja", "org2@test.si"), IP);
        Uporabnik organizator = uporabnikRepozitorij.findByUporabniskoIme("org2@test.si").orElseThrow();
        assertThrows(DomenskaIzjema.class,
                () -> racuniStoritev.potrdi(organizator.getId(), new PotrditevRacunaVnos(1L)));
    }
}
