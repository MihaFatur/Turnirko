/* Tekme vodenih turnirjev, povezane s tekmami Stupe (V85). */
package si.turnirko.repozitoriji;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import si.turnirko.modeli.StupaTekma;

public interface StupaTekmaRepozitorij extends JpaRepository<StupaTekma, Long> {

    @Query("SELECT s FROM StupaTekma s, Tekma t WHERE t.id = s.idTekma AND t.dogodek.id = :idDogodek")
    List<StupaTekma> najdiZaDogodek(Long idDogodek);

    @Query("SELECT s FROM StupaTekma s, Tekma t WHERE t.id = s.idTekma AND t.dogodek.turnir.id = :idTurnir")
    List<StupaTekma> najdiZaTurnir(Long idTurnir);
}
