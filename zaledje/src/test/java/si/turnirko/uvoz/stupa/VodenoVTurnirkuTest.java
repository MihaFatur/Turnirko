/* Zapis lig, ki se vodijo v Turnirku (resources/uvoz/stupa-samodejno.json). */
package si.turnirko.uvoz.stupa;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;

import org.junit.jupiter.api.Test;

class VodenoVTurnirkuTest {

    /* Zapis v aplikaciji se bere ob zagonu: pokvarjen bi jo ustavil sele na strezniku. */
    @Test
    void zapisAplikacijeJeBerljivInBrezPodvojenih() {
        VodenoVTurnirku v = VodenoVTurnirku.privzeto();
        assertTrue(v.lige().size() >= 5);
        assertEquals(v.lige().size(), new HashSet<>(v.lige().stream().map(VodenoVTurnirku.Liga::dogodek).toList()).size());
        assertEquals(v.lige().size(), new HashSet<>(v.lige().stream().map(VodenoVTurnirku.Liga::liga).toList()).size());
        assertTrue(v.lige().stream().noneMatch(l -> v.neUvazaj().containsKey(l.dogodek())));
    }

    @Test
    void imeEkipeSePrimerjaBrezLocilInZDrugimImenom() {
        VodenoVTurnirku.Liga l = beri("{\"lige\":[{\"dogodek\":1,\"liga\":2,\"ime\":\"Liga\","
                + "\"ekipe\":{\"NTK Staro Ime\":\"NTK Novo Ime\"}}]}").liga(1).orElseThrow();
        assertEquals(VodenoVTurnirku.kljuc("ntk novo ime"), l.kljucEkipe("NTK STARO-IME"));
        assertEquals(VodenoVTurnirku.kljuc("ŠD Čebelica"), l.kljucEkipe("SD  Cebelica"));
    }

    @Test
    void nepopolnaVrsticaUstaviBranje() {
        assertThrows(IllegalStateException.class, () -> beri("{\"lige\":[{\"dogodek\":1,\"ime\":\"Liga\"}]}"));
        assertThrows(IllegalStateException.class, () -> beri("{\"neUvazaj\":[{\"dogodek\":1}]}"));
    }

    private static VodenoVTurnirku beri(String json) {
        return VodenoVTurnirku.beri(new ByteArrayInputStream(json.getBytes(StandardCharsets.UTF_8)));
    }
}
