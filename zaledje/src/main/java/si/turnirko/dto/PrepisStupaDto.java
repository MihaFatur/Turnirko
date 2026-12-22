/* Delovni seznam za prepis izidov v Stupo: koncane tekme turnirja, ki se vodi ob
   Stupi, z igralcema v njenem vrstnem redu (admin in organizator turnirja). */
package si.turnirko.dto;

import java.time.LocalDateTime;
import java.util.List;

import si.turnirko.modeli.IzidTekme;

public record PrepisStupaDto(
        Long idTurnir,
        String imeTurnirja,
        long idDogodkaStupe,
        String imeStupe,
        List<Kategorija> kategorije
) {

    public record Kategorija(Long idDogodek, String ime, List<TekmaPrepisa> tekme) {}

    /* sklop     - "Skupina 3", "Četrtfinale" ...
       odtis     - izid, kot ga stran kaze; kljukica ga vrne, da se ne potrdi popravljen
       popravljen - izid je bil ze vpisan, potem pa popravljen: v Stupi je star */
    public record TekmaPrepisa(
            Long id,
            String sklop,
            int kolo,
            String igralec1,
            String igralec2,
            int zmagovalecStran,
            IzidTekme izidTip,
            int nizi1,
            int nizi2,
            List<NizVnos> tocke,
            String odtis,
            boolean vpisano,
            LocalDateTime vpisanoOb,
            boolean popravljen) {}

    /* Za gumb na strani turnirja: ali je turnir povezan in koliko tekem se caka na vpis. */
    public record Povzetek(boolean povezan, int preostalih) {}

    public record Kljukica(boolean vpisano, String odtis) {}

    /* Izid preverbe v Stupi: potrjene so tekme, ki so tam enake kot v Turnirku;
       razlike so napake prepisa. */
    public record Preverba(PrepisStupaDto seznam, int potrjenih, List<Razlika> razlike) {}

    public record Razlika(Long idTekma, String kategorija, String sklop, String igralec1, String igralec2,
                          String turnirko, String stupa) {}
}
