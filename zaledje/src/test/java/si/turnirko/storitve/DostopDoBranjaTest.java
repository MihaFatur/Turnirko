/* Branje listkov, vklopljeno enemu organizatorju (V89).

   Domenska pravila, ki jih ta test varuje:
   - nihce ga nima sam od sebe: nov racun je brez branja, vklopi ga admin in samo
     potrjenemu organizatorju; vsaka sprememba je v dnevniku racuna, ponovljen
     klic z isto vrednostjo ne naredi nicesar;
   - polje na racunu, ki ni potrjen organizator, branja ne odpre;
   - izklop ugasne »Sodniki slikajo listke« na nezakljucenih turnirjih tega racuna
     (njegovih, klubskih in dodeljenih), razen ce jih bere se kdo drug - sicer bi
     sodniki brez prijave posiljali listke, ki jih ne vidi noben organizator;
   - ko je branje odprto vsem (samo-admin izklopljen), izklop ne ugasne nicesar. */
package si.turnirko.storitve;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import jakarta.persistence.EntityManager;

import si.turnirko.dto.RacunIgralcaDto;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.modeli.DostopOrganizatorja;
import si.turnirko.modeli.Klub;
import si.turnirko.modeli.SodniskaPotrditev;
import si.turnirko.modeli.StatusRacuna;
import si.turnirko.modeli.StatusTekmovanja;
import si.turnirko.modeli.Turnir;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.Vloga;
import si.turnirko.repozitoriji.DostopOrganizatorjaRepozitorij;
import si.turnirko.repozitoriji.UporabnikRepozitorij;

class DostopDoBranjaTest extends IntegracijskiTest {

    private static final String VKLOP = "Administrator vklopil branje listkov";
    private static final String IZKLOP = "Administrator izklopil branje listkov";

    @Autowired DostopDoBranja dostop;
    @Autowired RacuniStoritev racuni;
    @Autowired UporabnikRepozitorij uporabnikRepozitorij;
    @Autowired DostopOrganizatorjaRepozitorij dodeljeni;
    @Autowired EntityManager em;

    @AfterEach
    void pocisti() {
        dostop.nastaviSamoAdmin(true);
        SecurityContextHolder.clearContext();
    }

    @Test
    void branjeVklopiSamoAdminInDnevnikToPove() {
        Uporabnik organizator = racun("org-vklop@test", Vloga.ORGANIZATOR, null);
        assertFalse(vSeznamu(organizator).branjeListkov(), "nov racun branja nima");
        assertFalse(smeBrati(organizator));

        assertTrue(racuni.nastaviBranjeListkov(organizator.getId(), true).branjeListkov());
        assertTrue(vSeznamu(organizator).branjeListkov());
        assertTrue(smeBrati(organizator));
        racuni.nastaviBranjeListkov(organizator.getId(), true);
        assertEquals(List.of(VKLOP), dnevnik(organizator), "ponovljen vklop ni nov dogodek");

        assertFalse(racuni.nastaviBranjeListkov(organizator.getId(), false).branjeListkov());
        assertFalse(smeBrati(organizator));
        assertEquals(List.of(IZKLOP, VKLOP), dnevnik(organizator));
    }

    @Test
    void branjeSeVklopiSamoPotrjenemuOrganizatorju() {
        Uporabnik cakajoc = racun("org-caka@test", Vloga.ORGANIZATOR, null);
        cakajoc.setStatus(StatusRacuna.CAKA);
        Uporabnik igralec = new Uporabnik("igr@test", "{bcrypt}x", Vloga.IGRALEC);
        igralec.setIgralec(noviIgralec("Igralec", "Branja"));
        igralec.setStatus(StatusRacuna.POTRJEN);
        uporabnikRepozitorij.save(igralec);
        for (Uporabnik u : List.of(cakajoc, igralec, racun("nav@test", Vloga.NAVIJAC, null),
                racun("adm@test", Vloga.ADMIN, null))) {
            assertThrows(DomenskaIzjema.class, () -> racuni.nastaviBranjeListkov(u.getId(), true),
                    u.getUporabniskoIme());
            assertFalse(u.isBranjeListkov());
        }
        // tudi vrednost v bazi racunu, ki ni potrjen organizator, ne odpre nicesar
        igralec.setBranjeListkov(true);
        cakajoc.setBranjeListkov(true);
        assertFalse(smeBrati(igralec));
        assertFalse(smeBrati(cakajoc));
    }

