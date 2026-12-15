/* Dostop do prijav na dogodke.

   Vsaka poizvedba, ki gre v DTO, mora vnaprej naloziti TUDI drugega igralca
   para (igralec2, klubObPrijavi2) in EKIPO s klubom - pri dvojicah je prijava
   par, pri ekipnem dogodku ekipa, in bi del izpisa sicer sprozil leno
   nalaganje izven transakcije.

   Vez na igralca je pri seznamih prijav LEVA: ekipna prijava igralca nima in
   notranji stik bi celo ekipo tiho izpustil iz mreze in skupin (V28). */
package si.turnirko.repozitoriji;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import si.turnirko.modeli.Prijava;

public interface PrijavaRepozitorij extends JpaRepository<Prijava, Long> {

    /* Prijava igralca na dogodek, ne glede na status (baza ima UNIQUE
       dogodek+igralec, zato je kvecjemu ena). Sluzi ponovni prijavi: ce je
       igralec odjavljen, se obstojeci zapis aktivira, ne podvaja. Igralec in
       klub sta nalozena vnaprej, ker gre rezultat takoj v DTO.

       Isce SAMO po nosilcu prijave; kdo nastopa kot soigralec para, pove
       najdiPoSoigralcu. */
    @Query("""
            SELECT p FROM Prijava p
            JOIN FETCH p.igralec
            LEFT JOIN FETCH p.igralec2
            LEFT JOIN FETCH p.klubObPrijavi
            LEFT JOIN FETCH p.klubObPrijavi2
            WHERE p.dogodek.id = :idDogodek AND p.igralec.id = :idIgralec
            """)
    Optional<Prijava> najdiZaDogodekInIgralca(Long idDogodek, Long idIgralec);

    /* Prijava, v kateri je dani igralec SOIGRALEC para. Skupaj z zgornjo
       poizvedbo pove, ali igralec na dogodku ze kje nastopa. */
    @Query("""
            SELECT p FROM Prijava p
            JOIN FETCH p.igralec
            LEFT JOIN FETCH p.igralec2
            LEFT JOIN FETCH p.klubObPrijavi
            LEFT JOIN FETCH p.klubObPrijavi2
            WHERE p.dogodek.id = :idDogodek AND p.igralec2.id = :idIgralec
            """)
    Optional<Prijava> najdiPoSoigralcu(Long idDogodek, Long idIgralec);

    /* Vse prijave dogodka z igralci (ekipami) in klubi v eni poizvedbi.
       Urejene po priimku igralca oz. imenu ekipe v slovenski abecedi - to uredi
       Java, ker SQLite besedilo primerja po kodnih tockah (Č, Š, Ž za Z). */
    default List<Prijava> najdiZaDogodek(Long idDogodek) {
        List<Prijava> prijave = new ArrayList<>(najdiZaDogodekNeurejene(idDogodek));
        prijave.sort(Prijava.PO_ABECEDI);
        return prijave;
    }

    /* Le za najdiZaDogodek(): vrstni red je vrstni red vpisa. */
    @Query("""
            SELECT p FROM Prijava p
            LEFT JOIN FETCH p.igralec
            LEFT JOIN FETCH p.igralec2
            LEFT JOIN FETCH p.ekipa e LEFT JOIN FETCH e.klub
            LEFT JOIN FETCH p.klubObPrijavi
            LEFT JOIN FETCH p.klubObPrijavi2
            WHERE p.dogodek.id = :idDogodek
            ORDER BY p.id
            """)
    List<Prijava> najdiZaDogodekNeurejene(Long idDogodek);

    /* Prijave dogodka z danim statusom (za zreb: PRIJAVLJEN).
       Klub je nalozen vnaprej, ker gredo ustvarjene tekme takoj v DTO. */
    @Query("""
            SELECT p FROM Prijava p
            LEFT JOIN FETCH p.igralec
            LEFT JOIN FETCH p.igralec2
            LEFT JOIN FETCH p.ekipa e LEFT JOIN FETCH e.klub
            LEFT JOIN FETCH p.klubObPrijavi
            LEFT JOIN FETCH p.klubObPrijavi2
            WHERE p.dogodek.id = :idDogodek AND p.status = :status
            """)
    List<Prijava> najdiZaDogodekSStatusom(Long idDogodek, Prijava.StatusPrijave status);

