/* Naprave na mizah (digitalno vodenje, V81; NapraveStoritev).

   Poti /api/v1/naprava/* so edine poleg sodniskih (S2), kjer gost sme pisati
   (izjema od »gost sme samo GET«, PRODUCT.md): pravico da koda povezave, ki jo
   organizator pokaze kot QR, nato zeton naprave. Zeton gre vedno v telesu zahteve,
   nikoli v naslovu. Kodo in odklop naprave zahteva organizator (pot pod /mize/**,
   VarnostneNastavitve). Tekme v zivo in mize dvorane so javne. */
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
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

import si.turnirko.dto.NapravaDto;
import si.turnirko.dto.NapravaVnosi;
import si.turnirko.storitve.NapraveLigeStoritev;
import si.turnirko.storitve.NapraveStoritev;
import si.turnirko.storitve.PredpomnilnikBranja;

@RestController
public class NapraveKontroler {

    private static final Duration V_ZIVO_VELJA = Duration.ofSeconds(2);

    private final NapraveStoritev storitev;
    private final NapraveLigeStoritev liga;
    private final PredpomnilnikBranja predpomnilnik;

    public NapraveKontroler(NapraveStoritev storitev, NapraveLigeStoritev liga,
                            PredpomnilnikBranja predpomnilnik) {
        this.storitev = storitev;
        this.liga = liga;
        this.predpomnilnik = predpomnilnik;
    }

    // ---------- organizator ----------

    @PostMapping("/api/v1/turnirji/{id}/mize/{miza}/naprava")
    public ResponseEntity<NapravaDto.Koda> koda(@PathVariable Long id, @PathVariable int miza) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(storitev.novaKoda(id, miza));
    }

    @DeleteMapping("/api/v1/turnirji/{id}/mize/{miza}/naprava")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void odklopi(@PathVariable Long id, @PathVariable int miza) {
        storitev.odklopi(id, miza);
    }

    /* Igralca ni niti po ponovnem klicu: organizator ga poklice se enkrat ali vpise
       tekmo brez boja (V84). */
    @PostMapping("/api/v1/turnirji/{id}/mize/{miza}/naprava/ni-prisel")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void niPrisel(@PathVariable Long id, @PathVariable int miza,
                         @Valid @RequestBody NapravaVnosi.NiPrisel vnos) {
        storitev.niPrisel(id, miza, vnos);
    }

    // ---------- naprava ----------

    @PostMapping("/api/v1/naprava/povezi")
    public ResponseEntity<NapravaDto.Povezana> povezi(@Valid @RequestBody NapravaVnosi.Povezi vnos,
                                                      HttpServletRequest zahteva) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(storitev.povezi(vnos, zahteva.getRemoteAddr()));
    }

    @PostMapping("/api/v1/naprava/stanje")
    public ResponseEntity<NapravaDto.Stanje> stanje(@Valid @RequestBody NapravaVnosi.Zeton vnos,
                                                    HttpServletRequest zahteva) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(storitev.stanje(vnos, zahteva.getRemoteAddr()));
    }

    @PostMapping("/api/v1/naprava/potek")
    public ResponseEntity<NapravaDto.Sprejeto> potek(@Valid @RequestBody NapravaVnosi.Potek vnos,
                                                     HttpServletRequest zahteva) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(storitev.potek(vnos, zahteva.getRemoteAddr()));
    }

    @PostMapping("/api/v1/naprava/konec")
    public ResponseEntity<NapravaDto.Stanje> konec(@Valid @RequestBody NapravaVnosi.Konec vnos,
                                                   HttpServletRequest zahteva) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(storitev.konec(vnos, zahteva.getRemoteAddr()));
    }

    /* Postava ekipnega srecanja (V82). */
    @PostMapping("/api/v1/naprava/postava")
    public ResponseEntity<NapravaDto.Stanje> postava(@Valid @RequestBody NapravaVnosi.Postava vnos,
                                                     HttpServletRequest zahteva) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(storitev.postava(vnos, zahteva.getRemoteAddr()));
    }

    // ---------- ligaski zapisnik (V91) ----------

    /* Postava ene ekipe; do razkritja je ne vrne noben odgovor. */
    @PostMapping("/api/v1/naprava/postava-ekipe")
    public ResponseEntity<NapravaDto.Stanje> postavaEkipe(@Valid @RequestBody NapravaVnosi.PostavaEkipe vnos,
                                                          HttpServletRequest zahteva) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(liga.postavaEkipe(vnos, zahteva.getRemoteAddr()));
    }

    @PostMapping("/api/v1/naprava/zapisnik/zacni")
    public ResponseEntity<NapravaDto.Stanje> zacniZapisnik(@Valid @RequestBody NapravaVnosi.ZacniZapisnik vnos,
                                                           HttpServletRequest zahteva) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(liga.zacni(vnos, zahteva.getRemoteAddr()));
    }

    @PostMapping("/api/v1/naprava/zapisnik")
    public ResponseEntity<NapravaDto.Sprejeto> zapisnik(@Valid @RequestBody NapravaVnosi.Zapisnik vnos,
                                                        HttpServletRequest zahteva) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(liga.shrani(vnos, zahteva.getRemoteAddr()));
    }

    @PostMapping("/api/v1/naprava/zapisnik/potrdi")
    public ResponseEntity<NapravaDto.Stanje> potrdiZapisnik(@Valid @RequestBody NapravaVnosi.PotrdiZapisnik vnos,
                                                            HttpServletRequest zahteva) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(liga.potrdi(vnos, zahteva.getRemoteAddr()));
    }

    @PostMapping("/api/v1/naprava/klic")
    public ResponseEntity<NapravaDto.Stanje> klic(@Valid @RequestBody NapravaVnosi.Klic vnos,
                                                  HttpServletRequest zahteva) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(liga.klic(vnos, zahteva.getRemoteAddr()));
    }

    // ---------- gledalci ----------

    /* Vsak gledalec vprasa na 5 s, odgovor pa je za vse isti in prebere vse tekme na
       mizah: racuna se zato najvec enkrat na V_ZIVO_VELJA za turnir. Klic je tu in ne v
       storitvi, da zadetek ne odpre transakcije. */
    @GetMapping("/api/v1/turnirji/{id}/v-zivo")
    public ResponseEntity<List<NapravaDto.VZivo>> vZivo(@PathVariable Long id) {
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(3, TimeUnit.SECONDS).cachePublic())
                .body(predpomnilnik.vrniKratko("v-zivo:" + id, V_ZIVO_VELJA, () -> storitev.vZivo(id)));
    }

    /* Mize dvorane ob tekmah v zivo. Pot namenoma ni pod /mize/**: tam jo
       VarnostneNastavitve zapre, gledalec pa ni prijavljen. */
    @GetMapping("/api/v1/turnirji/{id}/dvorana")
    public ResponseEntity<NapravaDto.Dvorana> dvorana(@PathVariable Long id) {
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(3, TimeUnit.SECONDS).cachePublic())
                .body(predpomnilnik.vrniKratko("dvorana:" + id, V_ZIVO_VELJA, () -> storitev.dvorana(id)));
    }
}
