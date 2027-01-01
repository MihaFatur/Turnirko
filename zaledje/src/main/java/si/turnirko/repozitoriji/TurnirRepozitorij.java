/* Dostop do turnirjev.

   POZOR: kontrolerji pretvarjajo entitete v DTO-je IZVEN transakcije,
   zato morajo biti kraj IN lastnistvo (klub lastnik, ustvaril) nalozeni ze v
   poizvedbi ("join fetch") - sicer dostop do njih sprozi
   LazyInitializationException. */
package si.turnirko.repozitoriji;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import si.turnirko.modeli.StatusTekmovanja;
import si.turnirko.modeli.Turnir;

public interface TurnirRepozitorij extends JpaRepository<Turnir, Long> {

    /* Prazni turnirji iz koledarja, ki jih sme prevzeti uvoz iz Stupe
       (PrevzemKoledarja): brez vira, v danem stanju (PRIPRAVA), brez dogodkov,
       z zacetkom v danem obdobju. */
    @Query("""
            SELECT t FROM Turnir t
            LEFT JOIN FETCH t.kraj
            LEFT JOIN FETCH t.ustvaril
            WHERE t.vir IS NULL AND t.status = :status
              AND t.datumZacetka BETWEEN :od AND :doKdaj
              AND NOT EXISTS (SELECT d.id FROM Dogodek d WHERE d.turnir = t)
            ORDER BY t.datumZacetka, t.id
            """)
    List<Turnir> prazniBrezVira(LocalDate od, LocalDate doKdaj, StatusTekmovanja status);

    /* Prijavljeni igralci turnirjev, vodenih v Turnirku (brez vira), v danem obdobju:
       [id turnirja, ime turnirja, ime, priimek]. Samodejni uvoz po njih prepozna, da je
       dogodek pri Stupi v Turnirku ze odigran. */
    @Query("""
            SELECT DISTINCT t.id, t.ime, i.ime, i.priimek
            FROM Prijava p JOIN p.dogodek d JOIN d.turnir t
            JOIN Igralec i ON i = p.igralec OR i = p.igralec2
            WHERE t.vir IS NULL AND t.datumZacetka <= :doKdaj
              AND COALESCE(t.datumKonca, t.datumZacetka) >= :od
            """)
    List<Object[]> prijavljeniVodenih(LocalDate od, LocalDate doKdaj);

    /* Isto za ekipne turnirje: igralci so v kadrih ekip. */
    @Query("""
            SELECT DISTINCT t.id, t.ime, i.ime, i.priimek
            FROM KaderEkipe k JOIN k.ekipa e JOIN e.dogodek d JOIN d.turnir t JOIN k.igralec i
            WHERE t.vir IS NULL AND t.datumZacetka <= :doKdaj
              AND COALESCE(t.datumKonca, t.datumZacetka) >= :od
            """)
    List<Object[]> kadriVodenih(LocalDate od, LocalDate doKdaj);

    /* Vsi turnirji s krajem in lastnistvom, najnovejsi najprej. Cas nastanka
       je pri uvozenih turnirjih isti za stotine zapisov (uvoz v enem dnevu),
       zato id odloci izenacene - brez njega bi PostgreSQL vrnil poljuben red. */
    @Query("""
            SELECT t FROM Turnir t
            LEFT JOIN FETCH t.kraj
            LEFT JOIN FETCH t.klubLastnik
            LEFT JOIN FETCH t.ustvaril
            LEFT JOIN FETCH t.logotip
            ORDER BY t.ustvarjenOb DESC, t.id
            """)
    List<Turnir> najdiVseSKrajem();

    @Query("""
            SELECT t FROM Turnir t
            LEFT JOIN FETCH t.kraj
            LEFT JOIN FETCH t.klubLastnik
            LEFT JOIN FETCH t.ustvaril
            LEFT JOIN FETCH t.logotip
            WHERE t.id = :id
            """)
    Optional<Turnir> najdiSKrajem(Long id);

