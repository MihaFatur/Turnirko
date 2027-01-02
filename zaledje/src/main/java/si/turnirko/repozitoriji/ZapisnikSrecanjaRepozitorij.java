/* Dostop do osnutkov zapisnikov na tablicah (V91). */
package si.turnirko.repozitoriji;

import java.util.Optional;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import si.turnirko.modeli.ZapisnikSrecanja;

public interface ZapisnikSrecanjaRepozitorij extends JpaRepository<ZapisnikSrecanja, Long> {

    /* Osnutek z zaklepom vrstice: dve zahtevi iste tablice (ali tablica in
       organizator) ne piseta hkrati (glej PotekTekmeRepozitorij.zaZapis). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT z FROM ZapisnikSrecanja z WHERE z.idSrecanje = :id")
    Optional<ZapisnikSrecanja> zaZapis(Long id);

    /* Zapisnik srecanja zdaj tece na tablici odprtega vecera: organizator ga na strani
       srecanja tedaj ne ureja (najprej ga prevzame). */
    @Query("""
            SELECT COUNT(z) > 0 FROM ZapisnikSrecanja z, SrecanjeVecera sv, LigaskiVecer v
            WHERE z.idSrecanje = :idSrecanje AND sv.idSrecanje = z.idSrecanje AND v.id = sv.idVecer
              AND v.zakljucenOb IS NULL AND sv.nacin = si.turnirko.modeli.NacinTablic.ZAPISNIK
              AND z.razkritaOb IS NOT NULL AND z.potrjenOb IS NULL AND z.prevzetOb IS NULL
            """)
    boolean teceNaTablici(Long idSrecanje);
}
