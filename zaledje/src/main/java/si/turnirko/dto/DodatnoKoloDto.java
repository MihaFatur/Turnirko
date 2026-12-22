/* Kolo, dodano na konec razporeda (V86) - za okno »Termini kol«.

   Gledalcu ga ne kazemo: prazno kolo zanj ni del razporeda, kolo s srecanjem pa
   vidi iz srecanj samih. */
package si.turnirko.dto;

import java.time.LocalDateTime;

import si.turnirko.modeli.LigaDodatnoKolo;

public record DodatnoKoloDto(int kolo, LocalDateTime zacetek) {

    public static DodatnoKoloDto iz(LigaDodatnoKolo k) {
        return new DodatnoKoloDto(k.getKolo(), k.getZacetek());
    }
}
