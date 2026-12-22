/* Okence »Prosti za sojenje« (ProstiSodniki; docs/pravila/mize.md, lastnik 22. 12. 2026).

   Pravila, ki jih ta test varuje:
   - naprej, kdor ima do naslednje tekme najvec casa; brez casa za eno sojenje ga ni;
   - kdor igra, sodi ali kot porazenec caka na sojenje, ni prost;
   - izpadli so za vsemi, ki se igrajo, nazadnje koncani prej;
   - koncana skupina ni izpad, dokler nadaljevanje ni izzrebano;
   - nasprotnik zasedenega igralca ni videti prost, ceprav je tekma na koncu vrste;
   - igralec, ki caka na zmagovalca druge tekme, igra sele za njo. */
package si.turnirko.storitve;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.junit.jupiter.api.Test;

import si.turnirko.modeli.FazaTekme;
import si.turnirko.modeli.IzidTekme;
import si.turnirko.modeli.StatusTekme;
import si.turnirko.storitve.PredlogTekem.Nastavitve;
import si.turnirko.storitve.PredlogTekem.Oseba;
import si.turnirko.storitve.PredlogTekem.Stran;
import si.turnirko.storitve.PredlogTekem.Tekma;
import si.turnirko.storitve.PredlogTekem.Vrsta;
import si.turnirko.storitve.ProstiSodniki.Prost;

class ProstiSodnikiTest {

    private static final LocalDateTime ZDAJ = LocalDateTime.of(2026, 12, 22, 12, 0);

    @Test
    void najdljeProstJePrvi() {
        // ena miza, tekma traja 20 min: zacetki 0, 20, 40
        List<Prost> r = prosti(1, false, pripravljena(1, 1, 1, 2), pripravljena(2, 2, 3, 4), pripravljena(3, 3, 5, 6));
        assertEquals(List.of(5L, 6L, 3L, 4L), idji(r));
        assertEquals(40, r.get(0).prostMinut());
        assertEquals(20, r.get(2).prostMinut());
    }

    @Test
    void stejeSamoPrvaNaslednjaTekma() {
        // igralec 1 igra takoj in se enkrat na koncu: ni prost
        List<Prost> r = prosti(1, false, pripravljena(1, 1, 1, 2), pripravljena(2, 2, 3, 4), pripravljena(3, 3, 1, 5));
        assertEquals(List.of(5L, 3L, 4L), idji(r));
    }

    @Test
    void vecMizSkrajsaProstiCas() {
        List<Prost> r = prosti(3, false, pripravljena(1, 1, 1, 2), pripravljena(2, 2, 3, 4), pripravljena(3, 3, 5, 6));
        assertTrue(r.isEmpty());
    }

    @Test
    void kdorIgraAliSodiNiProst() {
        List<Prost> r = prosti(1, false, naMizi(1, 1, 1, 2, 9),
                pripravljena(2, 1, 3, 4), pripravljena(3, 2, 1, 9), pripravljena(4, 3, 7, 8));
        assertEquals(List.of(7L, 8L), idji(r));
    }

    @Test
    void porazenecKiCakaNaSojenjeNiProst() {
        // 1 je premagal 2 na mizi 1; oba igrata sele cez dolgo
        Tekma konec = koncana(1, 1, 1, 2, ZDAJ.minusMinutes(1), IzidTekme.IGRANO);
        Tekma[] tekme = {konec, pripravljena(2, 1, 3, 4), pripravljena(3, 2, 5, 6), pripravljena(4, 3, 1, 2)};
        assertTrue(idji(prosti(1, false, tekme)).contains(2L));
        assertFalse(idji(prosti(1, true, tekme)).contains(2L));
    }

    @Test
    void izpadliSoZadnjiInNazadnjeKoncaniPrej() {
        Tekma prej = koncana(1, 1, 1, 2, ZDAJ.minusMinutes(50), IzidTekme.IGRANO);
        Tekma zdaj = koncana(2, 1, 3, 4, ZDAJ.minusMinutes(5), IzidTekme.IGRANO);
        Tekma predana = koncana(3, 1, 11, 12, ZDAJ.minusMinutes(2), IzidTekme.PREDAJA);
        List<Prost> r = prosti(1, false, prej, zdaj, predana, pripravljena(4, 2, 5, 6), pripravljena(5, 3, 7, 8));
        assertEquals(List.of(7L, 8L, 3L, 4L, 1L, 2L), idji(r));
        assertNull(r.get(2).prostMinut());
    }

    @Test
    void koncanaSkupinaNiIzpadDoklerNiNadaljevanja() {
        List<Tekma> tekme = List.of(koncana(1, 1, 1, 2, ZDAJ.minusMinutes(5), IzidTekme.IGRANO),
                pripravljena(2, 2, 5, 6), pripravljena(3, 3, 7, 8));
        List<Prost> r = prosti(1, false, tekme, Map.of(), Set.of(1L));
        // skupine se koncajo cez 40 min, tekma 7-8 se zacne cez 20
        assertEquals(List.of(1L, 2L, 7L, 8L), idji(r));
        assertEquals(40, r.get(0).prostMinut());

        // skupine so mimo, zreb nadaljevanja bo vsak hip: ni ne prost ne izpadel
        assertTrue(prosti(1, false, tekme.subList(0, 1), Map.of(), Set.of(1L)).isEmpty());

        // mreza je izzrebana in igralca v njej ni: izpadel je
        List<Tekma> zMrezo = new ArrayList<>(tekme.subList(0, 1));
        zMrezo.add(tekma(9, FazaTekme.GLAVNI, 1, StatusTekme.PRIPRAVLJENA, posameznik(1), posameznik(3)));
        assertEquals(List.of(2L), idji(prosti(1, false, zMrezo, Map.of(), Set.of(1L))));
    }

