/* Osnutek ligaskega zapisnika na tablici (V91, nacin ZAPISNIK): kar posilja tablica in
   kar streznik hrani v zapisnik_srecanja (JSON). Stran 1 je domaca ekipa.

   Tablica vedno poslje CELOTNO stanje (kot pri poteku tekme): izgubljeno sporocilo
   nadomesti naslednje. */
package si.turnirko.dto;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import si.turnirko.modeli.IzidTekme;
import si.turnirko.modeli.StranEkipe;

public final class ZapisnikTablice {

    private ZapisnikTablice() {}

    /* potrditev1/2 = ekipa je zapisnik pregledala in potrdila; vsaka sprememba ju izbrise. */
    public record Stanje(@NotNull @Size(max = 12) @Valid List<Tekma> tekme,
                         boolean potrditev1, boolean potrditev2) {

        public static final Stanje PRAZNO = new Stanje(List.of(), false, false);
    }

    /* Tekma v osnutku. nizi = tocke odigranih nizov; kadar jih ekipi nista zapisali,
       nizi1 : nizi2 povesta samo koncni izid. koncanaOb = kdaj je bil vpisan odlocilni niz
       (ms; pri ligi s pragom zmag doloca, katera tekma je srecanje odlocila). igralca1/2 =
       kdo igra po menjavi (en ali dva igralca iz kadra; null = kot v postavi). */
    public record Tekma(@NotNull Long id, @Size(max = 7) List<NizVnos> nizi,
                        @Min(0) @Max(4) Integer nizi1, @Min(0) @Max(4) Integer nizi2, Long koncanaOb,
                        @Size(max = 2) List<Long> igralca1, @Size(max = 2) List<Long> igralca2) {}

    /* Odlocitev organizatorja o tekmi: predaja ali brez boja. Ima prednost pred vpisom na
       tablici. ob = kdaj (ms). */
    public record Odlocitev(Long idTekme, IzidTekme vrsta, StranEkipe zmagovalec, long ob) {}

    public record Odlocitve(List<Odlocitev> tekme) {}

    /* Skrita postava ene ekipe: igralci po mestih in par za dvojice (null = format dvojic
       nima). Zapise se v bazo, v noben odgovor pa ne gre. */
    public record SkritaPostava(List<PostavaVnos.MestoVnos> mesta, List<Long> par) {}
}
