/* Strezenje zgrajenega vmesnika skozi pravo varnostno verigo: kaj sme brskalnik
   shraniti in kaj dobi, kdor zahteva datoteko, ki je ni vec.

   Veriga je del testa namenoma: "no-store", zaradi katerega je gledalec ob vsakem
   odprtju strani znova prenesel ves vmesnik, doda Spring Security vsakemu odgovoru
   brez lastne glave. Vmesnik v testnem prevodu ni zgrajen, zato bere poskusno mapo
   (src/test/resources/vmesnik-poskus). */
package si.turnirko.nastavitve;

import static org.hamcrest.Matchers.allOf;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = "turnirko.vmesnik.mesto=classpath:/vmesnik-poskus/")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SpletniVmesnikTest {

    @Autowired MockMvc mockMvc;

    /* Ime nosi zgostitev vsebine, zato datoteke ni treba nikoli vec preverjati. */
    @Test
    void datotekeVmesnikaBrskalnikObdrziLetoDni() throws Exception {
        mockMvc.perform(get("/assets/index-AbC123.js"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", allOf(
                        containsString("max-age=31536000"),
                        containsString("public"),
                        containsString("immutable"),
                        not(containsString("no-store")))));
    }

    /* index.html mora ob novi objavi kazati na nove datoteke: sme se shraniti, a
       samo s preverbo. Isto velja za vsako pot enostranske aplikacije in sw.js. */
    @Test
    void stranInDatotekeSStalnimImenomSePreverijoVsakic() throws Exception {
        for (String pot : new String[] {"/index.html", "/racuni", "/sw.js"}) {
            mockMvc.perform(get(pot))
                    .andExpect(status().isOk())
                    .andExpect(header().string("Cache-Control", "no-cache"));
        }
    }

    /* Nespremenjena stran je 304 brez telesa. */
    @Test
    void nespremenjenaDatotekaSeNePrenesePonovno() throws Exception {
        String spremenjena = mockMvc.perform(get("/sw.js"))
                .andReturn().getResponse().getHeader("Last-Modified");
        mockMvc.perform(get("/sw.js").header("If-Modified-Since", spremenjena))
                .andExpect(status().isNotModified());
    }

    /* Po objavi stara datoteka izgine. HTML namesto skripta bi odprto stran
       pokvaril, shranjen za leto dni pa bi jo pustil pokvarjeno tudi po osvezitvi. */
    @Test
    void manjkajocaDatotekaVmesnikaJe404InNeStran() throws Exception {
        mockMvc.perform(get("/assets/index-Stara1.js"))
                .andExpect(status().isNotFound())
                .andExpect(header().string("Cache-Control", not(containsString("max-age=31536000"))));
    }

    /* Neznana pot v aplikaciji dobi index.html, neznana pot API-ja pa 404. */
    @Test
    void neznanaPotDobiStranApiPaNapako() throws Exception {
        mockMvc.perform(get("/nekaj/cesar/ni"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("<title>Poskus</title>")));
        mockMvc.perform(get("/api/v1/nekaj-cesar-ni")).andExpect(status().isNotFound());
    }
}
