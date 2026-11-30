package si.turnirko.repozitoriji;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import si.turnirko.modeli.PotekTekme;

public interface PotekTekmeRepozitorij extends JpaRepository<PotekTekme, Long> {

    /* Potek z zaklepom vrstice: dve zahtevi iste naprave (ponovitev ob slabem signalu)
       ne smeta obe prestati preverbe razlicice. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM PotekTekme p WHERE p.idTekma = :id")
    Optional<PotekTekme> zaZapis(@Param("id") Long idTekme);

    /* Zadnja tekma, ki jo je naprava koncala (potrditev na zaslonu cakanja). */
    Optional<PotekTekme> findFirstByIdNapravaAndKoncanoObNotNullOrderByKoncanoObDesc(Long idNaprava);

    @Query("SELECT p FROM PotekTekme p WHERE p.idTekma IN :idji")
    List<PotekTekme> zaTekme(@Param("idji") Collection<Long> idjiTekem);
}
