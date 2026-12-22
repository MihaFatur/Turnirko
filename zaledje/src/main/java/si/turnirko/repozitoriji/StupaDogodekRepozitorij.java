/* Tekmovanja vodenih turnirjev, povezana s kategorijo Stupe (V85). */
package si.turnirko.repozitoriji;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import si.turnirko.modeli.StupaDogodek;

public interface StupaDogodekRepozitorij extends JpaRepository<StupaDogodek, Long> {

    Optional<StupaDogodek> findByIdKategorijeStupe(Long idKategorijeStupe);

    @Query("SELECT s FROM StupaDogodek s, Dogodek d WHERE d.id = s.idDogodek AND d.turnir.id = :idTurnir")
    List<StupaDogodek> najdiZaTurnir(Long idTurnir);
}