    /* Ekipna prijava dane ekipe (ekipa je na dogodku prijavljena natanko enkrat). */
    @Query("""
            SELECT p FROM Prijava p
            JOIN FETCH p.ekipa e LEFT JOIN FETCH e.klub
            JOIN FETCH p.dogodek d JOIN FETCH d.turnir
            WHERE e.id = :idEkipa
            """)
    Optional<Prijava> najdiZaEkipo(Long idEkipa);

    /* Stevilo prijavljenih po turnirjih: [idTurnir, prijav]. Odjavljeni ne
       stejejo - so mehak izbris in ne igrajo. Ena skupinska poizvedba za cel
       seznam turnirjev.

       Steje se PRIJAVA (torej par ali ekipa kot ena enota), ne glave igralcev:
       stevec stoji ob mrezi in mora povedati, koliko je tekmovalcev v njej. */
    @Query("""
            SELECT p.dogodek.turnir.id, COUNT(p) FROM Prijava p
            WHERE p.status <> :odjavljen
            GROUP BY p.dogodek.turnir.id
            """)
    List<Object[]> stejPoTurnirjih(Prijava.StatusPrijave odjavljen);

    /* Isto za EN turnir (njegova stran): najvec ena vrstica. */
    @Query("""
            SELECT p.dogodek.turnir.id, COUNT(p) FROM Prijava p
            WHERE p.status <> :odjavljen AND p.dogodek.turnir.id = :idTurnir
            GROUP BY p.dogodek.turnir.id
            """)
    List<Object[]> stejZaTurnir(Long idTurnir, Prijava.StatusPrijave odjavljen);

    /* Isto po dogodkih enega turnirja: [idDogodek, prijav]. */
    @Query("""
            SELECT p.dogodek.id, COUNT(p) FROM Prijava p
            WHERE p.dogodek.turnir.id = :idTurnir AND p.status <> :odjavljen
            GROUP BY p.dogodek.id
            """)
    List<Object[]> stejPoDogodkihTurnirja(Long idTurnir, Prijava.StatusPrijave odjavljen);

    /* Zmagovalci (1. mesto) po turnirjih: [idTurnir, ime, priimek, ime2,
       priimek2, imeEkipe]. Zakljucen turnir se v seznamu bere po zmagovalcu,
       ne po fazi; turnir z vec dogodki jih ima vec, klicatelj vzame prvega.
       Polji 3-4 sta zapolnjeni pri dvojicah - zmagovalec je par, ne igralec -,
       zadnje pa pri ekipnem dogodku (tam sta ime in priimek prazna). */
    @Query("""
            SELECT p.dogodek.turnir.id, i.ime, i.priimek, i2.ime, i2.priimek,
                   COALESCE(e.ime, CONCAT(ek.ime, ' ', e.zaporedna)) FROM Prijava p
            LEFT JOIN p.igralec i
            LEFT JOIN p.igralec2 i2
            LEFT JOIN p.ekipa e LEFT JOIN e.klub ek
            WHERE p.koncnoMesto = 1
            ORDER BY p.dogodek.id, p.id
            """)
    List<Object[]> zmagovalciPoTurnirjih();

    /* Isto za EN turnir (njegova stran), v istem vrstnem redu. */
    @Query("""
            SELECT p.dogodek.turnir.id, i.ime, i.priimek, i2.ime, i2.priimek,
                   COALESCE(e.ime, CONCAT(ek.ime, ' ', e.zaporedna)) FROM Prijava p
            LEFT JOIN p.igralec i
            LEFT JOIN p.igralec2 i2
            LEFT JOIN p.ekipa e LEFT JOIN e.klub ek
            WHERE p.koncnoMesto = 1 AND p.dogodek.turnir.id = :idTurnir
            ORDER BY p.dogodek.id, p.id
            """)
    List<Object[]> imenaZmagovalcevTurnirja(Long idTurnir);

