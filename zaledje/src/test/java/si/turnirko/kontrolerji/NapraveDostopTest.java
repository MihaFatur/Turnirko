/* Poti naprav na mizah (V81) skozi pravo varnostno verigo.

   Naprava ni prijavljena: POST na /naprava/{povezi,stanje,potek,konec} je odprt, pravico
   da koda oz. zeton v telesu (NapraveStoritev). Druge metode in poti pod /naprava so
   zaprte. Kodo naprave zahteva samo organizator (pot pod /mize/**). Tekme v zivo so javne.
   Test ne pise v bazo (neveljavni zetoni, neobstojec turnir). */
package si.turnirko.kontrolerji;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class NapraveDostopTest {

    @Autowired MockMvc mockMvc;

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

    @Test
    void tekmeVZivoSoJavne() throws Exception {
        // neobstojec turnir: 404 (pot je javna), ne 401
        mockMvc.perform(get("/api/v1/turnirji/999999999/v-zivo")).andExpect(status().isNotFound());
    }
}
