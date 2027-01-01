package si.turnirko.posta;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/* Uvodni video v e-posti ob potrditvi racuna organizatorja: povezava je v
   sporocilu sele, ko ima video oznako; prazna ali napacna oznaka ne naredi
   mrtve povezave. */
class UvodniVideoTest {

    private static final String PLOSCA = "https://turnirko.test/moj-profil";
    private static final String VIDEO = "https://www.youtube.com/watch?v=AbCdEfGhI_0";

    private static String naslov(String videi) {
        return UvodniVideo.naslovIz(new ByteArrayInputStream(
                ("{\"navodilo\":\"\",\"videi\":[" + videi + "]}").getBytes(StandardCharsets.UTF_8)));
    }

    private static String video(int stevilka, String oznaka) {
        return "{\"stevilka\":" + stevilka + ",\"naslov\":\"Uvod\",\"youtubeId\":\"" + oznaka + "\"}";
    }

    @Test
    void naslovJeSamoZaObjavljenUvod() {
        assertEquals(VIDEO, naslov(video(1, "xxxxxxxxxxx") + "," + video(0, "AbCdEfGhI_0")));
        assertNull(naslov(video(0, "")), "prazna oznaka");
        assertNull(naslov(video(0, "https://youtu.be/AbCdEfGhI_0")), "cel naslov ni oznaka");
        assertNull(naslov(video(3, "AbCdEfGhI_0")), "kratek video ni uvod");
        assertNull(naslov("{\"stevilka\":0}"), "brez polja");
        assertNull(naslov(""), "brez videov");
    }

    /* Datoteko med vire prenese gradnja (pom.xml). Ce bi izostala, bi sporocila
       tiho hodila brez videa. */
    @Test
    void seznamVideovJeMedViriAplikacije() throws IOException {
        try (InputStream vhod = UvodniVideo.class.getResourceAsStream(UvodniVideo.VIR)) {
            assertNotNull(vhod, "v aplikaciji ni " + UvodniVideo.VIR);
            JsonNode videi = JsonMapper.builder().build().readTree(vhod).path("videi");
            assertEquals(13, videi.size());
            assertEquals(0, videi.get(0).path("stevilka").asInt(-1));
            assertTrue(videi.get(0).has("youtubeId"), "polje, iz katerega bere UvodniVideo");
        }
    }

    @Test
    void sporociloOmeniVideoSamoKoJeObjavljen() {
        SporocilaPoste.Besedilo brez = SporocilaPoste.organizatorPotrjen(PLOSCA, null);
        assertTrue(brez.telo().contains("\n\n    " + PLOSCA + "\n\n"), brez.telo());
        assertFalse(brez.telo().contains("video"), brez.telo());
        assertFalse(brez.telo().contains("youtu"), brez.telo());
        assertFalse(brez.telo().contains("null"), brez.telo());

        SporocilaPoste.Besedilo z = SporocilaPoste.organizatorPotrjen(PLOSCA, VIDEO);
        assertEquals(brez.zadeva(), z.zadeva());
        assertTrue(z.telo().contains("\n\n    " + PLOSCA + "\n\n"), z.telo());
        assertTrue(z.telo().contains("uvodni video:\n\n    " + VIDEO + "\n\n"), z.telo());
    }
}
