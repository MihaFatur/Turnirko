/* Dostop do kol, ki jih je organizator dodal na konec razporeda lige (V86). */
package si.turnirko.repozitoriji;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import si.turnirko.modeli.LigaDodatnoKolo;

public interface LigaDodatnoKoloRepozitorij
        extends JpaRepository<LigaDodatnoKolo, LigaDodatnoKolo.Kljuc> {

    List<LigaDodatnoKolo> findByIdLigaOrderByKolo(Long idLiga);
}
