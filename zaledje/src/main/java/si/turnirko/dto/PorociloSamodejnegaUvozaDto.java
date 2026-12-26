/* Kaj je naredil en zagon samodejnega uvoza iz Stupe (SamodejniUvozStoritev): vir za
   e-posto adminu in za stran /uvoz, shranjen kot datoteka JSON ob posnetkih.

   Osebe so tu samo z imenom - datumi rojstva ostanejo v predogledu na /uvoz, ker gre
   porocilo tudi po e-posti. */
package si.turnirko.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

public record PorociloSamodejnegaUvozaDto(
        LocalDateTime zacetek,
        LocalDateTime konec,
        /* poskusni zagon: vse preverjeno, nic zapisano */
        boolean poskus,
        String izvedel,
        /* kateri poskus istega termina je to (Stupa nedosegljiva -> cez pol ure znova) */
        int poskusov,
        /* zagon se ni izvedel do konca; null, ce se je */
        String napaka,
        List<Liga> lige,
        List<Turnir> turnirji,
        List<String> opombe,
        /* razlike z virom, ki jih je admin dobil ze v prejsnjem sporocilu (razlikeZaJavo):
           ista razlika mu ne sme priti vsak ponedeljek kot nova */
        List<String> zeJavljeno
) {
    public record Liga(
            long idDogodka,
            long idLiga,
            String ime,
            /* liga ni bila obdelana (npr. id kaze na drugo ligo) */
            String napaka,
            List<Srecanje> vpisana,
            /* izid pri Stupi je, zapisati pa ga mora admin */
            List<Caka> cakajo,
            /* termin je mimo, izida pri Stupi pa ni */
            List<String> brezIzida,
            /* ze vpisano srecanje, ki ga ima Stupa drugace */
            List<String> razlike,
            List<String> opombe
    ) {}

    public record Srecanje(Long idSrecanje, String ekipi, String izid, LocalDateTime zacetek,
                           List<String> noviIgralci) {}

    public record Caka(String kaj, String razlog) {}

    public enum Stanje {
        UVOZEN,
        /* poskusni zagon: uvoz bi uspel */
        PRIPRAVLJEN,
        /* dvom, ki ga odloci admin na strani /uvoz */
        CAKA_ADMINA,
        /* pri Stupi manjkajo izidi; naslednji zagon poskusi znova */
        CAKA_IZIDE,
        /* uvozen turnir, ki se je pri Stupi od uvoza spremenil */
        SPREMENJEN,
        NAPAKA
    }

    public record Turnir(long idDogodka, String ime, LocalDate datum, Stanje stanje, Long idTurnir,
                         List<String> razlogi, List<String> noviIgralci) {}

    public int vpisanihSrecanj() {
        return lige.stream().mapToInt(l -> l.vpisana().size()).sum();
    }

    public List<Turnir> turnirji(Stanje stanje) {
        return turnirji.stream().filter(t -> t.stanje() == stanje).toList();
    }

    /* Srecanja, ki jih ima Stupa drugace kot Turnirko: niso ovira, le obvestilo. */
    public List<String> razlikeZaJavo() {
        List<String> r = new ArrayList<>();
        lige.forEach(l -> l.razlike().forEach(x -> r.add(l.ime() + ": " + x)));
        return r;
    }

    public List<String> noveRazlike() {
        return razlikeZaJavo().stream().filter(r -> !zeJavljeno.contains(r)).toList();
    }

    /* Ponovljen zagon istega termina najde samo se, kar je prejsnji poskus izpustil -
       porocilo termina pa mora povedati vse, kar je bilo zapisano. */
    public PorociloSamodejnegaUvozaDto dopolnjenoS(PorociloSamodejnegaUvozaDto prejsnje) {
        List<Liga> vseLige = new ArrayList<>();
        for (Liga l : lige) {
            List<Srecanje> vpisana = new ArrayList<>();
            prejsnje.lige.stream().filter(p -> p.idDogodka() == l.idDogodka()).forEach(p -> vpisana.addAll(p.vpisana()));
            vpisana.addAll(l.vpisana());
            vseLige.add(new Liga(l.idDogodka(), l.idLiga(), l.ime(), l.napaka(), vpisana, l.cakajo(), l.brezIzida(),
                    l.razlike(), l.opombe()));
        }
        prejsnje.lige.stream().filter(p -> lige.stream().noneMatch(l -> l.idDogodka() == p.idDogodka()))
                .forEach(vseLige::add);
        List<Turnir> vsi = new ArrayList<>();
        prejsnje.turnirji.stream().filter(p -> (p.stanje() == Stanje.UVOZEN || p.stanje() == Stanje.SPREMENJEN)
                && turnirji.stream().noneMatch(t -> t.idDogodka() == p.idDogodka())).forEach(vsi::add);
        vsi.addAll(turnirji);
        return new PorociloSamodejnegaUvozaDto(prejsnje.zacetek, konec, poskus, izvedel, poskusov, napaka, vseLige, vsi,
                opombe, zeJavljeno);
    }
}
