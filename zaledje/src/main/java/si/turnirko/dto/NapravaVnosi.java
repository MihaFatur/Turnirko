/* Zahteve naprave mize (digitalno vodenje, NapraveStoritev). Zeton naprave gre vedno
   v telesu zahteve, nikoli v naslovu (naslovi gredo v dnevnike). */
package si.turnirko.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class NapravaVnosi {

    private NapravaVnosi() {}

    /* Koda povezave s QR (ali vpisana na roke) in opis naprave za organizatorja. */
    public record Povezi(@NotBlank @Size(max = 20) String koda, @Size(max = 200) String opis) {}

    public record Zeton(@NotBlank @Size(max = 100) String zeton) {}

    /* Novo stanje tekme; casNaprave = ura naprave ob posiljanju (zamik ure). */
    public record Potek(@NotBlank @Size(max = 100) String zeton, @NotNull Long idTekme,
                        @NotNull @Min(1) Integer razlicica, @NotNull Long casNaprave,
                        @NotNull @Valid PotekDto potek) {}

    /* Konec tekme: odigrana (vsi nizi v poteku) ali predaja med igro (predal = stran,
       ki odstopi). */
    public record Konec(@NotBlank @Size(max = 100) String zeton, @NotNull Long idTekme,
                        @NotNull @Min(1) Integer razlicica, @NotNull Long casNaprave,
                        @NotNull @Valid PotekDto potek, @NotNull VrstaKonca vrsta,
                        @Min(1) @Max(2) Integer predal) {}

    public enum VrstaKonca { IGRANO, PREDAJA }
}
