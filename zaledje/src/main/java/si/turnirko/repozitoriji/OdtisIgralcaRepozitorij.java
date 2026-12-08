/* Odtisi anonimiziranih igralcev (V83). */
package si.turnirko.repozitoriji;

import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import si.turnirko.modeli.OdtisIgralca;

public interface OdtisIgralcaRepozitorij extends JpaRepository<OdtisIgralca, Long> {

    /* Odtisi z dano zgostitvijo, z igralcem - najstarejsi prvi, da dva odtisa
       iste zgostitve (dve anonimizirani osebi z istim imenom in letnikom)
       vedno usmerita na istega. */
    @Query("""
            SELECT o FROM OdtisIgralca o
            JOIN FETCH o.igralec
            WHERE o.zgostitev IN :zgostitve
            ORDER BY o.id
            """)
    List<OdtisIgralca> najdiPoZgostitvah(Collection<String> zgostitve);

    boolean existsByIgralecIdAndZgostitev(Long idIgralec, String zgostitev);
}
