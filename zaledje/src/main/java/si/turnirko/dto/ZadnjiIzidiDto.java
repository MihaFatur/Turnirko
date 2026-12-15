/* Zadnji izidi enega tekmovanja za sklop domace strani: liga s srecanji zadnjega
   kola ali turnir z zmagovalci kategorij.

   Posamicnih tekem tu namenoma ni (docs/pravila/domaca-stran.md: domaca stran bere
   izpeljanke, ne surovih tekem) - gledalec v ponedeljek sprasuje, kdo je dobil kolo
   in kdo turnir, ne kako se je koncala tretja tekma tretje skupine. */
package si.turnirko.dto;

import java.time.LocalDate;
import java.util.List;

public record ZadnjiIzidiDto(
        Vrsta vrsta,
        // id lige oz. turnirja (po vrsti)
        Long idTekmovanja,
        String ime,
        // Dnevi, ko se je igralo; enodnevno tekmovanje ima oba enaka.
        LocalDate datumOd,
        LocalDate datumDo,
        // Kolo lige, kadar so vsa srecanja istega kola; sicer prazno.
        Integer kolo,
        // Vsa srecanja so tekme koncnice (te kola rednega dela nimajo).
        boolean koncnica,
        // LIGA: srecanja; pri turnirju prazen seznam.
        List<IzidSrecanja> srecanja,
        // TURNIR: kategorije z zmagovalcem; pri ligi prazen seznam.
        List<Zmagovalec> zmagovalci
) {

    public enum Vrsta { LIGA, TURNIR }

    /* brezBoja = srecanje ni bilo odigrano, izid je registriran (V29). */
    public record IzidSrecanja(Long idSrecanja, String domaci, String gost,
                               int dobljeneDomaci, int dobljeneGost, boolean brezBoja) {}

    /* zmagovalec je igralec, par ("Ana Novak / Eva Zajc") ali ekipa. */
    public record Zmagovalec(Long idDogodka, String kategorija, String zmagovalec) {}
}
