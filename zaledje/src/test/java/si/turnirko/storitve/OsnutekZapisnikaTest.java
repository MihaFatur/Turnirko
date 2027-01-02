/* Pravila osnutka zapisnika na tablici (OsnutekZapisnika): kaj streznik sprejme, katere
   tekme stejejo pri pragu zmag, kdaj je zapisnik popoln in kaj se zapise. */
package si.turnirko.storitve;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.Test;

import si.turnirko.dto.NizVnos;
import si.turnirko.dto.ZapisnikTablice.Odlocitev;
import si.turnirko.dto.ZapisnikTablice.Stanje;
import si.turnirko.dto.ZapisnikTablice.Tekma;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.modeli.IzidTekme;
import si.turnirko.modeli.StranEkipe;
import si.turnirko.storitve.OsnutekZapisnika.Pravila;
import si.turnirko.storitve.OsnutekZapisnika.TekmaPravila;

class OsnutekZapisnikaTest {

    /* Format Savinja: dvojice, A-X, B-Y, A-Y, B-X. Domaci 1, 2 (rezervi 3, 4), gostje 11, 12. */
    private static final List<TekmaPravila> TEKME = List.of(
            new TekmaPravila(100L, 1, "Dvojice", true, false, null, List.of(1L, 2L), List.of(11L, 12L)),
            new TekmaPravila(101L, 2, "A-X", false, false, null, List.of(1L), List.of(11L)),
            new TekmaPravila(102L, 3, "B-Y", false, false, null, List.of(2L), List.of(12L)),
            new TekmaPravila(103L, 4, "A-Y", false, false, null, List.of(1L), List.of(12L)),
            new TekmaPravila(104L, 5, "B-X", false, false, null, List.of(2L), List.of(11L)));
    private static final Pravila BREZ_PRAGA = new Pravila(3, null, Set.of(1L, 2L, 3L, 4L), Set.of(11L, 12L, 13L));
    private static final Pravila PRAG_3 = new Pravila(3, 3, BREZ_PRAGA.kader1(), BREZ_PRAGA.kader2());
    private static final long ZDAJ = 1_000_000;

    private static List<NizVnos> nizi(int... tocke) {
        List<NizVnos> n = new ArrayList<>();
        for (int i = 0; i < tocke.length; i += 2) {
            n.add(new NizVnos(tocke[i], tocke[i + 1]));
        }
        return n;
    }

    private static Tekma izid(long id, int n1, int n2, Long ob) {
        return new Tekma(id, null, n1, n2, ob, null, null);
    }

    private static Tekma menjava(long id, List<Long> igralca1) {
        return new Tekma(id, List.of(), null, null, null, igralca1, null);
    }

    private static Stanje stanje(Tekma... tekme) {
        return new Stanje(List.of(tekme), true, true);
    }

    private static Stanje preveri(Stanje s, Pravila p) {
        return OsnutekZapisnika.preveri(s, TEKME, p, List.of(), 0, ZDAJ);
    }

    @Test
    void niziPoPravilihSicerZavrnjeni() {
        Tekma t = preveri(stanje(new Tekma(101L, nizi(11, 5, 9, 11), null, null, null, null, null)), BREZ_PRAGA)
                .tekme().get(0);
        assertEquals(2, t.nizi().size());
        assertNull(t.koncanaOb(), "delno vpisana tekma ni koncana");
        for (List<NizVnos> napacni : List.of(nizi(11, 10), nizi(5, 5), nizi(11, 1, 11, 1, 11, 1, 11, 1),
                nizi(100, 98))) {
            assertThrows(NeveljavenVnosIzjema.class,
                    () -> preveri(stanje(new Tekma(101L, napacni, null, null, null, null, null)), BREZ_PRAGA));
        }
        assertThrows(NeveljavenVnosIzjema.class, () -> preveri(stanje(izid(101, 2, 1, null)), BREZ_PRAGA));
        assertThrows(NeveljavenVnosIzjema.class, () -> preveri(stanje(izid(101, 3, 3, null)), BREZ_PRAGA));
        assertThrows(NeveljavenVnosIzjema.class, () -> preveri(stanje(izid(999, 3, 0, null)), BREZ_PRAGA));
        assertThrows(NeveljavenVnosIzjema.class,
                () -> preveri(stanje(izid(101, 3, 0, null), izid(101, 0, 3, null)), BREZ_PRAGA));
    }

    /* Pri menjavi dvojic se sme zamenjati kateri koli od para. */
    @Test
    void menjavaKateregaKoliIzPara() {
        for (List<Long> par : List.of(List.of(3L, 2L), List.of(1L, 3L), List.of(3L, 4L))) {
            assertEquals(par, preveri(stanje(menjava(100, par)), BREZ_PRAGA).tekme().get(0).igralca1());
        }
        // isti par v drugem vrstnem redu ni menjava
        assertNull(preveri(stanje(menjava(100, List.of(2L, 1L))), BREZ_PRAGA).tekme().get(0).igralca1());
        for (List<Long> par : List.of(List.of(1L), List.of(1L, 1L), List.of(1L, 11L))) {
            assertThrows(NeveljavenVnosIzjema.class, () -> preveri(stanje(menjava(100, par)), BREZ_PRAGA));
        }
        assertThrows(NeveljavenVnosIzjema.class,
                () -> preveri(stanje(menjava(101, List.of(3L, 4L))), BREZ_PRAGA));
    }

