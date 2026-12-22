/* Prijave vodenih turnirjev, povezane z udelezenci Stupe (V85). */
package si.turnirko.repozitoriji;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import si.turnirko.modeli.StupaPrijava;

public interface StupaPrijavaRepozitorij extends JpaRepository<StupaPrijava, Long> {

    @Query("SELECT s FROM StupaPrijava s, Prijava p WHERE p.id = s.idPrijava AND p.dogodek.id = :idDogodek")
    List<StupaPrijava> najdiZaDogodek(Long idDogodek);
}
