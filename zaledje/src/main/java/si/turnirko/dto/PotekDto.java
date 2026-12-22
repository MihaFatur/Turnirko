/* Stanje tekme na napravi mize (digitalno vodenje, V81; NapraveStoritev).

   Naprava ga poslje v celoti ob vsaki spremembi; isti zapis gre nazaj napravi
   (zamenjava naprave), na stran Mize (izid in casovnik na tlorisu) in gledalcem
   (nizi v zivo, brez kartonov in casovnikov).

   Strani: 1 = prijava1 (levo na napravi), 2 = prijava2. Casi so milisekunde od
   1. 1. 1970: od naprave pridejo v njeni uri, streznik jih ob prejemu prevede v
   svojo (NapraveStoritev.vCasStreznika) in v svoji uri jih tudi vraca. */
package si.turnirko.dto;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record PotekDto(
        @NotNull Nacin nacin,
        /* odigrani (koncani) nizi po vrsti */
        @NotNull @Size(max = 7) List<@NotNull @Valid NizVnos> nizi,
        /* tocke niza, ki se igra (samo pri stetju tock; sicer null) */
        @Valid NizVnos tocke,
        /* kdo je prvi serviral na tekmi (1 ali 2; null = naprava servisa ne vodi) */
        @Min(1) @Max(2) Integer servisPrvi,
        boolean timeout1,
        boolean timeout2,
        boolean rumeni1,
        boolean rumeni2,
        @Min(0) @Max(9) int rdeci1,
        @Min(0) @Max(9) int rdeci2,
        @Valid Casovnik casovnik,
        /* sodnik je javil, da igralec te strani ni prisel (odloci organizator) */
        @Min(1) @Max(2) Integer niPrisel,
        /* zacetek igre: ogrevanje ali prvi vpis */
        Long zacetekOb,
        /* niz (1..7), v katerem je stran vzela time-out; listek ga pokaze pod crko T.
           Zapisi naprav pred prenovo listka (8. 12. 2026) ga nimajo: null. */
        @Min(1) @Max(7) Integer timeoutNiz1,
        @Min(1) @Max(7) Integer timeoutNiz2,
        /* kolikokrat je sodnik javil, da igralec niPrisel ni prisel (V84): 1 = organizator
           naj ga poklice znova, 2 in vec = tudi po klicu ga ni, odloci organizator.
           Naprave pred 13. 12. 2026 ga ne posiljajo: null pomeni 1. */
        @Min(1) @Max(99) Integer niPriselJavljen,
        /* kdaj je sodnik nazadnje javil »ni prisel« (cas kot zacetekOb) */
        Long niPriselOb,
        /* sodnik je poklical organizatorja k mizi in caka nanj: kdaj (cas kot zacetekOb;
           null = ga ne klice). Zapisi pred 22. 12. 2026 polja nimajo. */
        Long organizatorOb,
        /* sodnik je zadnji klic preklical (organizatorju ni treba priti); null, ko je
           organizator prisel ali klica ni bilo. Boolean in ne boolean: naprava s starejso
           stranjo polja ne poslje. */
        Boolean organizatorPreklican
) {

    /* Stanje brez klica organizatorja (testi). */
    public PotekDto(Nacin nacin, List<NizVnos> nizi, NizVnos tocke, Integer servisPrvi, boolean timeout1,
                    boolean timeout2, boolean rumeni1, boolean rumeni2, int rdeci1, int rdeci2,
                    Casovnik casovnik, Integer niPrisel, Long zacetekOb, Integer timeoutNiz1,
                    Integer timeoutNiz2, Integer niPriselJavljen, Long niPriselOb) {
        this(nacin, nizi, tocke, servisPrvi, timeout1, timeout2, rumeni1, rumeni2, rdeci1, rdeci2, casovnik,
                niPrisel, zacetekOb, timeoutNiz1, timeoutNiz2, niPriselJavljen, niPriselOb, null, null);
    }

    /* Stanje brez podatkov o »ni prisel« (naprave pred V84, testi). */
    public PotekDto(Nacin nacin, List<NizVnos> nizi, NizVnos tocke, Integer servisPrvi, boolean timeout1,
                    boolean timeout2, boolean rumeni1, boolean rumeni2, int rdeci1, int rdeci2,
                    Casovnik casovnik, Integer niPrisel, Long zacetekOb, Integer timeoutNiz1,
                    Integer timeoutNiz2) {
        this(nacin, nizi, tocke, servisPrvi, timeout1, timeout2, rumeni1, rumeni2, rdeci1, rdeci2, casovnik,
                niPrisel, zacetekOb, timeoutNiz1, timeoutNiz2, null, null);
    }

    /* Kolikokrat je sodnik javil »ni prisel« (0 = igralec ni pogresan). */
    public int javljenNiPrisel() {
        if (niPrisel == null) {
            return 0;
        }
        return niPriselJavljen == null ? 1 : niPriselJavljen;
    }

    /* Igralca ni niti po ponovnem klicu: sodnik caka na odlocitev organizatorja (klic se
       enkrat ali brez boja). Organizator je poklical ponovniKlici-krat; vsak klic odgovori
       na eno javljanje po prvem. */
    public boolean cakaOdlocitev(int ponovniKlici) {
        return javljenNiPrisel() >= 2 && ponovniKlici < javljenNiPrisel() - 1;
    }

    public enum Nacin { NIZ, TOCKE }

    public enum VrstaCasovnika { OGREVANJE, TIMEOUT_1, TIMEOUT_2, ODMOR }

    /* Casovnik, ki tece (zacetek in trajanje v sekundah). */
    public record Casovnik(@NotNull VrstaCasovnika vrsta, long zacetekOb, @Min(1) @Max(300) int trajanje) {}
}
