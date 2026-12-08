/* Anonimizacija igralca (POST /igralci/{id}/anonimiziraj) je nepovratna in
   izbrise osebne podatke, zato je samo za ADMIN. Po njej profil vrne 404,
   javni seznam pa igralca nosi z oznako »anonimiziran« in brez osebnih polj. */
package si.turnirko.kontrolerji;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Base64;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.Spol;
import si.turnirko.modeli.StatusRacuna;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.Vloga;
import si.turnirko.repozitoriji.IgralecRepozitorij;
import si.turnirko.repozitoriji.UporabnikRepozitorij;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AnonimizacijaDostopTest {

    private static final String GESLO = "preizkusnoGeslo123";
    private static final String ORGANIZATOR = "anonimizacija-organizator";
    private static final String ADMIN = "anonimizacija-admin";

    @Autowired MockMvc mockMvc;
    @Autowired IgralecRepozitorij igralecRepozitorij;
    @Autowired UporabnikRepozitorij uporabnikRepozitorij;
    @Autowired PasswordEncoder kodirnik;

    private Igralec igralec;

    @BeforeEach
    void pripravi() {
        racun(ORGANIZATOR, Vloga.ORGANIZATOR);
        racun(ADMIN, Vloga.ADMIN);
        igralec = new Igralec();
        igralec.setIme("Dostop");
        igralec.setPriimek("Anonimizacije");
        igralec.setSpol(Spol.MOSKI);
        igralec.setDatumRojstva(LocalDate.of(2004, 4, 4));
        igralec.setEmail("dostop@primer.si");
        igralec = igralecRepozitorij.save(igralec);
    }

    @Test
    void gostInOrganizatorNeSmeta() throws Exception {
        String pot = "/api/v1/igralci/" + igralec.getId() + "/anonimiziraj";
        mockMvc.perform(post(pot)).andExpect(status().isUnauthorized());
        mockMvc.perform(post(pot).header("Authorization", basic(ORGANIZATOR))).andExpect(status().isForbidden());
    }

    @Test
    void adminAnonimiziraInProfilIzgine() throws Exception {
        mockMvc.perform(get("/api/v1/igralci/" + igralec.getId() + "/profil")).andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/igralci/" + igralec.getId() + "/anonimiziraj")
                        .header("Authorization", basic(ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.igralec.ime").value("Anonimni"))
                .andExpect(jsonPath("$.igralec.email").isEmpty())
                .andExpect(jsonPath("$.igralec.anonimiziran").value(true))
                .andExpect(jsonPath("$.imaRacun").value(false));

        mockMvc.perform(get("/api/v1/igralci/" + igralec.getId() + "/profil")).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/igralci/" + igralec.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.anonimiziran").value(true))
                .andExpect(jsonPath("$.ime").value("Anonimni"));

        // drugic je krsitev pravila, ne tiha ponovitev
        mockMvc.perform(post("/api/v1/igralci/" + igralec.getId() + "/anonimiziraj")
                        .header("Authorization", basic(ADMIN)))
                .andExpect(status().isConflict());
    }

    private void racun(String prijava, Vloga vloga) {
        Uporabnik u = new Uporabnik(prijava, kodirnik.encode(GESLO), vloga);
        u.setStatus(StatusRacuna.POTRJEN);
        uporabnikRepozitorij.save(u);
    }

    private static String basic(String prijava) {
        return "Basic " + Base64.getEncoder().encodeToString((prijava + ":" + GESLO).getBytes(StandardCharsets.UTF_8));
    }
}
