/* Odgovori za napravo mize in organizatorja (digitalno vodenje, NapraveStoritev). */
package si.turnirko.dto;

import java.time.LocalDateTime;
import java.util.List;

import si.turnirko.modeli.NacinTablic;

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
       izracuna zamik). opomba = zakaj tekme na mizi naprava ne vodi (izklopljeno).
       Prosta miza (zaslon cakanja, lastnik 14. 12. 2026): prostaOdMs = konec zadnje
       tekme na mizi danes, sodnikNaslednje = porazenec, ki naj sodi naslednjo tekmo
       (»porazenec sodi«, isti izracun kot na strani Mize); oboje null, ko ni znano.
       porazenecSodi = turnir posamicne tekme na mizi ima vklopljeno »Porazenec sodi«:
       naprava tekmo zacne z vpisom niza, sicer z nacinom, ki ga je sodnik na njej izbral
       zadnji (lastnik 14. 12. 2026); pri srecanju in prosti mizi false.
       liga = ligaski vecer (V91): kaj je na paru miz tablice; pri turnirju null. */
    public record Stanje(int miza, String imeTurnirja, boolean vklopljeno, long casStreznika,
                         Tekma tekma, Srecanje srecanje, String opomba, Zadnja zadnja,
                         Long prostaOdMs, String sodnikNaslednje, boolean porazenecSodi, Liga liga) {

        public Stanje(int miza, String imeTurnirja, boolean vklopljeno, long casStreznika,
                      Tekma tekma, Srecanje srecanje, String opomba, Zadnja zadnja,
                      Long prostaOdMs, String sodnikNaslednje, boolean porazenecSodi) {
            this(miza, imeTurnirja, vklopljeno, casStreznika, tekma, srecanje, opomba, zadnja, prostaOdMs,
                    sodnikNaslednje, porazenecSodi, null);
        }

        public Stanje(int miza, String imeTurnirja, boolean vklopljeno, long casStreznika,
                      Tekma tekma, Srecanje srecanje, String opomba, Zadnja zadnja) {
            this(miza, imeTurnirja, vklopljeno, casStreznika, tekma, srecanje, opomba, zadnja, null, null, false);
        }
    }

    /* Tablica ligaskega vecera (V91). Par miz obsega miza1 in miza2. nacin = nacin
       srecanja, ki je na vrsti (null = nic vec ni na vrsti); pri SODNIK je srecanje v polju
       srecanje odgovora, pri ZAPISNIK v zapisnik. pise = ta tablica vpisuje; sicer zapisnik
       pise tablica mize piseMiza (v paru sta povezani dve). nato = naslednje na istem paru,
       zadnje = nazadnje koncano (izid na zaslonu po potrditvi). */
    public record Liga(int par, int miza1, int miza2, NacinTablic nacin, boolean pise, Integer piseMiza,
                       Zapisnik zapisnik, Napoved nato, ZadnjeSrecanje zadnje) {}

    /* Zapisnik na tablici. postava1/2 = ekipa je postavo vpisala; kdo je v njej, odgovor
       NE pove do razkritja. tekme so prazne, dokler postavi nista razkriti ali ju ni vpisal
       organizator; zacet = ekipi sta zapisnik odprli. stanje = zadnji osnutek s tablice
       (casi v uri streznika), razlicicaOdlocitev gre nazaj s potrditvijo. */
    public record Zapisnik(Long idSrecanja, String liga, String kolo, String ekipa1, String ekipa2,
                           int steviloNizov, int nizovZaZmago, Integer prag, List<String> mesta1,
                           List<String> mesta2, boolean imaDvojice, List<Clan> kader1, List<Clan> kader2,
                           boolean postava1, boolean postava2, boolean zacet, List<TekmaZapisnika> tekme,
                           ZapisnikTablice.Stanje stanje, int razlicica,
                           List<ZapisnikTablice.Odlocitev> odlocitve, int razlicicaOdlocitev,
                           VecerDto.Klic klic) {}

    /* Tekma zapisnika. uradna = izid je ze vpisal organizator, tablica ga ne spreminja. */
    public record TekmaZapisnika(Long id, int zaporedje, String oznaka, boolean dvojice, List<Long> igralca1,
                                 List<Long> igralca2, boolean uradna, int nizi1, int nizi2, List<NizVnos> nizi) {}

    /* ura = »19:45« ali null, ko ura srecanja ni dolocena. */
    public record Napoved(Long idSrecanja, String liga, String ekipa1, String ekipa2, String ura) {}

    /* prevzeto = zapisnik nadaljuje organizator (izid se ni koncen). */
    public record ZadnjeSrecanje(Long idSrecanja, String ekipa1, String ekipa2, int dobljene1, int dobljene2,
                                 long koncanoObMs, boolean prevzeto) {}

    /* Tekma na mizi z vsem, kar je na zaslonu sodnika. potek = zadnje stanje, ki ga
       je dobil streznik (null = sodnik se ni zacel), razlicica = njegova razlicica. */
    public record Tekma(Long id, String kategorija, String del, int steviloNizov, int nizovZaZmago,
                        boolean dvojice, Igralec igralec1, Igralec igralec2, String sodnik,
                        LocalDateTime poklicanaOb, PotekDto potek, int razlicica,
                        /* kolikokrat je organizator med »ni prisel« izbral »Poklici se
                           enkrat« (V84): naprava iz njega in poteka ve, ali caka na
                           igralca ali na odlocitev organizatorja */
                        int ponovniKlici,
                        /* potek je iz klica, ki ga je organizator preklical: naprava ga ne
                           prevzame sama, sodnik izbere, ali nadaljuje ali zacne znova */
                        boolean prejsnjiKlic) {}

    /* ime je prazno pri paru (priimek nosi oba: »Novak / Kos«). */
    public record Igralec(String ime, String priimek, String klub) {}

    /* Ekipno srecanje na mizi (V82). Stran 1 je domaca ekipa (prva prijava tekme).
       postava = null, ko postava ze je; sicer izbira iz kadra za sodnika. igre = tekme
       srecanja po vrsti (prazno, dokler ni postave). prag = zmag za konec srecanja
       (null = odigrajo se vse). Ligasko srecanje (V91) nima idTekme in izbire postave:
       brez postave so igre prazne in tablica caka na organizatorja. */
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
       je vpisal brez boja, ker igralca ni bilo (V84): nizi so tedaj pripisani.
       Listek na zaslonu cakanja (lastnik 14. 12. 2026): kategorija in del, imeni s
       klubom, tocke nizov (uradne, tudi po popravku organizatorja; pri ekipnem in brez
       boja prazno), zmagovalec (1, 2; 0 = ni znan), predaja, kartoni s poteka naprave,
       kdaj je bil izid vpisan in koliko je tekma trajala (od ogrevanja ali prve tocke;
       null = ni znano). */
    public record Zadnja(Long idTekme, String igralec1, String igralec2, int nizi1, int nizi2,
                         boolean ekipno, boolean brezBoja,
                         String kategorija, String del, Igralec prvi, Igralec drugi,
                         List<NizVnos> tocke, int zmagovalec, boolean predaja,
                         boolean rumeni1, boolean rumeni2, int rdeci1, int rdeci2,
                         Long koncanaObMs, Long trajanjeMs) {}

    /* Potek sprejet: razlicica, ki jo ima streznik (lahko je visja od poslane, ce je
       medtem pisala druga naprava). */
    public record Sprejeto(int razlicica) {}

    /* Stanje naprave mize na strani Mize. stanje: POVEZANA ali KODA (koda caka na
       napravo); povezanaOb/zadnjiStikOb za opozorilo »brez povezave«; prikaz in
       skritaOb za opozorilo »Turnirko ni na zaslonu« in nepripravljeno tablico (V82);
       baterija in polniSe = zadnji javljeni podatek naprave (V87; null = ga ne pozna). */
    public record Mize(int miza, String stanje, String opis, LocalDateTime povezanaOb,
                       LocalDateTime zadnjiStikOb, LocalDateTime kodaVeljaDo, String prikaz,
                       LocalDateTime skritaOb, Integer baterija, Boolean polniSe) {}

    /* Ekipno srecanje v igri na strani Mize (V82): dobljene tekme in tekme, ki jih zdaj
       vodijo naprave miz (s potekom). */
    public record EkipnoNaMizah(int dobljene1, int dobljene2, List<IgraNaMizi> igre) {}

    public record IgraNaMizi(int miza, String oznaka, String priimek1, String priimek2, PotekDto potek,
                             LocalDateTime potekOb) {}

    /* Tekma v igri za gledalce (javno): miza, imena, nizi in tocke iz poteka. Pri
       ekipnem srecanju (V82) sta imeni ekipi, dobljene1/2 dobljene tekme in igre tekme
       srecanja, ki se zdaj igrajo (nizi pri tekmi turnirja so tedaj prazni).
       miza2 = druga miza ekipnega srecanja (sicer null): brez nje bi bila v dvorani
       videti prosta. priimek1/2 je kratko ime za mizo v dvorani (»Kokalj/Logar«, ime
       ekipe). minutOdKlica = cele minute od klica (null = klica ni): steje jih streznik,
       ker tece v UTC in brskalnik iz poklicanaOb ure klica ne more zanesljivo prebrati. */
    public record VZivo(Long idTekme, Long idDogodka, String kategorija, String del, Integer miza,
                        Integer miza2, String ime1, String ime2, String priimek1, String priimek2,
                        List<NizVnos> nizi, NizVnos tocke, Integer servis,
                        boolean igraSe, LocalDateTime poklicanaOb, Integer minutOdKlica,
                        Integer dobljene1, Integer dobljene2, List<IgraVZivo> igre) {}

    public record IgraVZivo(int miza, String oznaka, String ime1, String ime2, List<NizVnos> nizi,
                            NizVnos tocke, Integer servis) {}

    /* Mize dvorane za gledalce (javno): brez imen in podatkov drugih turnirjev. steviloMiz
       (null = mize niso nastavljene) in izklopljeneMize sta nastavitvi skupnih miz (V78),
       zasedeneDrugje so mize, na katerih zdaj igra drug turnir istih miz. */
    public record Dvorana(Integer steviloMiz, List<Integer> izklopljeneMize, List<Integer> zasedeneDrugje) {}
}