    @Test
    void nasprotnikZasedenegaNiVidetiProst() {
        // tekma 1-3 je zaostala iz 1. kola, na koncu vrste je samo, dokler 1 igra
        List<Prost> r = prosti(2, false, naMizi(1, 1, 1, 2, null), pripravljena(2, 1, 1, 3),
                pripravljena(3, 2, 4, 5), pripravljena(4, 2, 6, 7), pripravljena(5, 3, 8, 9),
                pripravljena(6, 4, 10, 11), pripravljena(7, 5, 12, 13));
        assertFalse(idji(r).contains(3L));
        assertEquals(12L, idji(r).get(0));
    }

    @Test
    void cakajociNaZmagovalcaIgraZaIzvornoTekmo() {
        Tekma cetrt = tekma(1, FazaTekme.GLAVNI, 1, StatusTekme.PRIPRAVLJENA, posameznik(1), posameznik(2));
        Tekma pol = tekma(2, FazaTekme.GLAVNI, 2, StatusTekme.CAKA, posameznik(3), null);
        List<Prost> r = prosti(2, false, List.of(cetrt, pol), Map.of(2L, List.of(1L)), Set.of());
        assertEquals(List.of(3L), idji(r));
        assertEquals(20, r.get(0).prostMinut());
    }

    @Test
    void trajanjeJePovprecjeDanasnjihTekem() {
        List<Tekma> tekme = new ArrayList<>();
        for (int i = 1; i <= 4; i++) {
            tekme.add(koncana(i, 1, 2 * i, 2 * i + 1, ZDAJ.minusMinutes(i), IzidTekme.IGRANO));
        }
        assertEquals(ProstiSodniki.PRIVZETO_TRAJANJE_MIN, ProstiSodniki.trajanje(tekme, ZDAJ));
        tekme.add(koncana(5, 1, 20, 21, ZDAJ.minusMinutes(5), IzidTekme.IGRANO));
        assertEquals(15, ProstiSodniki.trajanje(tekme, ZDAJ));
    }

    @Test
    void brezMizNiPredloga() {
        assertTrue(prosti(0, false, pripravljena(1, 1, 1, 2)).isEmpty());
    }

    // ---------- pomozno ----------

    private static List<Prost> prosti(int mize, boolean porazenecSodi, Tekma... tekme) {
        return prosti(mize, porazenecSodi, List.of(tekme), Map.of(), Set.of());
    }

    private static List<Prost> prosti(int mize, boolean porazenecSodi, List<Tekma> tekme,
                                      Map<Long, List<Long>> izvori, Set<Long> zNadaljevanjem) {
        Nastavitve n = new Nastavitve(mize, Set.of(), porazenecSodi, 3);
        return ProstiSodniki.izracunaj(tekme, PredlogTekem.izracunaj(tekme, n, ZDAJ), n, izvori, zNadaljevanjem, ZDAJ);
    }

    private static List<Long> idji(List<Prost> prosti) {
        return prosti.stream().map(p -> p.oseba().id()).toList();
    }

    private static Stran posameznik(long id) {
        return new Stran(100 + id, "Igralec" + id, List.of(new Oseba(id, "Igralec" + id)));
    }

    private static Tekma pripravljena(long id, int kolo, long a, long b) {
        return tekma(id, FazaTekme.SKUPINA, kolo, StatusTekme.PRIPRAVLJENA, posameznik(a), posameznik(b));
    }

    private static Tekma tekma(long id, FazaTekme faza, int kolo, StatusTekme status, Stran a, Stran b) {
        return new Tekma(id, 1, true, Vrsta.POSAMICNO, faza, null, null, kolo, (int) id, status, null, false,
                a, b, null, null, null, null, null, null, null);
    }

    private static Tekma naMizi(long id, int miza, long a, long b, Integer sodnik) {
        return new Tekma(id, 1, true, Vrsta.POSAMICNO, FazaTekme.SKUPINA, null, null, 1, (int) id,
                StatusTekme.V_IGRI, null, false, posameznik(a), posameznik(b), null, miza, null,
                ZDAJ.minusMinutes(5), null, sodnik == null ? null : new Oseba(sodnik, "Igralec" + sodnik), null);
    }

    private static Tekma koncana(long id, int miza, long zmagovalec, long porazenec, LocalDateTime ob, IzidTekme izid) {
        return new Tekma(id, 1, true, Vrsta.POSAMICNO, FazaTekme.SKUPINA, null, null, 1, (int) id,
                StatusTekme.KONCANA, izid, false, posameznik(zmagovalec), posameznik(porazenec), 100 + zmagovalec,
                miza, null, ob.minusMinutes(15), ob, null, null);
    }
}
