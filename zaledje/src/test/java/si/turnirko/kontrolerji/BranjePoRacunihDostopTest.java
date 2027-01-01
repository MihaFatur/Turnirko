/* Branje listkov in zapisnikov skozi pravo varnostno verigo (V89).

   Branje je v preizkusu (samo-admin): ima ga admin in organizator, ki mu ga admin
   vklopi na racunu. Veriga tega ne ve - poti pusti vsakemu prijavljenemu oziroma
   organizatorju -, zato test nasteje VSE poti: gost ne pride do nobene, organizator
   brez vklopa tudi ne, z vklopom samo do svojih turnirjev in branj. Vadnica,
   meritve in vklop sam ostanejo adminovi. Nova pot v kontrolerjih branja, ki je ni
   v vsePoti, podre test (organizatorBrezVklopaNePrideDoNobenePoti). */
package si.turnirko.kontrolerji;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.method.HandlerMethod;

import si.turnirko.modeli.BranjeListka;
import si.turnirko.modeli.BranjeZapisnika;
import si.turnirko.modeli.Dogodek;
import si.turnirko.modeli.SlikaBranjaListka;
import si.turnirko.modeli.SodniskaPotrditev;
import si.turnirko.modeli.StanjeBranja;
import si.turnirko.modeli.StatusRacuna;
import si.turnirko.modeli.StatusTekme;
import si.turnirko.modeli.Tekma;
import si.turnirko.modeli.Turnir;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.Vloga;
import si.turnirko.repozitoriji.BranjeListkaRepozitorij;
import si.turnirko.repozitoriji.BranjeZapisnikaRepozitorij;
import si.turnirko.repozitoriji.SlikaBranjaListkaRepozitorij;
import si.turnirko.repozitoriji.UporabnikRepozitorij;
import si.turnirko.storitve.IntegracijskiTest;
import si.turnirko.storitve.OmejevalnikPoskusov;

@AutoConfigureMockMvc
class BranjePoRacunihDostopTest extends IntegracijskiTest {

    private static final String GESLO = "preizkusnoGeslo123";
    private static final String ADMIN = "admin-po-racunih@test.si";
    private static final String ZACETNIK = "org-brez-vklopa@test.si";
    private static final String BRALEC = "org-z-vklopom@test.si";
    private static final String NI_VKLOPLJENO = "za tvoj račun ni vklopljeno";
    /* stanje() pove le, ali je branje na voljo (preverjeno posebej); natisni() je tisk. */
    private static final Set<String> NISO_BRANJE = Set.of("stanje", "natisni");

    @Autowired MockMvc mockMvc;
    @Autowired UporabnikRepozitorij uporabnikRepozitorij;
    @Autowired BranjeListkaRepozitorij branjaListkov;
    @Autowired SlikaBranjaListkaRepozitorij slikeListkov;
    @Autowired BranjeZapisnikaRepozitorij branjaZapisnikov;
    @Autowired PasswordEncoder kodirnik;
    @Autowired OmejevalnikPoskusov omejevalnik;

    /* Turnir v teku z enim branjem listka, kot ga vidi njegov organizator. */
    private record Tekmovanje(Turnir turnir, Tekma tekma, BranjeListka branje, BranjeZapisnika zapisnik) {}

    private Uporabnik zacetnik;
    private Uporabnik bralec;
    private Tekmovanje zacetnikovo;
    private Tekmovanje bralcevo;

    @BeforeEach
    void pripravi() throws Exception {
        omejevalnik.pocistiVse();
        racun(ADMIN, Vloga.ADMIN);
        zacetnik = racun(ZACETNIK, Vloga.ORGANIZATOR);
        bralec = racun(BRALEC, Vloga.ORGANIZATOR);
        zacetnikovo = tekmovanje(zacetnik);
        bralcevo = tekmovanje(bralec);
        // vklop gre po isti poti kot v kartoteki racuna
        poslji(vklop(bralec, true), ADMIN)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.branjeListkov").value(true));
    }

    @Test
    void gostNePrideDoNobenePoti() throws Exception {
        for (Tekmovanje t : List.of(zacetnikovo, bralcevo)) {
            for (var zahteva : vsePoti(t)) {
                poslji(zahteva, null).andExpect(status().isUnauthorized());
            }
        }
        poslji(get("/api/v1/branje-listkov/stanje"), null).andExpect(status().isUnauthorized());
        poslji(get("/api/v1/zapisniki/branje/stanje"), null).andExpect(status().isUnauthorized());
    }

