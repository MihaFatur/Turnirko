/* Izid anonimizacije igralca (V83). */
package si.turnirko.dto;

public record AnonimizacijaIgralcaDto(
        /* Zapis po anonimizaciji (ime »Anonimni igralec N«). */
        IgralecDto igralec,
        /* Z igralcem je povezan uporabniski racun. Ostane povezan (potrjen
           racun igralca mora imeti igralca - omejitev v bazi), nosi pa e-posto
           osebe: ce oseba zeli izbris vseh podatkov, ga admin izbrise na strani
           Dostopi (DELETE /racuni/{id}). */
        boolean imaRacun
) {}
