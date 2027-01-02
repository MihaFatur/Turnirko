/* Ligaski vecer za organizatorja in srecanja v teku za gledalce (V91). Casi, ki jih
   vmesnik primerja z uro, so v milisekundah od 1. 1. 1970 (streznik tece v UTC); termin
   srecanja je slovenski cas brez pasu kot povsod pri ligah. */
package si.turnirko.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import si.turnirko.modeli.IzidTekme;
import si.turnirko.modeli.NacinTablic;
import si.turnirko.modeli.StranEkipe;
import si.turnirko.modeli.ZapisnikSrecanja;

/* casStreznika = ura streznika v njegovem pasu (za primerjavo s casi naprav),
   casStreznikaMs = isti trenutek za uro na zaslonu (kot MizeTurnirjaDto). */
public record VecerDto(Long id, LocalDate datum, String ime, int steviloParov, boolean odprt,
                       LocalDateTime casStreznika, long casStreznikaMs, List<SrecanjeV> srecanja, List<NapravaDto.Mize> naprave) {

    /* Vrstica seznama vecerov. */
    public record Povzetek(Long id, LocalDate datum, String ime, boolean odprt, int srecanj, int koncanih,
                           List<String> lige) {}

    /* Kje je srecanje med vecerom:
       CAKA      ni se zacelo,
       POSTAVA   prva ekipa je vpisala postavo (skrita),
       IGRA      tece,
       POTRDITEV vse tekme so vpisane, zapisnik caka na potrditev,
       KONCANO   izid je uraden,
       PREVZETO  organizator vpisuje na strani srecanja. */
    public enum StanjeV { CAKA, POSTAVA, IGRA, POTRDITEV, KONCANO, PREVZETO }

    /* dobljene1/2: uradne tekme in tekme, vpisane na tablici. tekem = koliko jih je ze
       odlocenih. izvirnoKolo = kolo iz zreba, kadar se srecanje igra drugje (null = ne). */
    public record SrecanjeV(Long idSrecanja, Long idLiga, String liga, int kolo, Integer izvirnoKolo,
                            boolean koncnica, String ekipa1, String ekipa2, Long idEkipa1, Long idEkipa2,
                            Integer par, int vrstniRed, NacinTablic nacin, LocalDateTime zacetek, StanjeV stanje,
                            int dobljene1, int dobljene2, int tekem, int vsehTekem,
                            boolean postava1, boolean postava2, boolean potrditev1, boolean potrditev2,
                            Klic klic, Long zacetekObMs, Long koncanoObMs, boolean brezBoja) {}

    public record Klic(ZapisnikSrecanja.VrstaKlica vrsta, StranEkipe stran, long obMs) {}

    /* Srecanje za predal organizatorja. */
    public record Podrobno(SrecanjeV srecanje, List<TekmaVZivo> tekme, List<NapravaDto.Clan> kader1,
                           List<NapravaDto.Clan> kader2) {}

    /* Srecanje, ki ga organizator lahko doda v vecer. */
    public record Kandidat(Long idSrecanja, String liga, int kolo, String ekipa1, String ekipa2,
                           LocalDateTime zacetek, boolean cakaNaTermin) {}

    /* Tekma srecanja, kot je videti zdaj: uradna ali iz osnutka oziroma poteka na tablici.
       stanje: CAKA, IGRA, KONCANA, NEODIGRANA. uradna = false pri koncani tekmi, ki je
       vpisana samo na tablici. izid pove predajo ali brez boja. */
    public record TekmaVZivo(Long id, int zaporedje, String oznaka, boolean dvojice, String ime1, String ime2,
                             String stanje, int nizi1, int nizi2, List<NizVnos> nizi, NizVnos tocke, Integer servis,
                             boolean uradna, IzidTekme izid, StranEkipe zmagovalec, Integer miza) {}

    /* Srecanje v teku za gledalce (javno). uradno = false, dokler zapisnik ni potrjen. */
    public record VZivoLige(Long idVecer, Long idSrecanja, int kolo, String ekipa1, String ekipa2, Long idEkipa1, Long idEkipa2,
                            int dobljene1, int dobljene2, Integer miza1, Integer miza2, boolean uradno,
                            List<TekmaVZivo> tekme) {}
}