    /* Turnirji, ki se dotikajo obdobja - dovolj je, da vanj sega en sam dan.
       Turnir brez datuma zacetka v koledar ne sodi (nekaj takih je v uvozeni
       zgodovini); tak ostane le v seznamu turnirjev.

       COALESCE, ker je datum konca neobvezen: enodnevni turnir ima samo
       zacetek in bi se s praznim koncem iz vsakega obdobja izpustil. */
    @Query("""
            SELECT t FROM Turnir t
            LEFT JOIN FETCH t.kraj
            LEFT JOIN FETCH t.klubLastnik
            WHERE t.datumZacetka IS NOT NULL
              AND t.datumZacetka <= :doKdaj
              AND COALESCE(t.datumKonca, t.datumZacetka) >= :od
            ORDER BY t.datumZacetka, t.id
            """)
    List<Turnir> najdiVObdobju(LocalDate od, LocalDate doKdaj);

    /* Turnirji, ki imajo zreb (dejanski V_TEKU), a se ne zacnejo do danes - gledalcu
       se kazejo "V pripravi" (StatusTekmovanja.zaPrikaz). Vrne samo id-je. */
    @Query("""
            SELECT t.id FROM Turnir t
            WHERE t.status = si.turnirko.modeli.StatusTekmovanja.V_TEKU
              AND t.datumZacetka > :danes
            """)
    List<Long> idjiZrebanihPrihodnjih(LocalDate danes);

    // ---------- Lastnistvo (za preverjanje pravice organizatorja) ----------
    // Vse variante nalozijo ustvaril + klubLastnik; po njiju LastnistvoStoritev
    // razsodi, kdo sme urejati. Otroske poti (dogodek/prijava/tekma) razresijo
    // pripadajoci turnir, da preverba deluje na vseh vstopnih tockah.

    @Query("""
            SELECT t FROM Turnir t
            LEFT JOIN FETCH t.ustvaril
            LEFT JOIN FETCH t.klubLastnik
            WHERE t.id = :id
            """)
    Optional<Turnir> najdiZLastnistvom(Long id);

    /* Turnirji s skupnimi mizami (V78): glavni in njegovi clani, glavni prvi, nato po
       datumu in id. Z lastnistvom, ker storitev preveri dostop do vsakega. */
    @Query("""
            SELECT t FROM Turnir t
            LEFT JOIN FETCH t.ustvaril
            LEFT JOIN FETCH t.klubLastnik
            WHERE t.id = :idGlavni OR t.idSkupneMize = :idGlavni
            ORDER BY CASE WHEN t.id = :idGlavni THEN 0 ELSE 1 END, t.datumZacetka, t.id
            """)
    List<Turnir> skupneMize(Long idGlavni);

    /* Glavni turnir skupnih miz, kot je v bazi zdaj (po zaklepu: povezava se je
       lahko vmes spremenila). Prazno, ce turnirja ni. */
    @Query("SELECT COALESCE(t.idSkupneMize, t.id) FROM Turnir t WHERE t.id = :id")
    Optional<Long> idGlavnegaZaMize(Long id);

    /* Id-ji vseh turnirjev v skupinah skupnih miz danih glavnih (zaklep pred povezavo). */
    @Query("SELECT t.id FROM Turnir t WHERE t.id IN :glavni OR t.idSkupneMize IN :glavni")
    List<Long> idjiSkupnihMiz(java.util.Collection<Long> glavni);

    @Query("""
            SELECT t FROM Dogodek d JOIN d.turnir t
            LEFT JOIN FETCH t.ustvaril
            LEFT JOIN FETCH t.klubLastnik
            WHERE d.id = :idDogodek
            """)
    Optional<Turnir> najdiZLastnistvomPoDogodku(Long idDogodek);

