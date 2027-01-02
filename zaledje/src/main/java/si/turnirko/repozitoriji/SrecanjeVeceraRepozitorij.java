/* Dostop do razporeda ligaskega vecera (V91). */
package si.turnirko.repozitoriji;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import si.turnirko.modeli.SrecanjeVecera;

public interface SrecanjeVeceraRepozitorij extends JpaRepository<SrecanjeVecera, Long> {

    /* Razpored vecera: po parih miz in vrstnem redu, srecanja brez mize na koncu. */
    @Query("""
            SELECT sv FROM SrecanjeVecera sv WHERE sv.idVecer = :idVecer
            ORDER BY sv.par NULLS LAST, sv.vrstniRed, sv.id
            """)
    List<SrecanjeVecera> zaVecer(Long idVecer);

    /* Mesto srecanja v odprtem veceru (kvecjemu eno). */
    @Query("""
            SELECT sv FROM SrecanjeVecera sv, LigaskiVecer v
            WHERE v.id = sv.idVecer AND v.zakljucenOb IS NULL AND sv.idSrecanje = :idSrecanje
            """)
    Optional<SrecanjeVecera> vOdprtemVeceru(Long idSrecanje);

    /* Katera od srecanj so ze v kakem odprtem veceru. */
    @Query("""
            SELECT sv.idSrecanje FROM SrecanjeVecera sv, LigaskiVecer v
            WHERE v.id = sv.idVecer AND v.zakljucenOb IS NULL AND sv.idSrecanje IN :idji
            """)
    List<Long> zeVOdprtemVeceru(Collection<Long> idji);

    /* Zaceta srecanja lige v odprtih vecerih (gledalci, v zivo). */
    @Query("""
            SELECT sv FROM SrecanjeVecera sv, LigaskiVecer v, Srecanje s JOIN s.liga l
            WHERE v.id = sv.idVecer AND v.zakljucenOb IS NULL AND s.id = sv.idSrecanje
              AND l.id = :idLiga AND sv.zacetekOb IS NOT NULL
              AND s.status = si.turnirko.modeli.StatusSrecanja.POTEKA
            ORDER BY sv.par NULLS LAST, sv.vrstniRed, sv.id
            """)
    List<SrecanjeVecera> vZivoLige(Long idLiga);

    void deleteByIdVecer(Long idVecer);
}
