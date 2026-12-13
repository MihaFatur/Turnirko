/* Odgovori za napravo mize in organizatorja (digitalno vodenje, NapraveStoritev). */
package si.turnirko.dto;

import java.time.LocalDateTime;
import java.util.List;

public final class NapravaDto {

    private NapravaDto() {}

    /* Koda povezave za QR na strani Mize (8 znakov; velja 15 minut, enkratna).
       veljaDoMs = isti trenutek v milisekundah od 1. 1. 1970: streznik tece v UTC, zato
       vmesnik uro, do katere koda velja, izpise iz nje, ne iz veljaDo. */
    public record Koda(String koda, int miza, LocalDateTime veljaDo, long veljaDoMs) {}

    /* Naprava je povezana: zeton dobi samo enkrat (v bazi je SHA-256). */
    public record Povezana(String zeton, int miza, String imeTurnirja, LocalDateTime veljaDo) {}

    /* Kar naprava vidi: svojo mizo in tekmo na njej (null = miza je prosta) ali ekipno
       srecanje (V82). casStreznika = ura streznika v milisekundah (naprava iz nje
       izracuna zamik). opomba = zakaj tekme na mizi naprava ne vodi (izklopljeno). */
    public record Stanje(int miza, String imeTurnirja, boolean vklopljeno, long casStreznika,
                         Tekma tekma, Srecanje srecanje, String opomba, Zadnja zadnja) {}

    /* Tekma na mizi z vsem, kar je na zaslonu sodnika. potek = zadnje stanje, ki ga
       je dobil streznik (null = sodnik se ni zacel), razlicica = njegova razlicica. */
    public record Tekma(Long id, String kategorija, String del, int steviloNizov, int nizovZaZmago,
                        boolean dvojice, Igralec igralec1, Igralec igralec2, String sodnik,
                        LocalDateTime poklicanaOb, PotekDto potek, int razlicica,
                        /* kolikokrat je organizator med »ni prisel« izbral »Poklici se
                           enkrat« (V84): naprava iz njega in poteka ve, ali caka na
                           igralca ali na odlocitev organizatorja */
                        int ponovniKlici) {}

    /* ime je prazno pri paru (priimek nosi oba: »Novak / Kos«). */
    public record Igralec(String ime, String priimek, String klub) {}

    /* Ekipno srecanje na mizi (V82). Stran 1 je domaca ekipa (prva prijava tekme).
       postava = null, ko postava ze je; sicer izbira iz kadra za sodnika. igre = tekme
       srecanja po vrsti (prazno, dokler ni postave). prag = zmag za konec srecanja
       (null = odigrajo se vse). */
    public record Srecanje(Long idTekme, Long idSrecanja, String kategorija, String del,
                           String ekipa1, String ekipa2, Integer prag, int dobljene1, int dobljene2,
                           int steviloNizov, int nizovZaZmago, Integer miza, Integer miza2,
                           PostavaIzbira postava, List<Igra> igre) {}

    /* Mesta postave po formatu in kadra obeh ekip. izbiraDvojice = par za dvojice
       je treba izbrati (sicer igrata oba igralca strani). */
    public record PostavaIzbira(List<String> mesta1, List<String> mesta2, boolean imaDvojice,
                                boolean izbiraDvojice, List<Clan> kader1, List<Clan> kader2) {}

    public record Clan(Long id, String ime, String priimek) {}

    /* Tekma srecanja. stanje: CAKA, KONCANA, NEODIGRANA. miza = miza, ki jo vodi (null =
       se ni zacela); potek in razlicica kot pri tekmi. */
    public record Igra(Long id, int zaporedje, String oznaka, boolean dvojice, Igralec igralec1,
                       Igralec igralec2, String stanje, int nizi1, int nizi2, Integer miza,
                       PotekDto potek, int razlicica) {}

    /* Zadnja tekma (ali ekipno srecanje), ki jo je ta naprava koncala (potrditev na
       zaslonu cakanja). Pri ekipnem so stevila dobljene tekme. brezBoja = organizator jo
       je vpisal brez boja, ker igralca ni bilo (V84): nizi so tedaj pripisani. */
    public record Zadnja(Long idTekme, String igralec1, String igralec2, int nizi1, int nizi2,
                         boolean ekipno, boolean brezBoja) {}

    /* Potek sprejet: razlicica, ki jo ima streznik (lahko je visja od poslane, ce je
       medtem pisala druga naprava). */
    public record Sprejeto(int razlicica) {}

    /* Stanje naprave mize na strani Mize. stanje: POVEZANA ali KODA (koda caka na
       napravo); povezanaOb/zadnjiStikOb za opozorilo »brez povezave«; prikaz in
       skritaOb za opozorilo »Turnirko ni na zaslonu« in nepripravljeno tablico (V82). */
    public record Mize(int miza, String stanje, String opis, LocalDateTime povezanaOb,
                       LocalDateTime zadnjiStikOb, LocalDateTime kodaVeljaDo, String prikaz,
                       LocalDateTime skritaOb) {}

    /* Ekipno srecanje v igri na strani Mize (V82): dobljene tekme in tekme, ki jih zdaj
       vodijo naprave miz (s potekom). */
    public record EkipnoNaMizah(int dobljene1, int dobljene2, List<IgraNaMizi> igre) {}

    public record IgraNaMizi(int miza, String oznaka, String priimek1, String priimek2, PotekDto potek,
                             LocalDateTime potekOb) {}

    /* Tekma v igri za gledalce (javno): miza, imena, nizi in tocke iz poteka. Pri
       ekipnem srecanju (V82) sta imeni ekipi, dobljene1/2 dobljene tekme in igre tekme
       srecanja, ki se zdaj igrajo (nizi pri tekmi turnirja so tedaj prazni). */
    public record VZivo(Long idTekme, Long idDogodka, String kategorija, String del, Integer miza,
                        String ime1, String ime2, List<NizVnos> nizi, NizVnos tocke, Integer servis,
                        boolean igraSe, LocalDateTime poklicanaOb, Integer dobljene1, Integer dobljene2,
                        List<IgraVZivo> igre) {}

    public record IgraVZivo(int miza, String oznaka, String ime1, String ime2, List<NizVnos> nizi,
                            NizVnos tocke, Integer servis) {}
}