    @Query("""
            SELECT t FROM Prijava p JOIN p.dogodek d JOIN d.turnir t
            LEFT JOIN FETCH t.ustvaril
            LEFT JOIN FETCH t.klubLastnik
            WHERE p.id = :idPrijava
            """)
    Optional<Turnir> najdiZLastnistvomPoPrijavi(Long idPrijava);

    @Query("""
            SELECT t FROM Tekma tk JOIN tk.dogodek d JOIN d.turnir t
            LEFT JOIN FETCH t.ustvaril
            LEFT JOIN FETCH t.klubLastnik
            WHERE tk.id = :idTekma
            """)
    Optional<Turnir> najdiZLastnistvomPoTekmi(Long idTekma);

    /* Turnir ekipne tekme, katere izid je dano srecanje (prazno pri ligi). */
    @Query("""
            SELECT t FROM Srecanje s JOIN s.tekma tk JOIN tk.dogodek d JOIN d.turnir t
            LEFT JOIN FETCH t.ustvaril
            LEFT JOIN FETCH t.klubLastnik
            WHERE s.id = :idSrecanje
            """)
    Optional<Turnir> najdiZLastnistvomPoSrecanju(Long idSrecanje);

    @Query("""
            SELECT t FROM TekmaSrecanja ts JOIN ts.srecanje s JOIN s.tekma tk
            JOIN tk.dogodek d JOIN d.turnir t
            LEFT JOIN FETCH t.ustvaril
            LEFT JOIN FETCH t.klubLastnik
            WHERE ts.id = :idTekma
            """)
    Optional<Turnir> najdiZLastnistvomPoTekmiSrecanja(Long idTekma);

    @Query("""
            SELECT t FROM Ekipa e JOIN e.dogodek d JOIN d.turnir t
            LEFT JOIN FETCH t.ustvaril
            LEFT JOIN FETCH t.klubLastnik
            WHERE e.id = :idEkipa
            """)
    Optional<Turnir> najdiZLastnistvomPoEkipi(Long idEkipa);

    @Query("""
            SELECT t FROM KaderEkipe k JOIN k.ekipa e JOIN e.dogodek d JOIN d.turnir t
            LEFT JOIN FETCH t.ustvaril
            LEFT JOIN FETCH t.klubLastnik
            WHERE k.id = :idKader
            """)
    Optional<Turnir> najdiZLastnistvomPoKadru(Long idKader);

    /* Nezakljuceni turnirji s stikalom »Sodniki slikajo listke« - izklop branja na
       racunu organizatorja pregleda, katerim ga mora ugasniti (DostopDoBranja). */
    @Query("""
            SELECT t FROM Turnir t
            LEFT JOIN FETCH t.ustvaril
            LEFT JOIN FETCH t.klubLastnik
            WHERE t.sodnikiListki IS NOT NULL
              AND t.status <> si.turnirko.modeli.StatusTekmovanja.ZAKLJUCEN
            ORDER BY t.id
            """)
    List<Turnir> najdiKjerSodnikiSlikajo();

    /* Vsi turnirji, ki jih je racun USTVARIL ali mu jih je admin DODELIL (ne tudi
       klubski), s krajem - vir organizatorskega pregleda. Isto merilo kot meja
       paketa (ustvaril + dodeljeno), ne kot pravica urejanja (ta zajame se
       klub). Vrstni red ni zagotovljen. */
    @Query("""
            SELECT t FROM Turnir t
            LEFT JOIN FETCH t.kraj
            WHERE t.ustvaril.id = :idRacun
               OR t.id IN (SELECT d.idTurnir FROM DostopOrganizatorja d
                           WHERE d.idRacun = :idRacun AND d.idTurnir IS NOT NULL)
            """)
    List<Turnir> najdiZaOrganizatorja(Long idRacun);

    /* Koliko turnirjev nosi sliko kot logotip (V54; glej LigaRepozitorij). */
    long countByLogotipId(Long idSlika);
}
