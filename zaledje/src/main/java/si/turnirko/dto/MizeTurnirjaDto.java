/* Stran Mize (M1, M2; docs/pravila/mize.md): nastavitve miz turnirja, stanje vsake
   mize, cakajoci sodniki in pripravljene tekme v vrstnem redu predloga. Samo za
   organizatorja turnirja in admina (MizeStoritev, VarnostneNastavitve).

   Skupne mize (V78): ce si turnir deli mize z drugimi turnirji (ista dvorana), so
   nastavitve, mize in vrsta skupne za vse - stran Mize kateregakoli od njih kaze isto. */
package si.turnirko.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import si.turnirko.modeli.StatusTekmovanja;

public record MizeTurnirjaDto(
        Long idTurnir,
        String imeTurnirja,
        /* null = mize niso nastavljene (klic ni mogoc) */
        Integer steviloMiz,
        List<Integer> izklopljeneMize,
        boolean porazenecSodi,
        int pocitekMin,
        /* nacin vodenja »naprave na mizah« (V81) */
        boolean napraveNaMizah,
        /* vsaj ena kategorija turnirjev s skupnimi mizami tece */
        boolean dogodkiVTeku,
        /* minute igre in pocitka vmesnik racuna od ure streznika, ne prenosnika */
        LocalDateTime casStreznika,
        /* isti trenutek v milisekundah od 1. 1. 1970: casovniki naprav (PotekDto) so v
           milisekundah, streznik pa tece v UTC, zato zamik ure vmesnik racuna iz tega */
        long casStreznikaMs,
        List<MizaDto> mize,
        /* pripravljene tekme vseh kategorij v teku, po vrsti predloga */
        List<KandidatDto> kandidati,
        /* vrsto je uredil organizator (vsaj ena tekma vrste je v rocnem vrstnem redu) */
        boolean rocniVrstniRed,
        /* okence »Prosti za sojenje«: kdo ima najvec casa, po vrsti (ProstiSodniki) */
        List<ProstSodnikDto> prostiSodniki,
        SkupneMizeDto skupne
) {

    /* tekma = kar se igra na mizi (prazno pri prosti in izklopljeni); prostaOd =
       konec zadnje tekme na prosti mizi (prazno, ce se ni bila v rabi);
       cakajociSodnik = porazenec zadnje tekme, ki naj sodi naslednjo; predlogi =
       id-ji tekem (prvi je predlog za to mizo). */
    public record MizaDto(int stevilka, boolean izklopljena, TekmaMizeDto tekma,
                          LocalDateTime prostaOd, OsebaDto cakajociSodnik, List<Long> predlogi,
                          /* naprava mize (V81; null = ni povezane naprave ne kode) */
                          NapravaDto.Mize naprava) {}

    /* Tekma z vsem, kar potrebuje stran Mize: TekmaDto (okno za vnos izida),
       kategorija in del (»Skupina B«, »polfinale«), klic in osebe (id-ji igralcev,
       da vmesnik ve, ali predlagani sodnik igra v tej tekmi). Turnir loci enako
       imenovane kategorije turnirjev s skupnimi mizami. */
    public record TekmaMizeDto(TekmaDto tekma, Long idDogodka, String imeDogodka, String del,
                               boolean ekipno, Long idSrecanje, Integer miza, Integer miza2,
                               LocalDateTime poklicanaOb, OsebaDto sodnik, List<Long> osebe,
                               Long idTurnir, String imeTurnirja,
                               /* stanje tekme z naprave mize (V81; null = naprava ga ni poslala);
                                  potekOb = cas prejema, zacetekOb = zacetek igre */
                               PotekDto potek, LocalDateTime potekOb, LocalDateTime zacetekOb,
                               /* »Poklici se enkrat« organizatorja med igralcevim »ni prisel«
                                  (V84; 0 brez poteka) */
                               int ponovniKlici,
                               /* ekipno srecanje v igri (V82): dobljene tekme in tekme, ki jih
                                  vodijo naprave miz (null pri posamicni tekmi) */
                               NapravaDto.EkipnoNaMizah ekipnoNaMizah) {}

    /* zaseden = kdo od udelezencev zdaj igra ali sodi (tekma ni predlagana, sme pa
       se poklicati); razlogi so kratke opombe za organizatorja. */
    public record KandidatDto(TekmaMizeDto tekma, boolean zaseden, List<String> razlogi) {}

    public record OsebaDto(Long id, String ime) {}

    /* prostMinut = ocena do naslednje tekme (null = igralec nima vec tekem). */
    public record ProstSodnikDto(OsebaDto oseba, Integer prostMinut) {}

    /* Turnirji, ki si delijo mize (glavni prvi; en sam = ni povezave), in kategorije
       vseh v vrstnem redu kola, ki ga uporablja predlog. redNastavljen = organizator
       je kategorije razvrstil sam (sicer privzeti red po turnirju in nastanku). */
    public record SkupneMizeDto(List<TurnirMizDto> turnirji, List<KategorijaMizDto> kategorije,
                                boolean redNastavljen) {}

    public record TurnirMizDto(Long id, String ime, LocalDate datumZacetka) {}

    /* kola = kola skupin v vrstnem redu igranja (V80; prazno, dokler kategorija nima
       zreba skupin ali ni v teku); redKolNastavljen = organizator je kola razvrstil sam
       (sicer 1, 2, 3 ...). */
    public record KategorijaMizDto(Long idDogodka, String ime, Long idTurnir, String imeTurnirja,
                                   StatusTekmovanja status, boolean ekipno, List<Integer> kola,
                                   boolean redKolNastavljen) {}
}
