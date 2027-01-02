package si.turnirko.repozitoriji;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import si.turnirko.modeli.NapravaMize;

public interface NapravaMizeRepozitorij extends JpaRepository<NapravaMize, Long> {

    Optional<NapravaMize> findByKoda(byte[] koda);

    Optional<NapravaMize> findByZeton(byte[] zeton);

    /* Naprave in kode turnirjev skupnih miz, ki niso odklopljene (stanje miz na strani
       Mize, odklop ob novi povezavi). */
    @Query("""
            SELECT n FROM NapravaMize n
            WHERE n.idTurnir IN :idjiTurnirjev AND n.odklopljenaOb IS NULL
            ORDER BY n.miza, n.id
            """)
    List<NapravaMize> neodklopljene(@Param("idjiTurnirjev") Collection<Long> idjiTurnirjev);

    /* Isto za ligaski vecer (V91). */
    @Query("""
            SELECT n FROM NapravaMize n
            WHERE n.idVecer = :idVecer AND n.odklopljenaOb IS NULL
            ORDER BY n.miza, n.id
            """)
    List<NapravaMize> neodklopljeneVecera(@Param("idVecer") Long idVecer);
}
