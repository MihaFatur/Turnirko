/* Turnirji, ki se vodijo ob dogodku Stupe (V85). */
package si.turnirko.repozitoriji;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import si.turnirko.modeli.StupaTurnir;

public interface StupaTurnirRepozitorij extends JpaRepository<StupaTurnir, Long> {

    Optional<StupaTurnir> findByIdDogodkaStupe(Long idDogodkaStupe);
}
