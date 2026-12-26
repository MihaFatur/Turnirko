/* Dogodki Stupe, ki jih samodejni uvoz ne sme uvoziti kot celoto, ker tekmovanje
   ze zivi v Turnirku (zapis v resources/uvoz/stupa-samodejno.json):

   - LIGE: razpored, ekipe in termine je liga dobila v Turnirku, Stupa pa ima
     zapisnike. Uvoz bi ustvaril drugo ligo z istimi srecanji, zato se prenesejo
     samo izidi (IzidiLigeStoritev).
   - NE UVAZAJ: turnirji, ki so se odigrali v Turnirku, preden je obstajala
     povezava ob prenosu zreba (stupa_turnir, V85). Kar ima povezavo, uvoz zavrne
     sam in v ta zapis ne sodi.

   Id lige je id iz baze, zato gre zraven tudi njeno ime: kadar se ne ujemata
   (druga baza, izbrisana liga), se ne prenese nic. */
package si.turnirko.uvoz.stupa;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

record VodenoVTurnirku(List<Liga> lige, Map<Long, String> neUvazaj) {

    /* dogodek: id pri Stupi; liga: id v Turnirku; ekipe: kljuc imena pri Stupi ->
       kljuc imena v Turnirku, samo kjer se poimenovanji razlikujeta. */
    record Liga(long dogodek, long liga, String ime, Map<String, String> ekipe) {

        /* Kljuc ekipe Turnirka za ime, kot ga pise Stupa. */
        String kljucEkipe(String imePriStupi) {
            String kljuc = kljuc(imePriStupi);
            return ekipe.getOrDefault(kljuc, kljuc);
        }
    }

    Optional<Liga> liga(long idDogodka) {
        return lige.stream().filter(l -> l.dogodek() == idDogodka).findFirst();
    }

    /* Ime ekipe brez sumnikov, velikosti crk in locil: "NTK Krka Novo mesto" in
       "NTK Krka Novo Mesto" sta ista ekipa. */
    static String kljuc(String ime) {
        return Normalizer.normalize(ime == null ? "" : ime, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .replace("đ", "d")
                .replaceAll("[^a-z0-9]+", " ")
                .trim();
    }

    /* Zapis iz aplikacije; prebere se ob zagonu. */
    static VodenoVTurnirku privzeto() {
        return beri(VodenoVTurnirku.class.getResourceAsStream("/uvoz/stupa-samodejno.json"));
    }

    static VodenoVTurnirku beri(InputStream vir) {
        try (vir) {
            JsonNode koren = new ObjectMapper().readTree(vir);
            List<Liga> lige = new ArrayList<>();
            for (JsonNode l : koren.path("lige")) {
                Map<String, String> ekipe = new HashMap<>();
                l.path("ekipe").properties().forEach(e -> ekipe.put(kljuc(e.getKey()), kljuc(e.getValue().asText())));
                lige.add(new Liga(obvezno(l, "dogodek").asLong(), obvezno(l, "liga").asLong(),
                        obvezno(l, "ime").asText(), Map.copyOf(ekipe)));
            }
            Map<Long, String> neUvazaj = new HashMap<>();
            for (JsonNode d : koren.path("neUvazaj")) {
                neUvazaj.put(obvezno(d, "dogodek").asLong(), obvezno(d, "razlog").asText());
            }
            return new VodenoVTurnirku(List.copyOf(lige), Map.copyOf(neUvazaj));
        } catch (IOException e) {
            throw new UncheckedIOException("Zapisa stupa-samodejno.json ni mogoce prebrati", e);
        }
    }

    /* Nepopoln zapis ustavi zagon: vrstica brez lige bi tiho pomenila, da se
       izidi ne prenasajo. */
    private static JsonNode obvezno(JsonNode n, String polje) {
        if (!n.hasNonNull(polje)) {
            throw new IllegalStateException("stupa-samodejno.json: zapis nima polja '" + polje + "': " + n);
        }
        return n.get(polje);
    }
}