    @Test
    void organizatorBrezVklopaNePrideDoNobenePoti() throws Exception {
        Set<Method> preverjene = new HashSet<>();
        for (Tekmovanje t : List.of(zacetnikovo, bralcevo)) {
            for (var zahteva : vsePoti(t)) {
                Object pot = poslji(zahteva, ZACETNIK)
                        .andExpect(status().isForbidden())
                        .andExpect(jsonPath("$.detail").value(containsString(NI_VKLOPLJENO)))
                        .andReturn().getHandler();
                preverjene.add(((HandlerMethod) pot).getMethod());
            }
        }
        for (Class<?> kontroler : List.of(BranjeListkovKontroler.class, BranjeZapisnikovKontroler.class)) {
            for (Method pot : kontroler.getDeclaredMethods()) {
                if (AnnotatedElementUtils.hasAnnotation(pot, RequestMapping.class)
                        && !NISO_BRANJE.contains(pot.getName())) {
                    assertTrue(preverjene.contains(pot), "pot branja brez preverbe dostopa: " + pot);
                }
            }
        }
        for (String pot : List.of("/api/v1/branje-listkov/stanje", "/api/v1/zapisniki/branje/stanje")) {
            poslji(get(pot), ZACETNIK)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.omogoceno").value(false))
                    .andExpect(jsonPath("$.razlog").value(containsString(NI_VKLOPLJENO)));
        }
        assertEquals(StanjeBranja.PREBRANO, zacetnikovo.branje().getStanje());
    }

