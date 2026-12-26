/* Datoteke samodejnega uvoza ob posnetkih Stupe (turnirko.uvoz.posnetki): zadnje porocilo,
   sled neopravljenega preracuna in pospravljanje posnetkov, ki jih nihce vec ne potrebuje.

   Porocilo je datoteka in ne tabela: je opis zadnjega zagona, ne podatek o tekmovanju -
   kaj je bilo kdaj uvozeno, hrani dnevnik uvozov (uvoz_zagon). */
package si.turnirko.uvoz.stupa;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.stream.Stream;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import si.turnirko.dto.PorociloSamodejnegaUvozaDto;
import si.turnirko.izjeme.DomenskaIzjema;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

final class PosnetkiSamodejnega {

    private static final Logger dnevnik = LoggerFactory.getLogger(PosnetkiSamodejnega.class);
    private static final String POROCILO = "samodejno-porocilo.json";
    private static final String POROCILO_POSKUSA = "samodejno-poskus.json";
    private static final String PRERACUN = "samodejno-preracun.txt";
    private static final String ODTISI = "samodejno-odtisi.json";

    private final Path mapa;
    private final JsonMapper json = JsonMapper.builder().build();

    PosnetkiSamodejnega(Path mapa) {
        this.mapa = mapa;
    }

    // ---------- Porocilo ----------

    Optional<PorociloSamodejnegaUvozaDto> porocilo(boolean poskus) {
        Path pot = mapa.resolve(poskus ? POROCILO_POSKUSA : POROCILO);
        if (!Files.isRegularFile(pot)) {
            return Optional.empty();
        }
        try {
            return Optional.of(json.readValue(Files.readString(pot, StandardCharsets.UTF_8),
                    PorociloSamodejnegaUvozaDto.class));
        } catch (IOException | JacksonException e) {
            dnevnik.warn("Porocila samodejnega uvoza {} ni mogoce prebrati: {}", pot, e.getMessage());
            return Optional.empty();
        }
    }

    void shrani(PorociloSamodejnegaUvozaDto porocilo) {
        zapisi(porocilo.poskus() ? POROCILO_POSKUSA : POROCILO, json.writeValueAsString(porocilo));
    }

    // ---------- Odtisi izidov uvozenih turnirjev ----------

    /* Dogodek Stupe -> odtis izidov ob zadnjem pregledu (SamodejniTurnirjiStoritev). */
    Map<String, String> odtisi() {
        Path pot = mapa.resolve(ODTISI);
        Map<String, String> r = new TreeMap<>();
        if (Files.isRegularFile(pot)) {
            try {
                json.readTree(Files.readString(pot, StandardCharsets.UTF_8)).properties()
                        .forEach(e -> r.put(e.getKey(), e.getValue().asString()));
            } catch (IOException | JacksonException e) {
                dnevnik.warn("Odtisov izidov {} ni mogoce prebrati: {}", pot, e.getMessage());
            }
        }
        return r;
    }

    void shraniOdtis(long idDogodka, String odtis) {
        Map<String, String> vsi = odtisi();
        vsi.put(String.valueOf(idDogodka), odtis);
        zapisi(ODTISI, json.writeValueAsString(vsi));
    }

    // ---------- Neopravljen preracun ----------

    /* Dan, od katerega je treba rating preracunati, zapisan PRED vpisom izidov: ce se
       streznik ustavi med vpisom in preracunom, bi bile tekme sicer obracunane v napacnem
       vrstnem redu in nihce ne bi vedel, da preracun manjka. Zato je zapis pogoj za vpis:
       ce ne uspe, ustavi klicatelja. */
    Optional<LocalDate> preracunOd() {
        Path pot = mapa.resolve(PRERACUN);
        try {
            return Files.isRegularFile(pot)
                    ? Optional.of(LocalDate.parse(Files.readString(pot, StandardCharsets.UTF_8).trim()))
                    : Optional.empty();
        } catch (IOException | java.time.DateTimeException e) {
            dnevnik.warn("Sledi preracuna {} ni mogoce prebrati: {}", pot, e.getMessage());
            return Optional.empty();
        }
    }

    void zapomniPreracun(LocalDate dan) {
        if (preracunOd().map(prej -> dan.isBefore(prej)).orElse(true) && !zapisi(PRERACUN, dan.toString())) {
            throw new DomenskaIzjema("v mapo posnetkov ni mogoče pisati, zato bi preračun ratinga lahko izostal");
        }
    }

    void preracunOpravljen() {
        try {
            Files.deleteIfExists(mapa.resolve(PRERACUN));
        } catch (IOException e) {
            dnevnik.warn("Sledi preracuna ni mogoce pobrisati: {}", e.getMessage());
        }
    }

    /* Najprej v zacasno datoteko: prekinjen zapis ne sme pustiti pol porocila. */
    private boolean zapisi(String ime, String vsebina) {
        try {
            Files.createDirectories(mapa);
            Path zacasna = mapa.resolve(ime + ".tmp");
            Files.writeString(zacasna, vsebina, StandardCharsets.UTF_8);
            Files.move(zacasna, mapa.resolve(ime), StandardCopyOption.REPLACE_EXISTING);
            return true;
        } catch (IOException e) {
            dnevnik.error("Datoteke samodejnega uvoza {} ni mogoce zapisati v {}", ime, mapa, e);
            return false;
        }
    }

    // ---------- Pospravljanje ----------

    /* Posnetek lige ima nekaj MB in nastane vsak teden znova; za iskanje napake zadoscata
       zadnja dva. Posnetki turnirjev ostanejo - uvozen turnir se z njimi primerja. */
    void obdrziZadnja(long idDogodka, int koliko) {
        if (!Files.isDirectory(mapa)) {
            return;
        }
        List<Path> posnetki;
        try (Stream<Path> vsebina = Files.list(mapa)) {
            posnetki = vsebina.filter(Files::isDirectory)
                    .filter(m -> m.getFileName().toString().matches(idDogodka + "-\\d{8}-\\d{6}"))
                    .sorted(Comparator.comparing((Path m) -> m.getFileName().toString()).reversed())
                    .toList();
        } catch (IOException e) {
            dnevnik.warn("Posnetkov dogodka {} ni mogoce prebrati: {}", idDogodka, e.getMessage());
            return;
        }
        posnetki.stream().skip(koliko).forEach(PosnetkiSamodejnega::pobrisi);
    }

    /* Pobrise mapo enega posnetka (samo datoteke, posnetek podmap nima). */
    static void pobrisi(Path posnetek) {
        if (!Files.isDirectory(posnetek)) {
            return;
        }
        try (Stream<Path> vsebina = Files.list(posnetek)) {
            for (Path p : vsebina.toList()) {
                Files.deleteIfExists(p);
            }
            Files.deleteIfExists(posnetek);
        } catch (IOException e) {
            dnevnik.warn("Posnetka {} ni mogoce pobrisati: {}", posnetek, e.getMessage());
        }
    }
}
