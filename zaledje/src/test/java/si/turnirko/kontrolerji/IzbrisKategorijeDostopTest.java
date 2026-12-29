/* Izbris kategorije (DELETE /dogodki/{id}) skozi varnostno verigo: gost in igralec ne
   smeta, organizator, ki turnirja ni ustvaril, tudi ne, lastnik pa kategorijo izbrise
   in nato turnir zakljuci. Pravila izbrisa so v IzbrisKategorijeTest; tu je pot in to,
   da organizator dobi berljivo sporocilo (409) namesto napake baze. */
package si.turnirko.kontrolerji;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Base64;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import si.turnirko.dto.DogodekVnos;
import si.turnirko.dto.VnosRezultata;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.RavenTekmovanja;
import si.turnirko.modeli.SistemTekmovanja;
import si.turnirko.modeli.Spol;
import si.turnirko.modeli.SpolKategorija;
import si.turnirko.modeli.StatusRacuna;
import si.turnirko.modeli.Turnir;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.Vloga;
import si.turnirko.repozitoriji.DogodekRepozitorij;
import si.turnirko.repozitoriji.IgralecRepozitorij;
import si.turnirko.repozitoriji.TekmaRepozitorij;
import si.turnirko.repozitoriji.TurnirRepozitorij;
import si.turnirko.repozitoriji.UporabnikRepozitorij;
import si.turnirko.storitve.TekmaStoritev;
import si.turnirko.storitve.TurnirjiStoritev;
import si.turnirko.storitve.ZrebStoritev;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class IzbrisKategorijeDostopTest {

    private static final String GESLO = "preizkusnoGeslo123";

    @Autowired MockMvc mockMvc;
    @Autowired TurnirjiStoritev turnirjiStoritev;
    @Autowired ZrebStoritev zrebStoritev;
    @Autowired TekmaStoritev tekmaStoritev;
    @Autowired TurnirRepozitorij turnirRepozitorij;
    @Autowired DogodekRepozitorij dogodekRepozitorij;
    @Autowired TekmaRepozitorij tekmaRepozitorij;
    @Autowired IgralecRepozitorij igralecRepozitorij;
    @Autowired UporabnikRepozitorij uporabnikRepozitorij;
    @Autowired PasswordEncoder kodirnik;

    @Test
    void gostInIgralecKategorijeNeIzbriseta() throws Exception {
        Long kategorija = kategorija(turnir(null), "Moški");
        racun("igralec-izbris", Vloga.IGRALEC);

        mockMvc.perform(delete(url(kategorija))).andExpect(status().isUnauthorized());
        mockMvc.perform(delete(url(kategorija)).header("Authorization", basic("igralec-izbris")))
                .andExpect(status().isForbidden());

        assertTrue(dogodekRepozitorij.existsById(kategorija), "kategorija je ostala");
    }

    @Test
    void tujOrganizatorKategorijeNeIzbrise() throws Exception {
        Long kategorija = kategorija(turnir(racun("lastnik-izbris", Vloga.ORGANIZATOR)), "Moški");
        racun("tuj-izbris", Vloga.ORGANIZATOR);

        mockMvc.perform(delete(url(kategorija)).header("Authorization", basic("tuj-izbris")))
                .andExpect(status().isForbidden());

        assertTrue(dogodekRepozitorij.existsById(kategorija), "kategorija je ostala");
    }

    /* Celotna pot organizatorja: zakljucek zavrnjen z imenom odvecne kategorije, izbris,
       zakljucek. */
    @Test
    void lastnikIzbriseOdvecnoKategorijoInZakljuciTurnir() throws Exception {
        Long turnir = turnir(racun("lastnik-pot", Vloga.ORGANIZATOR));
        odigraj(kategorija(turnir, "Moški"));
        Long odvecna = kategorija(turnir, "Ženske U15");
        String zakljuci = "/api/v1/turnirji/" + turnir + "/zakljuci";

        mockMvc.perform(post(zakljuci).header("Authorization", basic("lastnik-pot")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(containsString("Brez žreba: Ženske U15.")));

        mockMvc.perform(delete(url(odvecna)).header("Authorization", basic("lastnik-pot")))
                .andExpect(status().isNoContent());
        mockMvc.perform(get(url(odvecna)).header("Authorization", basic("lastnik-pot")))
                .andExpect(status().isNotFound());

        mockMvc.perform(post(zakljuci).header("Authorization", basic("lastnik-pot")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dejanskiStatus").value("ZAKLJUCEN"));
    }

    @Test
    void poZrebuVrneSporocilo() throws Exception {
        Long kategorija = kategorija(turnir(racun("lastnik-zreb", Vloga.ORGANIZATOR)), "Moški");
        prijaviDva(kategorija);
        zrebStoritev.izvediZreb(kategorija);

        mockMvc.perform(delete(url(kategorija)).header("Authorization", basic("lastnik-zreb")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(
                        "Kategorije »Moški« ni mogoče izbrisati, ker je žreb že narejen."));
    }

    // ---------- Pomozno ----------

    private static String url(Long kategorija) {
        return "/api/v1/dogodki/" + kategorija;
    }

    private Long turnir(Uporabnik lastnik) {
        Turnir turnir = new Turnir();
        turnir.setIme("Izbris kategorije");
        turnir.setDatumZacetka(LocalDate.now());
        turnir.setRaven(RavenTekmovanja.URADNO);
        turnir.setUstvaril(lastnik);
        return turnirRepozitorij.save(turnir).getId();
    }

    private Long kategorija(Long turnir, String ime) {
        return turnirjiStoritev.dodajDogodek(turnir, new DogodekVnos(ime, SpolKategorija.KDORKOLI, null, 5,
                null, null, null, SistemTekmovanja.IZLOCILNI, null, null)).getId();
    }

    private void prijaviDva(Long kategorija) {
        turnirjiStoritev.prijaviIgralce(kategorija, List.of(igralec("Prvi"), igralec("Drugi")));
    }

    private void odigraj(Long kategorija) {
        prijaviDva(kategorija);
        zrebStoritev.izvediZreb(kategorija);
        Long finale = tekmaRepozitorij.najdiZaDogodek(kategorija).get(0).getId();
        tekmaStoritev.vnesiRezultat(finale, new VnosRezultata(null, 3, 0, null, null));
    }

    private Long igralec(String priimek) {
        Igralec igralec = new Igralec();
        igralec.setIme("Bor");
        igralec.setPriimek(priimek);
        igralec.setSpol(Spol.MOSKI);
        igralec.setDatumRojstva(LocalDate.of(2000, 1, 1));
        return igralecRepozitorij.save(igralec).getId();
    }

    /* Potrjen igralec mora biti povezan z igralcem (CHECK v shemi), zato igralec ostane
       v cakanju - za pot skozi verigo je pomembna vloga. */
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