    @Test
    void organizatorZVklopomBereSamoSvoje() throws Exception {
        poslji(get("/api/v1/branje-listkov/stanje"), BRALEC).andExpect(jsonPath("$.omogoceno").value(true));
        poslji(get("/api/v1/zapisniki/branje/stanje"), BRALEC).andExpect(jsonPath("$.omogoceno").value(true));

        // tuj turnir: zavrnitev zaradi lastnistva, ne zaradi vklopa
        for (var zahteva : potiListkov(zacetnikovo)) {
            poslji(zahteva, BRALEC)
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.detail").value(containsString("Nimate pravice")));
        }
        for (var zahteva : potiEnegaZapisnika(zacetnikovo)) {
            poslji(zahteva, BRALEC).andExpect(status().isNotFound());
        }

        // svoj turnir: od seznama do sodnikov, ki slikajo listke
        String pot = "/api/v1/turnirji/" + bralcevo.turnir().getId();
        String branje = "/api/v1/branja-listkov/" + bralcevo.branje().getId();
        poslji(get(pot + "/branja-listkov"), BRALEC)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.branja.length()").value(1));
        poslji(get(branje + "/slika"), BRALEC).andExpect(status().isOk());
        poslji(multipart(pot + "/branja-listkov").file(slika()), BRALEC).andExpect(status().isCreated());
        poslji(put(pot + "/sodniki-listki").contentType(MediaType.APPLICATION_JSON)
                .content("{\"nacin\":\"PREDPREGLED\"}"), BRALEC).andExpect(status().isOk());
        assertEquals(SodniskaPotrditev.PREDPREGLED, bralcevo.turnir().getSodnikiListki());
        poslji(post(branje + "/zavrzi"), BRALEC).andExpect(status().isNoContent());
        poslji(get("/api/v1/branja-zapisnikov"), BRALEC)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void vadnicaMeritveInMrezeOstanejoAdminove() throws Exception {
        for (String pot : List.of("/api/v1/vadnice", "/api/v1/branje-listkov/meritev",
                "/api/v1/branje-listkov/nabor", "/api/v1/branje-listkov/mreze")) {
            poslji(get(pot), BRALEC).andExpect(status().isForbidden());
            poslji(get(pot), ADMIN).andExpect(status().isOk());
        }
    }

    @Test
    void vklopiInIzklopiSamoAdmin() throws Exception {
        poslji(vklop(zacetnik, true), null).andExpect(status().isUnauthorized());
        poslji(vklop(zacetnik, true), ZACETNIK).andExpect(status().isForbidden());
        poslji(vklop(zacetnik, true), BRALEC).andExpect(status().isForbidden());
        assertFalse(zacetnik.isBranjeListkov());

        poslji(vklop(bralec, false), ADMIN)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.branjeListkov").value(false));
        poslji(get("/api/v1/branje-listkov/stanje"), BRALEC).andExpect(jsonPath("$.omogoceno").value(false));
        for (var zahteva : vsePoti(bralcevo)) {
            poslji(zahteva, BRALEC).andExpect(status().isForbidden());
        }
    }

    // ---------- Poti ----------

    private static List<AbstractMockHttpServletRequestBuilder<?>> vsePoti(Tekmovanje t) throws IOException {
        var vse = new java.util.ArrayList<>(potiListkov(t));
        vse.add(get("/api/v1/branja-zapisnikov"));
        vse.add(multipart("/api/v1/branja-zapisnikov").file(slika()));
        vse.addAll(potiEnegaZapisnika(t));
        return vse;
    }

    private static List<AbstractMockHttpServletRequestBuilder<?>> potiListkov(Tekmovanje t) throws IOException {
        String turnir = "/api/v1/turnirji/" + t.turnir().getId();
        String branje = "/api/v1/branja-listkov/" + t.branje().getId();
        return List.of(
                get(turnir + "/branja-listkov"),
                multipart(turnir + "/branja-listkov").file(slika()),
                put(turnir + "/sodniki-listki").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nacin\":\"VELJA_TAKOJ\"}"),
                get(branje + "/slika"),
                get(branje + "/poravnana"),
                post(branje + "/potrdi").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"izid\":{\"dobljeniNizi1\":3,\"dobljeniNizi2\":0}}"),
                post(branje + "/zavrzi"),
                post(branje + "/znova"),
                get("/api/v1/tekme/" + t.tekma().getId() + "/listek"));
    }

    private static List<AbstractMockHttpServletRequestBuilder<?>> potiEnegaZapisnika(Tekmovanje t) {
        String branje = "/api/v1/branja-zapisnikov/" + t.zapisnik().getId();
        return List.of(
                get(branje),
                get(branje + "/slika"),
                get(branje + "/poravnana"),
                post(branje + "/potrdi").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tekme\":[],\"prepisi\":false}"),
                post(branje + "/zavrzi"),
                post(branje + "/znova"));
    }

    private static AbstractMockHttpServletRequestBuilder<?> vklop(Uporabnik u, boolean vrednost) {
        return post("/api/v1/racuni/" + u.getId() + "/branje-listkov").param("vrednost", String.valueOf(vrednost));
    }

    // ---------- Pomozno ----------

    private ResultActions poslji(AbstractMockHttpServletRequestBuilder<?> zahteva, String racun) throws Exception {
        return mockMvc.perform(racun == null ? zahteva : zahteva.header("Authorization", basic(racun)));
    }

    private Tekmovanje tekmovanje(Uporabnik organizator) {
        Dogodek dogodek = pripraviDogodek(4);
        zrebStoritev.izvediZreb(dogodek.getId());
        Turnir turnir = dogodek.getTurnir();
        turnir.setUstvaril(organizator);
        turnirRepozitorij.save(turnir);
        Tekma tekma = tekmeDogodka(dogodek.getId()).stream()
                .filter(t -> t.getStatus() == StatusTekme.PRIPRAVLJENA).findFirst().orElseThrow();
        BranjeListka b = new BranjeListka(turnir, organizator, LocalDateTime.now());
        b.setStanje(StanjeBranja.PREBRANO);
        b.setTekma(tekma);
        branjaListkov.save(b);
        slikeListkov.save(new SlikaBranjaListka(b.getId(), new byte[] {(byte) 0xFF, (byte) 0xD8, 1}, 800, 600));
        BranjeZapisnika z = branjaZapisnikov.save(new BranjeZapisnika(organizator, false, LocalDateTime.now()));
        return new Tekmovanje(turnir, tekma, b, z);
    }

    private static MockMultipartFile slika() throws IOException {
        ByteArrayOutputStream izhod = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(800, 600, BufferedImage.TYPE_INT_RGB), "jpeg", izhod);
        return new MockMultipartFile("slika", "listek.jpg", "image/jpeg", izhod.toByteArray());
    }

    private Uporabnik racun(String prijavnoIme, Vloga vloga) {
        Uporabnik u = new Uporabnik(prijavnoIme, kodirnik.encode(GESLO), vloga);
        u.setStatus(StatusRacuna.POTRJEN);
        u.setEmailPotrjenOb(LocalDateTime.now());
        return uporabnikRepozitorij.save(u);
    }

    private static String basic(String prijavnoIme) {
        return "Basic " + Base64.getEncoder()
                .encodeToString((prijavnoIme + ":" + GESLO).getBytes(StandardCharsets.UTF_8));
    }
}
