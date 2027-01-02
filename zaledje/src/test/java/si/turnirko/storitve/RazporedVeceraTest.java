/* Predlog razporeda ligaskega vecera (RazporedVecera): prva ura v prvo vrsto, druga v drugo,
   preliv v naslednjo vrsto, ekipa nikoli dvakrat v isti vrsti, dolocena mesta ostanejo. */
package si.turnirko.storitve;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import si.turnirko.storitve.RazporedVecera.Mesto;
import si.turnirko.storitve.RazporedVecera.Srecanje;

class RazporedVeceraTest {

    private static final LocalDateTime PRVA = LocalDateTime.of(2027, 1, 12, 18, 30);
    private static final LocalDateTime DRUGA = LocalDateTime.of(2027, 1, 12, 20, 0);

    private static Srecanje s(long id, LocalDateTime ura, long ekipa1, long ekipa2) {
        return new Srecanje(id, 1L, ura, ekipa1, ekipa2);
    }

    @Test
    void uriStaVrstiPariPaMize() {
        Map<Long, Mesto> p = RazporedVecera.predlagaj(List.of(s(1, PRVA, 1, 2), s(2, PRVA, 3, 4),
                s(3, DRUGA, 1, 3), s(4, DRUGA, 2, 4)), Map.of(), 3);
        assertEquals(new Mesto(1, 1), p.get(1L));
        assertEquals(new Mesto(2, 1), p.get(2L));
        // tretji par miz je prost, a druga ura vseeno pocaka drugo vrsto
        assertEquals(new Mesto(1, 2), p.get(3L));
        assertEquals(new Mesto(2, 2), p.get(4L));
    }

    @Test
    void prevecSrecanjEneUreGreVNaslednjoVrsto() {
        List<Srecanje> srecanja = new ArrayList<>();
        for (long i = 1; i <= 5; i++) {
            srecanja.add(s(i, PRVA, 2 * i, 2 * i + 1));
        }
        srecanja.add(s(6, DRUGA, 2, 4));
        Map<Long, Mesto> p = RazporedVecera.predlagaj(srecanja, Map.of(), 2);
        assertEquals(new Mesto(1, 3), p.get(5L));
        // ekipi 2 in 4 sta v vrsti 1, srecanje druge ure zapolni prvo prosto mesto za njo
        assertEquals(new Mesto(2, 3), p.get(6L));
        assertEquals(6, new HashSet<>(p.values()).size());
    }

    @Test
    void ekipaNiNaDvehMizahHkrati() {
        Map<Long, Mesto> p = RazporedVecera.predlagaj(List.of(s(1, PRVA, 1, 2), s(2, PRVA, 2, 3)), Map.of(), 4);
        assertNotEquals(p.get(1L).vrsta(), p.get(2L).vrsta());
    }

    @Test
    void dolocenaMestaOstanejoDodanoGreNaProsto() {
        Map<Long, Mesto> p = RazporedVecera.predlagaj(List.of(s(3, null, 5, 6), s(4, DRUGA, 7, 8)),
                Map.of(s(1, PRVA, 1, 2), new Mesto(1, 1), s(2, PRVA, 3, 4), new Mesto(3, 1)), 3);
        assertEquals(new Mesto(2, 1), p.get(3L)); // brez ure: prvo prosto mesto
        assertEquals(new Mesto(1, 2), p.get(4L));
    }

    @Test
    void stevilaParovMizJeNajvecHkratnih() {
        assertEquals(1, RazporedVecera.najvecHkrati(List.of()));
        assertEquals(2, RazporedVecera.najvecHkrati(List.of(s(1, PRVA, 1, 2), s(2, PRVA, 3, 4), s(3, DRUGA, 1, 3))));
    }
}
