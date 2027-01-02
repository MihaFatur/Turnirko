/* Zahteve naprave mize (digitalno vodenje, NapraveStoritev). Zeton naprave gre vedno
   v telesu zahteve, nikoli v naslovu (naslovi gredo v dnevnike). */
package si.turnirko.dto;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import si.turnirko.modeli.StranEkipe;
import si.turnirko.modeli.ZapisnikSrecanja;

public final class NapravaVnosi {

    private NapravaVnosi() {}

    /* Koda povezave s QR (ali vpisana na roke) in opis naprave za organizatorja. */
    public record Povezi(@NotBlank @Size(max = 20) String koda, @Size(max = 200) String opis) {}

    /* Vprasanje »kaj je na mizi«. prikaz = kako je Turnirko odprt (V82: namescena
       aplikacija cez cel zaslon, namescena z vrstico stanja, zavihek brskalnika);
       vidna = false, ko sodnik zapusti Turnirko (naprava to poslje ob odhodu). baterija =
       odstotek in polniSe = na polnilniku (V87; brskalnik ju ne pozna vedno). Vse
       neobvezno: cesar ni, tega se stanje naprave ne dotakne. */
    public record Zeton(@NotBlank @Size(max = 100) String zeton,
                        @Pattern(regexp = "CEL_ZASLON|APLIKACIJA|BRSKALNIK") String prikaz,
                        Boolean vidna, @Min(0) @Max(100) Integer baterija, Boolean polniSe) {

        public Zeton(String zeton) {
            this(zeton, null, null);
        }

        public Zeton(String zeton, String prikaz, Boolean vidna) {
            this(zeton, prikaz, vidna, null, null);
        }
    }

    /* Novo stanje tekme; casNaprave = ura naprave ob posiljanju (zamik ure).
       idTekmeSrecanja = tekma ekipnega srecanja (V82), idTekme je tedaj ekipna tekma
       turnirja na mizi; ligasko srecanje (V91) je nima. */
    public record Potek(@NotBlank @Size(max = 100) String zeton, Long idTekme,
                        Long idTekmeSrecanja,
                        @NotNull @Min(1) Integer razlicica, @NotNull Long casNaprave,
                        @NotNull @Valid PotekDto potek) {

        public Potek(String zeton, Long idTekme, Integer razlicica, Long casNaprave, PotekDto potek) {
            this(zeton, idTekme, null, razlicica, casNaprave, potek);
        }
    }

    /* Konec tekme: odigrana (vsi nizi v poteku) ali predaja med igro (predal = stran,
       ki odstopi). */
    public record Konec(@NotBlank @Size(max = 100) String zeton, Long idTekme,
                        Long idTekmeSrecanja,
                        @NotNull @Min(1) Integer razlicica, @NotNull Long casNaprave,
                        @NotNull @Valid PotekDto potek, @NotNull VrstaKonca vrsta,
                        @Min(1) @Max(2) Integer predal) {

        public Konec(String zeton, Long idTekme, Integer razlicica, Long casNaprave, PotekDto potek,
                     VrstaKonca vrsta, Integer predal) {
            this(zeton, idTekme, null, razlicica, casNaprave, potek, vrsta, predal);
        }
    }

    /* Postava ekipnega srecanja, ki jo sodnik vpise z vodjema ekip (V82). Velja samo, ce
       postave se ni (organizatorjeve naprava ne prepise). */
    public record Postava(@NotBlank @Size(max = 100) String zeton, @NotNull Long idTekme,
                          @NotNull @Size(max = 6) @Valid List<PostavaVnos.MestoVnos> mesta) {}

    public enum VrstaKonca { IGRANO, PREDAJA }

    // ---------- ligaski zapisnik (V91) ----------

    /* Postava ene ekipe; ostane skrita, dokler ni vpisana tudi druga. par = igralca za
       dvojice (nista nujno na posamicnih mestih). */
    public record PostavaEkipe(@NotBlank @Size(max = 100) String zeton, @NotNull Long idSrecanja,
                               @NotNull StranEkipe stran,
                               @NotNull @Size(max = 3) @Valid List<PostavaVnos.MestoVnos> mesta,
                               @Size(max = 2) List<Long> par) {}

    /* Razkritje postav in zacetek zapisnika. */
    public record ZacniZapisnik(@NotBlank @Size(max = 100) String zeton, @NotNull Long idSrecanja) {}

    public record Zapisnik(@NotBlank @Size(max = 100) String zeton, @NotNull Long idSrecanja,
                           @NotNull @Min(1) Integer razlicica, @NotNull Long casNaprave,
                           @NotNull @Valid ZapisnikTablice.Stanje stanje) {}

    /* Potrditev obeh ekip s celotnim stanjem. razlicicaOdlocitev = odlocitve organizatorja,
       ki sta jih ekipi videli; ce so se medtem spremenile, potrditev ne velja. */
    public record PotrdiZapisnik(@NotBlank @Size(max = 100) String zeton, @NotNull Long idSrecanja,
                                 @NotNull @Min(1) Integer razlicica, @NotNull Long casNaprave,
                                 @NotNull @Min(0) Integer razlicicaOdlocitev,
                                 @NotNull @Valid ZapisnikTablice.Stanje stanje) {}

    /* Klic organizatorja; vrsta = null ga preklice. */
    public record Klic(@NotBlank @Size(max = 100) String zeton, @NotNull Long idSrecanja,
                       ZapisnikSrecanja.VrstaKlica vrsta, StranEkipe stran) {}

    /* Odlocitev organizatorja, ko igralca ni niti po ponovnem klicu (V84): KLIC = poklici
       ga se enkrat (naprava spet caka na igralca), BREZ_BOJA = tekmo dobi nasprotnik
       brez boja. idTekme varuje pred odlocitvijo za tekmo, ki je medtem zapustila mizo. */
    public record NiPrisel(@NotNull Long idTekme, @NotNull OdlocitevNiPrisel odlocitev) {}

    public enum OdlocitevNiPrisel { KLIC, BREZ_BOJA }
}
