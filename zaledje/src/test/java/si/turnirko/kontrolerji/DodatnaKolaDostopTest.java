/* Dodana kola lige (V86) skozi pravo varnostno verigo.

   Branja lige so sicer javna, to pa ni: prazno dodano kolo je organizatorjev
   nacrt in ne del razporeda. Test zato prehodi obe plasti - vlogo (veriga) in
   lastnistvo (LastnistvoStoritev). */
package si.turnirko.kontrolerji;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import si.turnirko.dto.EkipaVnos;
import si.turnirko.dto.LigaVnos;
import si.turnirko.modeli.FormatSrecanja;
import si.turnirko.modeli.RavenTekmovanja;
import si.turnirko.modeli.SpolKategorija;
import si.turnirko.modeli.StatusRacuna;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.Vloga;
import si.turnirko.repozitoriji.LigaRepozitorij;
import si.turnirko.repozitoriji.UporabnikRepozitorij;
import si.turnirko.storitve.LigaStoritev;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class DodatnaKolaDostopTest {

    private static final String GESLO = "preizkusnoGeslo123";
    // stiri ekipe, enokrozno: zreb ima 3 kola
    private static final String CETRTO_KOLO =
            "{\"kola\":[],\"dodatnaKola\":[{\"kolo\":4,\"zacetek\":\"2026-11-24T18:30:00\"}]}";

    @Autowired MockMvc mockMvc;
    @Autowired LigaStoritev ligaStoritev;
    @Autowired LigaRepozitorij ligaRepozitorij;
    @Autowired UporabnikRepozitorij uporabnikRepozitorij;
    @Autowired PasswordEncoder kodirnik;

    private Long liga;

    @BeforeEach
    void ligaZLastnikom() {
        liga = ligaStoritev.ustvari(new LigaVnos("Dodana kola", "2026/27",
                SpolKategorija.MESANO, FormatSrecanja.SAVINJA, 5, null, false, 2, 1, 0, true, false,
                RavenTekmovanja.KLUBSKO, false, null, null, null)).id();
        for (String ime : List.of("Ek A", "Ek B", "Ek C", "Ek D")) {
            ligaStoritev.dodajEkipo(liga, new EkipaVnos(null, null, ime));
        }
        ligaStoritev.generirajRazpored(liga);
        ligaRepozitorij.findById(liga).orElseThrow().setUstvaril(racun("lastnik-kola", Vloga.ORGANIZATOR));
        racun("tuj-kola", Vloga.ORGANIZATOR);
        racun("igralec-kola", Vloga.IGRALEC);
    }

    @Test
    void lastnikKoloDodaInGaPrebere() throws Exception {
        mockMvc.perform(put("/api/v1/lige/" + liga + "/termini")
                        .header("Authorization", basic("lastnik-kola"))
                        .contentType(MediaType.APPLICATION_JSON).content(CETRTO_KOLO))
                .andExpect(status().isOk());

        mockMvc.perform(get(url()).header("Authorization", basic("lastnik-kola")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].kolo").value(4))
                .andExpect(jsonPath("$[0].zacetek").value("2026-11-24T18:30:00"));
    }

    @Test
    void gostIgralecInTujOrganizatorKolNeBerejo() throws Exception {
        mockMvc.perform(get(url())).andExpect(status().isUnauthorized());
        mockMvc.perform(get(url()).header("Authorization", basic("igralec-kola")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get(url()).header("Authorization", basic("tuj-kola")))
                .andExpect(status().isForbidden());
    }

    @Test
    void tujOrganizatorKolaNeDoda() throws Exception {
        mockMvc.perform(put("/api/v1/lige/" + liga + "/termini")
                        .header("Authorization", basic("tuj-kola"))
                        .contentType(MediaType.APPLICATION_JSON).content(CETRTO_KOLO))
                .andExpect(status().isForbidden());
    }

    @Test
    void dodanoKoloBrezDatumaJeZavrnjeno() throws Exception {
        mockMvc.perform(put("/api/v1/lige/" + liga + "/termini")
                        .header("Authorization", basic("lastnik-kola"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"kola\":[],\"dodatnaKola\":[{\"kolo\":4,\"zacetek\":null}]}"))
                .andExpect(status().isBadRequest());
    }

    // ---------- Pomozno ----------

    private String url() {
        return "/api/v1/lige/" + liga + "/dodatna-kola";
    }

    /* Igralec ostane v cakanju (potrjen bi moral biti povezan z igralcem, CHECK
       v shemi) - za pot skozi verigo je pomembna vloga. */
    private Uporabnik racun(String prijavnoIme, Vloga vloga) {
        Uporabnik u = new Uporabnik(prijavnoIme, kodirnik.encode(GESLO), vloga);
        u.setStatus(vloga == Vloga.IGRALEC ? StatusRacuna.CAKA : StatusRacuna.POTRJEN);
        return uporabnikRepozitorij.save(u);
    }

    private static String basic(String prijavnoIme) {
        String par = prijavnoIme + ":" + GESLO;
        return "Basic " + Base64.getEncoder().encodeToString(par.getBytes(StandardCharsets.UTF_8));
    }
}
