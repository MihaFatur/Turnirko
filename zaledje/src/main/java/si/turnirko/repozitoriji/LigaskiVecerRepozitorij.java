/* Dostop do ligaskih vecerov (V91). */
package si.turnirko.repozitoriji;

import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import si.turnirko.modeli.LigaskiVecer;

public interface LigaskiVecerRepozitorij extends JpaRepository<LigaskiVecer, Long> {

    /* Odprti veceri in veceri od danega dne naprej, najnovejsi prvi. */
    @Query("""
            SELECT v FROM LigaskiVecer v
            WHERE v.zakljucenOb IS NULL OR v.datum >= :od
            ORDER BY v.datum DESC, v.id DESC
            """)
    List<LigaskiVecer> najdiOdprteInOd(LocalDate od);

    @Query("SELECT v FROM LigaskiVecer v WHERE v.datum = :datum AND v.zakljucenOb IS NULL ORDER BY v.id")
    List<LigaskiVecer> odprtiNaDan(LocalDate datum);
}
