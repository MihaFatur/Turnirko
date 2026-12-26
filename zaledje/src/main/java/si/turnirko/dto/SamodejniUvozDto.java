/* Stanje samodejnega uvoza iz Stupe za stran /uvoz (samo admin). */
package si.turnirko.dto;

import java.time.LocalDateTime;

public record SamodejniUvozDto(
        /* ali urnik tece (turnirko.stupa.samodejno.vklop); rocni zagon dela vedno */
        boolean vklopljen,
        /* naslednji zagon po urniku; null, ce je izklopljen */
        LocalDateTime naslednji,
        boolean tece,
        /* zadnje porocilo, tudi poskusno; null, ce ga se ni */
        PorociloSamodejnegaUvozaDto zadnji
) {}
