/* Veljavna ponudba po izteku preizkusa Premium (PonudbaPoPreizkusuStoritev): koda iz
   e-poste, odstotek na prvo placilo in rok. Rok je ura po slovenskem casu - ponudba
   traja 24 ur, zato sam datum (kot pri obdobju narocnine) ne zadosca. */
package si.turnirko.dto;

import java.time.LocalDateTime;

public record PonudbaPremiumDto(String koda, int odstotek, LocalDateTime veljaDo) {}
