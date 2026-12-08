/* Igralec - izpis, vkljucno s trenutnim Turnirko ratingom. */
package si.turnirko.dto;

import java.time.LocalDate;

import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.IgralnaRoka;
import si.turnirko.modeli.Spol;
import si.turnirko.modeli.StarostniPas;

public record IgralecDto(
        Long id,
        String ime,
        String priimek,
        Spol spol,
        LocalDate datumRojstva,
        String email,
        String telefonskaSt,
        IgralnaRoka igralnaRoka,
        String ntzsLicenca,
        String drzavljanstvo,
        String naslov,
        KrajDto kraj,
        KlubDto klub,
        Integer rating, // trenutni Turnirko rating; null, ce igralec se ni igral
        // stevilo ze odigranih ratinskih tekem; 0 -> se je mogoce postaviti
        // zacetni rating; nizko stevilo -> rating je se provizoricen
        int steviloTekem,
        // rating zacne pri 800 namesto pri starostnem sidru (V36)
        boolean rekreativniVstop,
        // vpisani datum rojstva je priblizek (V64), ne tocen podatek
        boolean datumRojstvaUgiban,
        /* Isti izpeljani pas kot v IgralecJavniDto: stran Igralci filtrira po
           njem, datum rojstva pa mora ostati le tu, pri adminu. */
        StarostniPas starostniPas,
        // igralec je na svojo zahtevo anonimiziran (V83): zapisa ni mogoce urejati
        boolean anonimiziran
) {

    public static IgralecDto iz(Igralec igralec, Integer rating) {
        return iz(igralec, rating, 0);
    }

    public static IgralecDto iz(Igralec igralec, Integer rating, int steviloTekem) {
        return new IgralecDto(
                igralec.getId(),
                igralec.getIme(),
                igralec.getPriimek(),
                igralec.getSpol(),
                igralec.getDatumRojstva(),
                igralec.getEmail(),
                igralec.getTelefonskaSt(),
                igralec.getIgralnaRoka(),
                igralec.getNtzsLicenca(),
                igralec.getDrzavljanstvo(),
                igralec.getNaslov(),
                igralec.getKraj() != null ? KrajDto.iz(igralec.getKraj()) : null,
                KlubDto.iz(igralec.getKlub()),
                rating,
                steviloTekem,
                igralec.isRekreativniVstop(),
                igralec.isDatumRojstvaUgiban(),
                StarostniPas.izpelji(igralec.getDatumRojstva(), LocalDate.now()),
                igralec.isAnonimiziran()
        );
    }
}