    @Test
    void menjavaVZapisuObdrziDrugoStran() {
        Stanje s = preveri(stanje(new Tekma(100L, null, 3, 1, null, List.of(1L, 3L), null)), BREZ_PRAGA);
        var v = OsnutekZapisnika.vnosi(s, TEKME, BREZ_PRAGA, List.of(), false).get(0);
        assertEquals(List.of(1L, 3L, 11L, 12L), List.of(v.menjava().idDomaci(), v.menjava().idDomaci2(),
                v.menjava().idGost(), v.menjava().idGost2()));
        // brez izida gre menjava v zapis samo, ko zapisnik prevzame organizator
        Stanje brez = preveri(stanje(menjava(100, List.of(1L, 3L))), BREZ_PRAGA);
        assertEquals(0, OsnutekZapisnika.vnosi(brez, TEKME, BREZ_PRAGA, List.of(), false).size());
        assertNull(OsnutekZapisnika.vnosi(brez, TEKME, BREZ_PRAGA, List.of(), true).get(0).izid());
    }

    /* Na dveh mizah se peta tekma lahko konca pred cetrto: srecanje odloci tista, ki je
       prag dosegla prva po casu, ne po zaporedju. */
    @Test
    void priPraguSteje_PoCasuKonca() {
        Stanje s = preveri(stanje(izid(100, 3, 0, 10L), izid(101, 3, 0, 20L), izid(102, 0, 3, 30L),
                izid(103, 0, 3, 50L), izid(104, 3, 0, 40L)), PRAG_3);
        assertArrayEquals(new int[] {3, 1}, OsnutekZapisnika.dobljene(s, TEKME, PRAG_3, List.of()));
        assertEquals(List.of(100L, 101L, 102L, 104L), OsnutekZapisnika.vnosi(s, TEKME, PRAG_3, List.of(), false)
                .stream().map(SrecanjeStoritev.TekmaZapisnika::idTekma).toList());
        assertTrue(OsnutekZapisnika.jePopoln(s, TEKME, PRAG_3, List.of()));
        // brez praga stejejo vse in po zaporedju
        assertArrayEquals(new int[] {3, 2}, OsnutekZapisnika.dobljene(s, TEKME, BREZ_PRAGA, List.of()));
    }

    @Test
    void potrditevSamoPriPopolnem() {
        Stanje delen = preveri(stanje(izid(100, 3, 0, 1L)), BREZ_PRAGA);
        assertFalse(delen.potrditev1() || delen.potrditev2());
        Stanje cel = preveri(stanje(izid(100, 3, 0, 1L), izid(101, 3, 0, 2L), izid(102, 0, 3, 3L),
                izid(103, 0, 3, 4L), izid(104, 3, 2, 5L)), BREZ_PRAGA);
        assertTrue(cel.potrditev1() && cel.potrditev2());
    }

    @Test
    void odlocitevOrganizatorjaImaPrednostPredVpisom() {
        List<Odlocitev> predaja = List.of(new Odlocitev(101L, IzidTekme.PREDAJA, StranEkipe.GOST, 5));
        Stanje s = OsnutekZapisnika.preveri(stanje(izid(101, 3, 0, 1L)), TEKME, BREZ_PRAGA, predaja, 0, ZDAJ);
        assertArrayEquals(new int[] {0, 1}, OsnutekZapisnika.dobljene(s, TEKME, BREZ_PRAGA, predaja));
        var v = OsnutekZapisnika.vnosi(s, TEKME, BREZ_PRAGA, predaja, false).get(0);
        assertEquals(IzidTekme.PREDAJA, v.izid().izidTip());
        assertEquals(StranEkipe.GOST, v.izid().zmagovalecStran());
    }

    /* Ura tablice sme prehitevati ali zaostajati; cas konca je v uri streznika in nikoli v
       prihodnosti. */
    @Test
    void casKoncaVUriStreznika() {
        assertEquals(ZDAJ - 200, OsnutekZapisnika.preveri(stanje(izid(101, 3, 0, 300L)), TEKME, BREZ_PRAGA,
                List.of(), ZDAJ - 500, ZDAJ).tekme().get(0).koncanaOb());
        assertEquals(ZDAJ, OsnutekZapisnika.preveri(stanje(izid(101, 3, 0, 900L)), TEKME, BREZ_PRAGA,
                List.of(), ZDAJ - 500, ZDAJ).tekme().get(0).koncanaOb());
    }

    @Test
    void uradnaTekmaSeZOsnutkomNeSpremeni() {
        List<TekmaPravila> tekme = new ArrayList<>(TEKME);
        tekme.set(0, new TekmaPravila(100L, 1, "Dvojice", true, true, StranEkipe.GOST, List.of(1L, 2L),
                List.of(11L, 12L)));
        Stanje s = OsnutekZapisnika.preveri(stanje(izid(100, 3, 0, 1L), izid(101, 3, 0, 2L)), tekme, BREZ_PRAGA,
                List.of(), 0, ZDAJ);
        assertEquals(1, s.tekme().size());
        assertArrayEquals(new int[] {1, 1}, OsnutekZapisnika.dobljene(s, tekme, BREZ_PRAGA, List.of()));
    }
}