    /* Zmagovalci zakljucenih dogodkov enega turnirja: [idDogodek, ime, priimek,
       ime2, priimek2, imeEkipe] - vrstica kategorije na strani turnirja. Za razliko
       od zmagovalciTurnirja zajame tudi ekipne dogodke. */
    @Query("""
            SELECT p.dogodek.id, i.ime, i.priimek, i2.ime, i2.priimek,
                   COALESCE(e.ime, CONCAT(ek.ime, ' ', e.zaporedna)) FROM Prijava p
            LEFT JOIN p.igralec i
            LEFT JOIN p.igralec2 i2
            LEFT JOIN p.ekipa e LEFT JOIN e.klub ek
            WHERE p.koncnoMesto = 1 AND p.dogodek.turnir.id = :idTurnir
              AND p.dogodek.status = si.turnirko.modeli.StatusTekmovanja.ZAKLJUCEN
            ORDER BY p.dogodek.id, p.id
            """)
    List<Object[]> zmagovalciDogodkovTurnirja(Long idTurnir);

    /* Zmagovalci zakljucenih dogodkov turnirjev, ki so se igrali v obdobju (oba
       dneva vkljucno): [idTurnir, imeTurnirja, datumZacetka, datumKonca, idDogodek,
       imeDogodka, ime, priimek, ime2, priimek2, imeEkipe] - "Zadnji izidi" domace
       strani. */
    @Query("""
            SELECT t.id, t.ime, t.datumZacetka, t.datumKonca, d.id, d.ime,
                   i.ime, i.priimek, i2.ime, i2.priimek,
                   COALESCE(e.ime, CONCAT(ek.ime, ' ', e.zaporedna)) FROM Prijava p
            JOIN p.dogodek d JOIN d.turnir t
            LEFT JOIN p.igralec i
            LEFT JOIN p.igralec2 i2
            LEFT JOIN p.ekipa e LEFT JOIN e.klub ek
            WHERE p.koncnoMesto = 1
              AND d.status = si.turnirko.modeli.StatusTekmovanja.ZAKLJUCEN
              AND t.datumZacetka <= :doKdaj
              AND COALESCE(t.datumKonca, t.datumZacetka) >= :od
            ORDER BY t.id, d.id, p.id
            """)
    List<Object[]> zmagovalciTurnirjevVObdobju(LocalDate od, LocalDate doKdaj);

    /* Zmagovalci (1. mesto) posameznih dogodkov ENEGA turnirja, z imenom
       dogodka - za vrstico "Prvi naslov" na zavihku statistike. Pri dvojicah
       je zmagovalec par, zato je nalozen tudi soigralec. Ekipni dogodki
       izpadejo (stik na igralca je notranji): naslov ekipe ni naslov igralca. */
    @Query("""
            SELECT p FROM Prijava p
            JOIN FETCH p.dogodek d
            JOIN FETCH p.igralec
            LEFT JOIN FETCH p.igralec2
            WHERE d.turnir.id = :idTurnir AND p.koncnoMesto = 1
            ORDER BY d.id, p.id
            """)
    List<Prijava> zmagovalciTurnirja(Long idTurnir);

    /* Vsi naslovi (1. mesto) danih igralcev: [idIgralca, idSoigralca,
       idTurnirja, datumZacetkaTurnirja]. Igralec je lahko v katerem koli od
       obeh mest prijave (pri dvojicah je soigralec v drugem), zato vrnemo obe
       polji in klicatelj pogleda tisto, ki ga zanima. Datum je v izbiri, ker
       je "prvi naslov" vprasanje o casu in ne o stevilu naslovov.

       Vez na soigralca mora biti IZRECNO LEVA: pri posamicni prijavi je
       igralec2 prazen, pisava "p.igralec2.id" pa v JPQL pomeni notranji stik
       in bi tiho izpustila vse posamicne naslove - torej ravno tiste, ki jih
       vrstica najveckrat pokaze. Ekipne prijave izpadejo po notranjem stiku
       na igralca. */
    @Query("""
            SELECT i.id, i2.id, t.id, t.datumZacetka FROM Prijava p
            JOIN p.dogodek d JOIN d.turnir t
            JOIN p.igralec i
            LEFT JOIN p.igralec2 i2
            WHERE p.koncnoMesto = 1
              AND (i.id IN :idjiIgralcev OR i2.id IN :idjiIgralcev)
            """)
    List<Object[]> naslovi(List<Long> idjiIgralcev);

