/* Odgovori za napravo mize in organizatorja (digitalno vodenje, NapraveStoritev). */
package si.turnirko.dto;

import java.time.LocalDateTime;
import java.util.List;

public final class NapravaDto {

    private NapravaDto() {}

    /* Koda povezave za QR na strani Mize (8 znakov; velja 15 minut, enkratna). */
    public record Koda(String koda, int miza, LocalDateTime veljaDo) {}

    /* Naprava je povezana: zeton dobi samo enkrat (v bazi je SHA-256). */
    public record Povezana(String zeton, int miza, String imeTurnirja, LocalDateTime veljaDo) {}

    /* Kar naprava vidi: svojo mizo in tekmo na njej (null = miza je prosta).
       casStreznika = ura streznika v milisekundah (naprava iz nje izracuna zamik).
       opomba = zakaj tekme na mizi naprava ne vodi (ekipno srecanje, izklopljeno). */
    public record Stanje(int miza, String imeTurnirja, boolean vklopljeno, long casStreznika,
                         Tekma tekma, String opomba, Zadnja zadnja) {}

    /* Tekma na mizi z vsem, kar je na zaslonu sodnika. potek = zadnje stanje, ki ga
       je dobil streznik (null = sodnik se ni zacel), razlicica = njegova razlicica. */
    public record Tekma(Long id, String kategorija, String del, int steviloNizov, int nizovZaZmago,
                        boolean dvojice, Igralec igralec1, Igralec igralec2, String sodnik,
                        LocalDateTime poklicanaOb, PotekDto potek, int razlicica) {}

    /* ime je prazno pri paru (priimek nosi oba: »Novak / Kos«). */
    public record Igralec(String ime, String priimek, String klub) {}

    /* Zadnja tekma, ki jo je ta naprava koncala (potrditev na zaslonu cakanja). */
    public record Zadnja(Long idTekme, String igralec1, String igralec2, int nizi1, int nizi2) {}

    /* Potek sprejet: razlicica, ki jo ima streznik (lahko je visja od poslane, ce je
       medtem pisala druga naprava). */
    public record Sprejeto(int razlicica) {}

    /* Stanje naprave mize na strani Mize. stanje: POVEZANA ali KODA (koda caka na
       napravo); povezanaOb/zadnjiStikOb za opozorilo »brez povezave«. */
    public record Mize(int miza, String stanje, String opis, LocalDateTime povezanaOb,
                       LocalDateTime zadnjiStikOb, LocalDateTime kodaVeljaDo) {}

    /* Tekma v igri za gledalce (javno): miza, imena, nizi in tocke iz poteka. */
    public record VZivo(Long idTekme, Long idDogodka, String kategorija, String del, Integer miza,
                        String ime1, String ime2, List<NizVnos> nizi, NizVnos tocke, Integer servis,
                        boolean igraSe, LocalDateTime poklicanaOb) {}
}
