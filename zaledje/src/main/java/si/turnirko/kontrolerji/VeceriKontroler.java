/* Ligaski veceri (V91; LigaskiVecerStoritev): organizator vodi lige s tablicami. Vse poti
   pod /veceri, tudi branje, so samo za organizatorje (VarnostneNastavitve) - v pregledu so
   klici ekip in stanje tablic. Srecanja lige v zivo so javna. */
package si.turnirko.kontrolerji;

import java.time.Duration;
import java.util.List;
import java.util.concurrent.TimeUnit;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

import si.turnirko.dto.NapravaDto;
import si.turnirko.dto.VecerDto;
import si.turnirko.dto.VecerVnosi;
import si.turnirko.storitve.LigaskiVecerStoritev;
import si.turnirko.storitve.PredpomnilnikBranja;

@RestController
public class VeceriKontroler {

    private static final Duration V_ZIVO_VELJA = Duration.ofSeconds(2);

    private final LigaskiVecerStoritev storitev;
    private final PredpomnilnikBranja predpomnilnik;

    public VeceriKontroler(LigaskiVecerStoritev storitev, PredpomnilnikBranja predpomnilnik) {
        this.storitev = storitev;
        this.predpomnilnik = predpomnilnik;
    }

    @GetMapping("/api/v1/veceri")
    public List<VecerDto.Povzetek> seznam() {
        return storitev.seznam();
    }

    @PostMapping("/api/v1/veceri")
    public VecerDto odpri(@Valid @RequestBody VecerVnosi.Nov vnos) {
        return storitev.vecer(storitev.odpri(vnos));
    }

    @GetMapping("/api/v1/veceri/{id}")
    public VecerDto vecer(@PathVariable Long id) {
        return storitev.vecer(id);
    }

    @PutMapping("/api/v1/veceri/{id}")
    public VecerDto uredi(@PathVariable Long id, @Valid @RequestBody VecerVnosi.Uredi vnos) {
        storitev.uredi(id, vnos);
        return storitev.vecer(id);
    }

    @DeleteMapping("/api/v1/veceri/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void izbrisi(@PathVariable Long id) {
        storitev.izbrisi(id);
    }

    @PostMapping("/api/v1/veceri/{id}/zakljuci")
    public VecerDto zakljuci(@PathVariable Long id) {
        storitev.zakljuci(id);
        return storitev.vecer(id);
    }

    @PostMapping("/api/v1/veceri/{id}/predlog")
    public VecerDto predlagaj(@PathVariable Long id) {
        storitev.predlagaj(id);
        return storitev.vecer(id);
    }

    @GetMapping("/api/v1/veceri/{id}/kandidati")
    public List<VecerDto.Kandidat> kandidati(@PathVariable Long id, @RequestParam(required = false) String q) {
        return storitev.kandidati(id, q);
    }

    @PostMapping("/api/v1/veceri/{id}/srecanja")
    public VecerDto dodaj(@PathVariable Long id, @Valid @RequestBody VecerVnosi.Dodaj vnos) {
        storitev.dodaj(id, vnos.idjiSrecanj());
        return storitev.vecer(id);
    }

    @GetMapping("/api/v1/veceri/{id}/srecanja/{idSrecanja}")
    public VecerDto.Podrobno srecanje(@PathVariable Long id, @PathVariable Long idSrecanja) {
        return storitev.srecanje(id, idSrecanja);
    }

    @PutMapping("/api/v1/veceri/{id}/srecanja/{idSrecanja}")
    public VecerDto premakni(@PathVariable Long id, @PathVariable Long idSrecanja,
                             @Valid @RequestBody VecerVnosi.Mesto vnos) {
        storitev.premakni(id, idSrecanja, vnos);
        return storitev.vecer(id);
    }

    @DeleteMapping("/api/v1/veceri/{id}/srecanja/{idSrecanja}")
    public VecerDto odstrani(@PathVariable Long id, @PathVariable Long idSrecanja) {
        storitev.odstrani(id, idSrecanja);
        return storitev.vecer(id);
    }

    @PostMapping("/api/v1/veceri/{id}/srecanja/{idSrecanja}/dejanje")
    public VecerDto.Podrobno dejanje(@PathVariable Long id, @PathVariable Long idSrecanja,
                                     @Valid @RequestBody VecerVnosi.Dejanje vnos) {
        storitev.dejanje(id, idSrecanja, vnos);
        return storitev.srecanje(id, idSrecanja);
    }

    @PostMapping("/api/v1/veceri/{id}/mize/{miza}/naprava")
    public ResponseEntity<NapravaDto.Koda> koda(@PathVariable Long id, @PathVariable int miza) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(storitev.novaKoda(id, miza));
    }

    @DeleteMapping("/api/v1/veceri/{id}/mize/{miza}/naprava")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void odklopi(@PathVariable Long id, @PathVariable int miza) {
        storitev.odklopi(id, miza);
    }

    /* Srecanja lige, ki se zdaj igrajo na tablicah (javno; kot NapraveKontroler.vZivo). */
    @GetMapping("/api/v1/lige/{id}/v-zivo")
    public ResponseEntity<List<VecerDto.VZivoLige>> vZivo(@PathVariable Long id) {
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(3, TimeUnit.SECONDS).cachePublic())
                .body(predpomnilnik.vrniKratko("v-zivo-lige:" + id, V_ZIVO_VELJA, () -> storitev.vZivo(id)));
    }
}
