/* Poti naprav na mizah (V81) skozi pravo varnostno verigo.

   Naprava ni prijavljena: POST na /naprava/{povezi,stanje,potek,konec} je odprt, pravico
   da koda oz. zeton v telesu (NapraveStoritev). Druge metode in poti pod /naprava so
   zaprte. Kodo naprave zahteva samo organizator (pot pod /mize/**). Tekme v zivo in mize
   dvorane so javne, stran Mize istega turnirja ni. Test v bazo ne zapise nicesar trajnega
   (neveljavni zetoni, neobstojec turnir; edini turnir je v razveljavljeni transakciji). */
package si.turnirko.kontrolerji;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.List;

import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import si.turnirko.modeli.RavenTekmovanja;
import si.turnirko.modeli.Turnir;
import si.turnirko.repozitoriji.TurnirRepozitorij;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class NapraveDostopTest {

    @Autowired MockMvc mockMvc;
    @Autowired TurnirRepozitorij turnirRepozitorij;

    @Test
    void napravaBrezPrijaveSamoSZetonom() throws Exception {
        mockMvc.perform(post("/api/v1/naprava/stanje").contentType("application/json")
                        .content("{\"zeton\":\"neveljaven\"}"))
                .andExpect(status().isNotFound())
                .andExpect(header().string("Cache-Control", Matchers.containsString("no-store")));
        mockMvc.perform(post("/api/v1/naprava/povezi").contentType("application/json")
                        .content("{\"koda\":\"AAAA-BBBB\"}"))
                .andExpect(status().isNotFound());
        // naprava vedno poslje celotno stanje (Jackson 3 zavrne manjkajoca primitivna polja)
        mockMvc.perform(post("/api/v1/naprava/potek").contentType("application/json")
                        .content("{\"zeton\":\"neveljaven\",\"idTekme\":1,\"razlicica\":1,\"casNaprave\":0,"
                                + "\"potek\":{\"nacin\":\"NIZ\",\"nizi\":[],\"tocke\":null,\"servisPrvi\":null,"
                                + "\"timeout1\":false,\"timeout2\":false,\"rumeni1\":false,\"rumeni2\":false,"
                                + "\"rdeci1\":0,\"rdeci2\":0,\"casovnik\":null,\"niPrisel\":null,\"zacetekOb\":null}}"))
                .andExpect(status().isNotFound());
        // nepopolno stanje se zavrne kot neveljaven vnos
        mockMvc.perform(post("/api/v1/naprava/potek").contentType("application/json")
                        .content("{\"zeton\":\"neveljaven\",\"idTekme\":1,\"razlicica\":1,\"casNaprave\":0,"
                                + "\"potek\":{\"nacin\":\"NIZ\",\"nizi\":[]}}"))
                .andExpect(status().isBadRequest());
        // postava ekipnega srecanja (V82): tudi samo z zetonom
        mockMvc.perform(post("/api/v1/naprava/postava").contentType("application/json")
                        .content("{\"zeton\":\"neveljaven\",\"idTekme\":1,\"mesta\":[]}"))
                .andExpect(status().isNotFound())
                .andExpect(header().string("Cache-Control", Matchers.containsString("no-store")));
        // prikaz naprave je omejen na znane vrednosti
        mockMvc.perform(post("/api/v1/naprava/stanje").contentType("application/json")
                        .content("{\"zeton\":\"neveljaven\",\"prikaz\":\"<script>\"}"))
                .andExpect(status().isBadRequest());
        // baterija je odstotek
        mockMvc.perform(post("/api/v1/naprava/stanje").contentType("application/json")
                        .content("{\"zeton\":\"neveljaven\",\"baterija\":101,\"polniSe\":false}"))
                .andExpect(status().isBadRequest());
        // brez zetona je vnos neveljaven, preden se sploh kaj isce
        mockMvc.perform(post("/api/v1/naprava/stanje").contentType("application/json").content("{}"))
                .andExpect(status().isBadRequest());
        // druge metode in poti pod /naprava ne obstajajo za gosta
        mockMvc.perform(get("/api/v1/naprava/stanje")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/naprava/drugo")).andExpect(status().isUnauthorized());
    }

    @Test
    void kodoInOdklopZahtevaOrganizator() throws Exception {
        mockMvc.perform(post("/api/v1/turnirji/1/mize/1/naprava")).andExpect(status().isUnauthorized());
        mockMvc.perform(delete("/api/v1/turnirji/1/mize/1/naprava")).andExpect(status().isUnauthorized());
    }

    /* Ligaski zapisnik na tablici (V91): odprte so samo poti zapisnika, vsaka z zetonom. */
    @Test
    void ligaskiZapisnikSamoSZetonom() throws Exception {
        String stanje = "{\"tekme\":[],\"potrditev1\":false,\"potrditev2\":false}";
        for (String[] pot : List.of(
                new String[] {"postava-ekipe", "\"stran\":\"DOMACI\",\"mesta\":[]"},
                new String[] {"zapisnik/zacni", "\"x\":null"},
                new String[] {"zapisnik", "\"razlicica\":1,\"casNaprave\":0,\"stanje\":" + stanje},
                new String[] {"zapisnik/potrdi",
                        "\"razlicica\":1,\"casNaprave\":0,\"razlicicaOdlocitev\":0,\"stanje\":" + stanje},
                new String[] {"klic", "\"vrsta\":\"DRUGO\""})) {
            mockMvc.perform(post("/api/v1/naprava/" + pot[0]).contentType("application/json")
                            .content("{\"zeton\":\"neveljaven\",\"idSrecanja\":1," + pot[1] + "}"))
                    .andExpect(status().isNotFound());
            mockMvc.perform(get("/api/v1/naprava/" + pot[0])).andExpect(status().isUnauthorized());
        }
        mockMvc.perform(post("/api/v1/naprava/zapisnik/drugo")).andExpect(status().isUnauthorized());
    }

    /* Vecer (klici ekip, tablice, razpored miz) je tudi za branje samo organizatorjev;
       srecanja lige v zivo so javna. */
    @Test
    void ligaskiVecerSamoZaOrganizatorja() throws Exception {
        for (String pot : List.of("", "/1", "/1/kandidati", "/1/srecanja/1")) {
            mockMvc.perform(get("/api/v1/veceri" + pot)).andExpect(status().isUnauthorized());
        }
        for (String pot : List.of("", "/1/zakljuci", "/1/predlog", "/1/srecanja", "/1/srecanja/1/dejanje",
                "/1/mize/1/naprava")) {
            mockMvc.perform(post("/api/v1/veceri" + pot)).andExpect(status().isUnauthorized());
        }
        mockMvc.perform(post("/api/v1/srecanja/1/brez-boja")).andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/v1/lige/1/nacin-tablic")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/lige/999999999/v-zivo")).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", Matchers.containsString("max-age=3")));
    }

    @Test
    void tekmeVZivoSoJavne() throws Exception {
        // neobstojec turnir: 404 (pot je javna), ne 401
        mockMvc.perform(get("/api/v1/turnirji/999999999/v-zivo")).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/turnirji/999999999/dvorana")).andExpect(status().isNotFound());
    }

    @Test
    @Transactional
    void gostDobiMizeDvoraneStraniMizePaNe() throws Exception {
        Turnir turnir = new Turnir();
        turnir.setIme("Turnir z dvorano");
        turnir.setDatumZacetka(LocalDate.now());
        turnir.setRaven(RavenTekmovanja.URADNO);
        turnir.setSteviloMiz(12);
        turnir.setIzklopljeneMize(List.of(10));
        Long id = turnirRepozitorij.saveAndFlush(turnir).getId();

        mockMvc.perform(get("/api/v1/turnirji/" + id + "/dvorana"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", Matchers.containsString("max-age=3")))
                .andExpect(content().json("{\"steviloMiz\":12,\"izklopljeneMize\":[10],\"zasedeneDrugje\":[]}",
                        JsonCompareMode.STRICT));
        mockMvc.perform(get("/api/v1/turnirji/" + id + "/mize")).andExpect(status().isUnauthorized());
    }
}
