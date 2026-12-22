/* Ob katerem dogodku Stupe se turnir vodi; dokler povezave ni, kandidati zanjo. */
package si.turnirko.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record PovezavaStupeDto(
        Long idDogodkaStupe,
        String imeStupe,
        LocalDateTime prenesenoOb,
        List<Kandidat> kandidati
) {

    /* zaseden: turnir v Turnirku, ki ta dogodek ze ima (uvozen ali voden). */
    public record Kandidat(long id, String ime, LocalDate zacetek, LocalDate konec, boolean objavljen,
                           boolean predlagan, Long zaseden) {}
}
