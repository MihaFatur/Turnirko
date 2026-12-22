/* Predogled oz. izid prenosa zreba iz Stupe. Samo admin: odlocitve in novi igralci
   nosijo datume rojstva (pot /api/v1/uvoz/**). */
package si.turnirko.dto;

import java.util.List;

import si.turnirko.modeli.Disciplina;
import si.turnirko.modeli.SistemTekmovanja;

public record PrenosZrebaDto(
        long idDogodkaStupe,
        String imeStupe,
        String posnetek,
        List<Kategorija> kategorije,
        List<PorociloUvozaDto.Odlocitev> odlocitve,
        List<PorociloUvozaDto.NovIgralec> noviIgralci
) {

    public enum VrstaDela { SKUPINE, VSAK_Z_VSAKIM, MREZA, FINALNE_SKUPINE,
        /* koncana skupina brez nadaljevanja (TOP): samo uradni vrstni red izenacenih */
        VRSTNI_RED }

    public enum StanjeDela {
        /* v Turnirku ga se ni - prenos ga zapise */
        NOVO,
        /* v Turnirku je drugacen in se ni zacel - prenos ga nadomesti */
        SPREMENJENO,
        /* enak kot v Stupi */
        ENAKO,
        /* v Turnirku je drugacen, a se je ze igralo - ostane, kot je */
        ZAKLENJENO,
        /* prej manjkajo izidi skupin */
        CAKA_IZIDE
    }

    /* zadrzek - zakaj se kategorija ne prenese (null = lahko)
       cakaOdlocitev - prej je treba razresiti dvomljive igralce
       zapisano - prenos je kategorijo zapisal (pri predogledu vedno false) */
    public record Kategorija(
            long idKategorije,
            Long idDogodek,
            String ime,
            Disciplina disciplina,
            SistemTekmovanja sistem,
            String zadrzek,
            boolean cakaOdlocitev,
            boolean zapisano,
            List<Del> deli,
            List<ManjkajociIzid> manjkajociIzidi,
            List<String> opozorila) {}

    /* Del zreba: skupine oz. krozni sistem, izlocilna mreza, finalne skupine. */
    public record Del(VrstaDela vrsta, StanjeDela stanje, int igralcev, int skupin, int tekem,
                      List<String> spremembe) {}

    /* Izid skupinske tekme, ki ga Turnirko nima. izid je null, kadar ga nima niti Stupa. */
    public record ManjkajociIzid(String skupina, String igralec1, String igralec2, String izid) {}
}
