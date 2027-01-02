/* Zahteve organizatorja za ligaski vecer (V91, LigaskiVecerStoritev). */
package si.turnirko.dto;

import java.time.LocalDate;
import java.util.List;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import si.turnirko.modeli.NacinTablic;
import si.turnirko.modeli.StranEkipe;

public final class VecerVnosi {

    private VecerVnosi() {}

    /* Odpri vecer za dan (privzeto danes). Ce organizator za ta dan ze ima odprtega, ga
       dobi nazaj. idLiga = liga, s strani katere je prisel. */
    public record Nov(LocalDate datum, Long idLiga, @Min(1) @Max(20) Integer steviloParov) {}

    public record Uredi(@Size(max = 80) String ime, @NotNull @Min(1) @Max(20) Integer steviloParov) {}

    public record Dodaj(@NotEmpty @Size(max = 40) List<@NotNull Long> idjiSrecanj) {}

    /* Mesto in nacin srecanja. par = null: srecanje nima miz. Ce je mesto zasedeno s
       srecanjem, ki se se ni zacelo, srecanji mesti zamenjata. */
    public record Mesto(@Min(1) @Max(20) Integer par, @Min(1) @Max(60) Integer vrstniRed,
                        @NotNull NacinTablic nacin) {}

    /* Dejanje organizatorja pri srecanju, ki tece na tablici. idTekme in zmagovalec pri
       predaji in tekmi brez boja, idTekme pri preklicu take odlocitve. */
    public record Dejanje(@NotNull VrstaDejanja vrsta, Long idTekme, StranEkipe zmagovalec) {}

    public enum VrstaDejanja { PREDAJA, BREZ_BOJA, PREKLIC, POTRDI, PREVZEMI, KLIC_OPRAVLJEN }

    /* Srecanje brez boja: katera ekipa ga dobi. */
    public record BrezBoja(@NotNull(message = "Povej, katera ekipa je prisla.") StranEkipe zmagovalec) {}

    public record Nacin(@NotNull NacinTablic nacin) {}
}
