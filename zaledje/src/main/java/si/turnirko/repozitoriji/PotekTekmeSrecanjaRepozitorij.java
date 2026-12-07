package si.turnirko.repozitoriji;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import si.turnirko.modeli.PotekTekmeSrecanja;

public interface PotekTekmeSrecanjaRepozitorij extends JpaRepository<PotekTekmeSrecanja, Long> {

    /* Potek z zaklepom vrstice (glej PotekTekmeRepozitorij.zaZapis). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM PotekTekmeSrecanja p WHERE p.idTekmaSrecanja = :id")
    Optional<PotekTekmeSrecanja> zaZapis(@Param("id") Long idTekmeSrecanja);

    /* Poteki vseh tekem srecanj izbranih ekipnih tekem turnirja: [idTekme turnirja, potek]. */
    @Query("""
            SELECT s.tekma.id, p FROM PotekTekmeSrecanja p, TekmaSrecanja ts JOIN ts.srecanje s
            WHERE ts.id = p.idTekmaSrecanja AND s.tekma.id IN :idji""")
    List<Object[]> zaEkipneTekme(@Param("idji") Collection<Long> idjiEkipnihTekem);

    /* Zadnja tekma srecanja, ki jo je naprava koncala. */
    Optional<PotekTekmeSrecanja> findFirstByIdNapravaAndKoncanoObNotNullOrderByKoncanoObDesc(Long idNaprava);
}
