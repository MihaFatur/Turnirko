/* Nadgradnja ze prijavljenega racuna na placljiv paket (POST /api/v1/placila/nadgradnja). */
package si.turnirko.dto;

import jakarta.validation.constraints.NotNull;

import si.turnirko.modeli.CiklusPlacila;
import si.turnirko.modeli.Paket;

public record NadgradnjaVnos(
        @NotNull(message = "paket je obvezen") Paket paket,
        CiklusPlacila ciklus,
        /* Koda ponudbe po preizkusu Premium, s katero je stran pokazala znizano ceno
           (PonudbaPoPreizkusuStoritev); null = stran je pokazala redno ceno. */
        String koda
) {

    /* Nakup po redni ceni. */
    public NadgradnjaVnos(Paket paket, CiklusPlacila ciklus) {
        this(paket, ciklus, null);
    }
}
