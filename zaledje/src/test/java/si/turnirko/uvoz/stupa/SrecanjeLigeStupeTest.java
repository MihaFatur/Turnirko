/* Branje srecanj lige iz posnetka: pasti zapisa pri viru (glej SrecanjeLigeStupe). */
package si.turnirko.uvoz.stupa;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.file.Path;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import si.turnirko.uvoz.stupa.TestnaLigaStupe.Oseba;

class SrecanjeLigeStupeTest {

    @TempDir Path mapa;

    private final TestnaLigaStupe liga = new TestnaLigaStupe(9250);
    private final List<Oseba> a = List.of(Oseba.samoIme(1, "Prvi Domaci"));
    private final List<Oseba> x = List.of(Oseba.samoIme(2, "Prvi Gost"));

    /* Stran podtekme doloci ekipa, ne vrstni red: sicer bi bil izid obrnjen. */
    @Test
    void obrnjenVrstniRedEkipVPodtekmiNeObrneIzida() {
        liga.srecanje(1, "Alfa", "Beta", "2026-10-10T10:00:00").izid(1, 0)
                .tekmaObrnjena(1, a, x, 11, 5, 11, 6, 8, 11, 11, 9);

        SrecanjeLigeStupe.Podtekma t = edino().podtekme().get(0);
        assertEquals(1, t.zmagovalec());
        assertEquals(3, t.domaci().nizi());
        assertEquals(1, t.gost().nizi());
        assertEquals(List.of(11, 11, 8, 11), t.domaci().tocke());
        assertEquals("Prvi Domaci", t.domaci().osebe().get(0).polnoIme());
    }

    /* Vir ima isto podtekmo vcasih dvakrat; velja odigrana, ne glede na vrstni red. */
    @Test
    void odDvehZapisovIstePodtekmeVeljaOdigrana() {
        liga.srecanje(1, "Alfa", "Beta", "2026-10-10T10:00:00").izid(1, 1)
                .tekma(1, a, x).tekma(1, a, x, 11, 5, 11, 6, 11, 9)
                .tekma(2, a, x, 5, 11, 6, 11, 9, 11).tekma(2, a, x);

        List<SrecanjeLigeStupe.Podtekma> t = edino().podtekme();
        assertEquals(2, t.size());
        assertTrue(t.stream().allMatch(SrecanjeLigeStupe.Podtekma::odigrana));
        assertEquals(List.of(1, 2), t.stream().map(SrecanjeLigeStupe.Podtekma::zmagovalec).toList());
    }

    @Test
    void izbrisanaSkupinaInKoncnicaNistaRedniDel() {
        liga.srecanje(1, "Alfa", "Beta", "2026-10-10T10:00:00").vSkupini(TestnaLigaStupe.IZBRISANA_SKUPINA).izid(4, 0);
        liga.srecanje(2, "Alfa", "Beta", "2027-03-10T10:00:00").vSkupini(TestnaLigaStupe.KONCNICA).izid(4, 0);
        liga.srecanje(3, "Beta", "Alfa", "2026-10-11T10:00:00");

        List<SrecanjeLigeStupe> r = SrecanjeLigeStupe.beri(liga.posnetek(mapa));
        assertEquals(List.of(2L, 3L), r.stream().map(SrecanjeLigeStupe::id).toList());
        assertFalse(r.get(0).redniDel());
        assertTrue(r.get(1).redniDel());
        assertFalse(r.get(1).odigrano());
    }

    @Test
    void obrnjenoSrecanjeZamenjaStraniInZmagovalca() {
        liga.srecanje(1, "Alfa", "Beta", "2026-10-10T10:00:00").izid(4, 2)
                .tekma(1, a, x, 11, 5, 11, 6, 11, 9);

        SrecanjeLigeStupe s = edino().obrnjeno();
        assertEquals("Beta", s.domaci());
        assertEquals(2, s.dobljeneDomaci());
        assertEquals(4, s.dobljeneGost());
        assertEquals(2, s.podtekme().get(0).zmagovalec());
        assertEquals("Prvi Gost", s.podtekme().get(0).domaci().osebe().get(0).polnoIme());
    }

    private SrecanjeLigeStupe edino() {
        List<SrecanjeLigeStupe> r = SrecanjeLigeStupe.beri(liga.posnetek(mapa));
        assertEquals(1, r.size());
        return r.get(0);
    }
}