    /* Ena prijava z igralcema (ekipo) in kluboma - za izpis po odjavi oz. povezavi. */
    @Query("""
            SELECT p FROM Prijava p
            LEFT JOIN FETCH p.igralec
            LEFT JOIN FETCH p.igralec2
            LEFT JOIN FETCH p.ekipa e LEFT JOIN FETCH e.klub
            LEFT JOIN FETCH p.klubObPrijavi
            LEFT JOIN FETCH p.klubObPrijavi2
            WHERE p.id = :id
            """)
    Optional<Prijava> najdiZIgralcem(Long id);

    /* Datumi turnirjev, na katerih je igralec nastopil posamicno ali v paru -
       uvoz po njih presodi, ali je dogodek najnovejsi nastop (in klub igralca
       sme zamenjati). */
    @Query("""
            SELECT t.datumZacetka FROM Prijava p JOIN p.dogodek d JOIN d.turnir t
            WHERE p.igralec.id = :idIgralec OR p.igralec2.id = :idIgralec
            """)
    List<java.time.LocalDate> datumiNastopov(Long idIgralec);

    /* Igralci prijav na izbrane turnirje kot [idTurnir, idIgralec] - nosilec
       prijave in (pri dvojicah) soigralec, brez odjavljenih. Ekipne prijave
       igralca nimajo (glej KaderEkipeRepozitorij.igralciEkipnihTurnirjev).
       Pot ".id" bere tuji kljuc brez stika, zato pogoj IS NOT NULL. */
    @Query("""
            SELECT DISTINCT p.dogodek.turnir.id, p.igralec.id FROM Prijava p
            WHERE p.dogodek.turnir.id IN :idjiTurnirjev
              AND p.status <> :odjavljen AND p.igralec IS NOT NULL
            """)
    List<Object[]> igralciTurnirjev(List<Long> idjiTurnirjev, Prijava.StatusPrijave odjavljen);

    @Query("""
            SELECT DISTINCT p.dogodek.turnir.id, p.igralec2.id FROM Prijava p
            WHERE p.dogodek.turnir.id IN :idjiTurnirjev
              AND p.status <> :odjavljen AND p.igralec2 IS NOT NULL
            """)
    List<Object[]> soigralciTurnirjev(List<Long> idjiTurnirjev, Prijava.StatusPrijave odjavljen);

    /* Turnirji, na katere je igralec prijavljen posamicno ali v paru, brez
       odjav - domaca stran po njih najde njegov zadnji in prihajajoci turnir. */
    @Query("""
            SELECT DISTINCT p.dogodek.turnir.id FROM Prijava p
            WHERE (p.igralec.id = :idIgralec OR p.igralec2.id = :idIgralec)
              AND p.status <> :odjavljen
            ORDER BY p.dogodek.turnir.id
            """)
    List<Long> turnirjiIgralca(Long idIgralec, Prijava.StatusPrijave odjavljen);

    /* Profil igralca: koliko udelezencev ima v vsakem dogodku posamezno koncno
       mesto (NULL = brez mesta). Iz tega profil pove "5. od 32" in deljeno
       mesto ("3.-4.") za vse kategorije igralca v eni poizvedbi.
       Vrstice so [idDogodek, koncnoMesto, stevilo]. */
    @Query("""
            SELECT p.dogodek.id, p.koncnoMesto, COUNT(p) FROM Prijava p
            WHERE p.dogodek.id IN :idjiDogodkov AND p.status <> :odjavljen
            GROUP BY p.dogodek.id, p.koncnoMesto
            """)
    List<Object[]> mestaPoDogodkih(Collection<Long> idjiDogodkov, Prijava.StatusPrijave odjavljen);

    /* Turnirji, na katerih so nastopili igralci danega kluba (razen igralca
       samega): "igrajo klubski kolegi" na domaci strani. Klub je posnetek ob
       prijavi - kdor je klub zamenjal, je bil takrat kolega drugih. */
    @Query("""
            SELECT DISTINCT p.dogodek.turnir.id FROM Prijava p
            WHERE p.klubObPrijavi.id = :idKlub AND p.status <> :odjavljen
              AND p.igralec.id <> :idIgralec
            ORDER BY p.dogodek.turnir.id
            """)
    List<Long> turnirjiKluba(Long idKlub, Long idIgralec, Prijava.StatusPrijave odjavljen);
}