    @Test
    void izklopUgasneSodnikeTamKjerNeBereNihceVec() {
        Klub klub = klubRepozitorij.save(new Klub("Klub branja", null));
        Uporabnik organizator = racun("org-izklop@test", Vloga.ORGANIZATOR, klub);
        Uporabnik sodelavec = racun("org-sodelavec@test", Vloga.ORGANIZATOR, klub);
        Uporabnik brezBranja = racun("org-brez@test", Vloga.ORGANIZATOR, null);
        racuni.nastaviBranjeListkov(organizator.getId(), true);

        Turnir svoj = turnir("Svoj", organizator, null, StatusTekmovanja.V_TEKU);
        Turnir klubski = turnir("Klubski", null, klub, StatusTekmovanja.PRIPRAVA);
        Turnir dodeljen = turnir("Dodeljen", brezBranja, null, StatusTekmovanja.V_TEKU);
        dodeljeni.save(DostopOrganizatorja.zaTurnir(dodeljen.getId(), organizator.getId(), false,
                LocalDateTime.now()));
        Turnir zakljucen = turnir("Zakljucen", organizator, null, StatusTekmovanja.ZAKLJUCEN);
        // slikanje je tu vklopil admin: organizator branja nikoli ni imel
        Turnir tuj = turnir("Tuj", brezBranja, null, StatusTekmovanja.V_TEKU);

        // dokler klubski turnir bere sodelavec, sodniki tam slikajo naprej
        racuni.nastaviBranjeListkov(sodelavec.getId(), true);
        racuni.nastaviBranjeListkov(organizator.getId(), false);
        em.flush();
        em.clear();
        assertNull(slikanje(svoj));
        assertNull(slikanje(dodeljen));
        assertEquals(SodniskaPotrditev.VELJA_TAKOJ, slikanje(klubski));
        assertEquals(SodniskaPotrditev.VELJA_TAKOJ, slikanje(zakljucen));
        assertEquals(SodniskaPotrditev.VELJA_TAKOJ, slikanje(tuj));
        assertEquals(IZKLOP + "; sodniki ne slikajo več: Svoj, Dodeljen", dnevnik(organizator).getFirst());

        racuni.nastaviBranjeListkov(sodelavec.getId(), false);
        em.flush();
        em.clear();
        assertNull(slikanje(klubski));

        // slikanja ponovni vklop ne vrne: znova ga vklopi organizator na strani branja
        racuni.nastaviBranjeListkov(organizator.getId(), true);
        assertNull(slikanje(svoj));
    }

    @Test
    void poPreizkusuIzklopNeSpremeniNicesar() {
        Uporabnik organizator = racun("org-po@test", Vloga.ORGANIZATOR, null);
        racuni.nastaviBranjeListkov(organizator.getId(), true);
        Turnir svoj = turnir("Svoj po preizkusu", organizator, null, StatusTekmovanja.V_TEKU);
        dostop.nastaviSamoAdmin(false);

        racuni.nastaviBranjeListkov(organizator.getId(), false);

        assertTrue(smeBrati(organizator), "branje je odprto vsem organizatorjem");
        assertEquals(SodniskaPotrditev.VELJA_TAKOJ, slikanje(svoj));
        assertEquals(IZKLOP, dnevnik(organizator).getFirst());
    }

    // ---------- Pomozno ----------

    private boolean smeBrati(Uporabnik u) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(u.getUporabniskoIme(), null, List.of()));
        try {
            return dostop.stanje("listkov", true).omogoceno();
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    private RacunIgralcaDto vSeznamu(Uporabnik u) {
        em.flush();
        em.clear();
        return racuni.racuni().stream().filter(r -> r.id().equals(u.getId())).findFirst().orElseThrow();
    }

    private List<String> dnevnik(Uporabnik u) {
        return vSeznamu(u).dnevnik().stream().map(RacunIgralcaDto.Dogodek::tekst).toList();
    }

    private SodniskaPotrditev slikanje(Turnir t) {
        return turnirRepozitorij.findById(t.getId()).orElseThrow().getSodnikiListki();
    }

    private Turnir turnir(String ime, Uporabnik ustvaril, Klub klubLastnik, StatusTekmovanja status) {
        Turnir t = new Turnir();
        t.setIme(ime);
        t.setUstvaril(ustvaril);
        t.setKlubLastnik(klubLastnik);
        t.setStatus(status);
        t.setSodnikiListki(SodniskaPotrditev.VELJA_TAKOJ);
        return turnirRepozitorij.save(t);
    }

    private Uporabnik racun(String prijavnoIme, Vloga vloga, Klub klub) {
        Uporabnik u = new Uporabnik(prijavnoIme, "{bcrypt}x", vloga);
        u.setStatus(StatusRacuna.POTRJEN);
        u.setKlub(klub);
        return uporabnikRepozitorij.save(u);
    }
}
