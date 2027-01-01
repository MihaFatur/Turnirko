/* Uvodni video za organizatorje, kot ga navede e-posta ob potrditvi racuna.

   Oznako videa vpise lastnik v vmesnik/src/pomoc/videi.json. Isto datoteko bere
   vmesnik, med vire zaledja pa pride ob gradnji (pom.xml, vlozi-videe). Dokler je
   oznaka prazna ali napacna, videa ni in sporocilo ga ne omeni: brez povezave je
   bolje kot z mrtvo. */
package si.turnirko.posta;

import java.io.IOException;
import java.io.InputStream;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

final class UvodniVideo {

    static final String VIR = "/pomoc/videi.json";

    private static final Logger dnevnik = LoggerFactory.getLogger(UvodniVideo.class);
    private static final int STEVILKA = 0;
    private static final Pattern OZNAKA = Pattern.compile("[A-Za-z0-9_-]{11}");
    private static final String NASLOV = preberi();

    private UvodniVideo() {}

    /* Naslov videa na YouTubu; null, dokler video ni objavljen. */
    static String naslov() {
        return NASLOV;
    }

    /* Zaradi videa posiljanje poste ne sme pasti: brez podatkov gre sporocilo brez njega. */
    private static String preberi() {
        try (InputStream vhod = UvodniVideo.class.getResourceAsStream(VIR)) {
            if (vhod == null) {
                throw new IOException("datoteke ni");
            }
            return naslovIz(vhod);
        } catch (IOException | JacksonException e) {
            dnevnik.warn("Podatkov o videih {} ni mogoce prebrati: {}", VIR, e.getMessage());
            return null;
        }
    }

    static String naslovIz(InputStream vhod) {
        for (JsonNode video : JsonMapper.builder().build().readTree(vhod).path("videi")) {
            String oznaka = video.path("youtubeId").asString("");
            if (video.path("stevilka").asInt(-1) == STEVILKA && OZNAKA.matcher(oznaka).matches()) {
                return "https://www.youtube.com/watch?v=" + oznaka;
            }
        }
        return null;
    }
}
