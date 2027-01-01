/* Registracija, ki jo oseba popravlja (»Napačen naslov? Popravi« na koraku s
   kodo): naslov, na katerega koda ne pride, in geslo te registracije kot dokaz,
   da jo zamenja ista oseba. Brez pravega gesla se stari racun ne izbrise. */
package si.turnirko.dto;

import jakarta.validation.constraints.Size;

public record PrejsnjaRegistracija(
        @Size(max = 120, message = "prejsnja e-posta je predolga") String email,
        @Size(max = 100, message = "prejsnje geslo je predolgo") String geslo
) {
}
