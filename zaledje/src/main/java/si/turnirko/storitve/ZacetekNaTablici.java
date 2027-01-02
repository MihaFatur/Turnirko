/* Zacetek ligaskega srecanja na tablici (V91): razkritje postav ali prvi vpis sodnika.

   Dan igranja: rating steje srecanje na njegov TERMIN (Srecanje.casOdigranja), zato bi
   srecanje, odigrano po terminu, stelo na star datum. Ob zacetku na tablici dan poznamo,
   zato se termin uskladi z dnem vecera:
   - termin je ze na ta dan: nic,
   - liga igra ta dan drugo kolo: srecanje se prestavi vanj po pravilu prestavitev (V47),
     da se datum izvirnega kola ne premakne,
   - kola ta dan ni: srecanje ostane v svojem kolu s terminom na dan vecera; ce se igra PRED
     terminom, termin ostane (za rating velja trenutek prvega izida).
   Koncnica kol nima, zato dobi samo termin. Organizatorju ob dodajanju srecanja v vecer
   zato ni treba izbirati kola, in ce srecanje odpade, se razpored lige ne spremeni. */
package si.turnirko.storitve;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import org.springframework.stereotype.Component;

import si.turnirko.modeli.LigaDodatnoKolo;
import si.turnirko.modeli.Srecanje;
import si.turnirko.modeli.SrecanjeVecera;
import si.turnirko.repozitoriji.LigaDodatnoKoloRepozitorij;
import si.turnirko.repozitoriji.SrecanjeRepozitorij;

@Component
class ZacetekNaTablici {

    private static final ZoneId SLOVENIJA = ZoneId.of("Europe/Ljubljana");

    private final SrecanjeRepozitorij srecanjeRepozitorij;
    private final LigaDodatnoKoloRepozitorij dodatnaKola;

    ZacetekNaTablici(SrecanjeRepozitorij srecanjeRepozitorij, LigaDodatnoKoloRepozitorij dodatnaKola) {
        this.srecanjeRepozitorij = srecanjeRepozitorij;
        this.dodatnaKola = dodatnaKola;
    }

    /* Klicatelj drzi zaklep lige. Ponovljen klic ne naredi nic. */
    void zabelezi(SrecanjeVecera mesto, Srecanje s, LocalDate dan) {
        if (mesto.getZacetekOb() != null) {
            return;
        }
        mesto.setZacetekOb(NapravaPristop.zdaj());
        uskladiTermin(s, dan, LocalTime.now(SLOVENIJA).truncatedTo(ChronoUnit.MINUTES));
    }

    void uskladiTermin(Srecanje s, LocalDate dan, LocalTime ura) {
        LocalDateTime termin = s.getPredvidenZacetek();
        if (termin != null && termin.toLocalDate().equals(dan)) {
            return;
        }
        LocalDateTime novi = dan.atTime(ura);
        if (s.jeKoncnica()) {
            s.setPredvidenZacetek(novi);
            return;
        }
        Integer kolo = koloDneva(s, dan);
        if (kolo != null) {
            if (kolo != s.getKolo() || s.isCakaNaTermin()) {
                s.prestaviVKolo(kolo, null);
            }
            s.setPredvidenZacetek(novi);
        } else if (termin == null || dan.isAfter(termin.toLocalDate())) {
            if (s.isCakaNaTermin()) {
                s.prestaviVKolo(s.getKolo(), null);
            }
            s.setPredvidenZacetek(novi);
        }
    }

    /* Kolo, ki ga liga igra ta dan: dan kola je dan njegovega najzgodnejsega
       neprestavljenega srecanja (kot v PotekLige) ali dodanega kola (V86). */
    private Integer koloDneva(Srecanje s, LocalDate dan) {
        Map<Integer, LocalDate> dnevi = new TreeMap<>();
        List<Srecanje> redna = srecanjeRepozitorij.najdiRednaZaLigo(s.getLiga().getId());
        for (Srecanje x : redna) {
            if (x.getIzvirnoKolo() == null && x.getPredvidenZacetek() != null && !x.getId().equals(s.getId())) {
                dnevi.merge(x.getKolo(), x.getPredvidenZacetek().toLocalDate(), (a, b) -> a.isBefore(b) ? a : b);
            }
        }
        for (LigaDodatnoKolo k : dodatnaKola.findByIdLigaOrderByKolo(s.getLiga().getId())) {
            if (k.getZacetek() != null) {
                dnevi.putIfAbsent(k.getKolo(), k.getZacetek().toLocalDate());
            }
        }
        return dnevi.entrySet().stream().filter(e -> e.getValue().equals(dan)).map(Map.Entry::getKey)
                .findFirst().orElse(null);
    }
}
