/* Vnos postave srecanja: igralci na mestih obeh strani in par za dvojice.

   Par se poda na enega od dveh nacinov:
   - z oznako vDvojici pri mestih (par sestavljata igralca s posamicnih mest),
   - s parDomaci in parGost (V91): dva igralca iz kadra, ki nista nujno v posamicnih
     tekmah. Oznako vDvojici tedaj doloci streznik: dobi jo, kdor je tudi na mestu.
   Streznik preveri, da so mesta skladna s formatom, igralci iz kadra in par pravilne
   velikosti. */
package si.turnirko.dto;

import java.util.List;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import si.turnirko.modeli.StranEkipe;

public record PostavaVnos(
        @NotNull List<MestoVnos> mesta,
        List<Long> parDomaci,
        List<Long> parGost
) {

    public PostavaVnos(List<MestoVnos> mesta) {
        this(mesta, null, null);
    }

    public record MestoVnos(
            @NotNull(message = "stran je obvezna") StranEkipe stran,
            @NotBlank(message = "pozicija je obvezna") String pozicija,
            @NotNull(message = "igralec je obvezen") Long idIgralec,
            boolean vDvojici
    ) {}
}
