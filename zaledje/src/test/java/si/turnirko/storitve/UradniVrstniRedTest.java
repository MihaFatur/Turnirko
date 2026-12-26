/* Uradni vrstni red zveze (Prijava.uradnoMesto) na turnirju, vodenem ob Stupi.

   Zveza razvrsti IZENACENE. Uradni red ne sme preglasiti zmag in ne sme preziveti
   popravka izida, iz katerega je nastal - oboje se je zgodilo (dec. 2026): po
   popravku zmagovalca je lestvica skupine ostala stara. */
package si.turnirko.storitve;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;

import org.junit.jupiter.api.Test;

import si.turnirko.dto.NizVnos;
import si.turnirko.dto.VnosRezultata;
import si.turnirko.dto.VrsticaLestviceDto;
import si.turnirko.modeli.Dogodek;
import si.turnirko.modeli.IzidTekme;
import si.turnirko.modeli.Prijava;
import si.turnirko.modeli.Tekma;

class UradniVrstniRedTest extends IntegracijskiTest {

    private Dogodek dogodek;
    private Prijava a;
    private Prijava b;
    private Prijava c;
    private Prijava d;

    /* A dobi vse, B, C in D so v krogu; izracun jih po nizih razvrsti D, B, C. */
    private void odigrajSKrogom() {
        pripravi();
        odigraj(a, b, 3, 2);
        odigraj(a, c, 3, 1);
        odigraj(a, d, 3, 0);
        odigraj(b, c, 3, 0);
        odigraj(c, d, 3, 1);
        odigraj(d, b, 3, 0);
    }

    @Test
    void izenaceneRazvrstiZveza() {
        odigrajSKrogom();
        assertEquals(idji(a, d, b, c), red());
        uradno(a, c, b, d);
        assertEquals(idji(a, c, b, d), red());
        assertTrue(razvrsti().poZvezi(), "vmesnik pove, da je red dolocila zveza");
        assertTrue(razvrsti().krogi().isEmpty(), "izracun kroga tega reda ne razlozi");
    }

    @Test
    void uradniRedKiNasprotujeZmagamNeVelja() {
        odigrajSKrogom();
        uradno(b, a, c, d);
        assertEquals(idji(a, d, b, c), red(), "A ima tri zmage in je prvi");
        assertFalse(razvrsti().poZvezi());
        assertEquals(1, razvrsti().krogi().size(), "izracun kroga ostane");
    }

    /* Poraz brez boja prinese po pravilih ITTF 0 tock, odigran 1: A z eno zmago in
       dvema porazoma brez boja je uradno lahko za B, ki ni zmagal. */
    @Test
    void kdorNiNastopilJeLahkoNizjeKljubZmagam() {
        pripravi();
        odigraj(a, b, 3, 0);
        brezBoja(c, a);
        brezBoja(d, a);
        odigraj(c, b, 3, 1);
        odigraj(d, b, 3, 1);
        odigraj(c, d, 3, 1);
        uradno(c, d, b, a);
        assertEquals(idji(c, d, b, a), red());
        assertTrue(razvrsti().poZvezi());
    }

    @Test
    void popravekIzidaRazveljaviUradniRed() {
        odigrajSKrogom();
        uradno(a, c, b, d);

        // samo tocke po nizih: izid je isti, uradni red ostane
        popravi(a, d, 3, 0, List.of(new NizVnos(11, 5), new NizVnos(11, 6), new NizVnos(11, 7)));
        assertEquals(idji(a, c, b, d), red());

        // D je premagal A: A in D imata po dve zmagi, D je pred njim
        popravi(d, a, 3, 0, null);
        assertTrue(clani().stream().allMatch(p -> p.getUradnoMesto() == null));
        assertEquals(idji(d, a), red().subList(0, 2));
        assertEquals(1, clani().stream().filter(p -> p.getId().equals(d.getId())).findFirst().orElseThrow()
                .getMestoVSkupini(), "mesto v skupini sledi izidom");
    }

    /* Popravek v eni skupini drugih ne zadene. */
    @Test
    void popravekPustiUradniRedDrugihSkupin() {
        dogodek = pripraviSkupinskiDogodek(8, 2, 4);
        zrebStoritev.izvediZreb(dogodek.getId());
        for (Tekma t : tekmeDogodka(dogodek.getId())) {
            tekmaStoritev.vnesiRezultat(t.getId(), new VnosRezultata(null, 3, 0, null, null));
        }
        List<Prijava> vse = clani();
        vse.forEach(p -> p.setUradnoMesto(p.getMestoVSkupini()));
        prijavaRepozitorij.saveAllAndFlush(vse);

        Tekma prva = tekmeDogodka(dogodek.getId()).get(0);
        tekmaStoritev.popraviRezultat(prva.getId(), new VnosRezultata(null, 1, 3, null, null));

        for (Prijava p : clani()) {
            assertEquals(Objects.equals(p.getIdSkupina(), prva.getIdSkupina()), p.getUradnoMesto() == null);
        }
    }

    // ---------- pomozno ----------

    private void pripravi() {
        dogodek = pripraviSkupinskiDogodek(4, 1, 4);
        zrebStoritev.izvediZreb(dogodek.getId());
        List<Prijava> clani = clani();
        a = clani.get(0);
        b = clani.get(1);
        c = clani.get(2);
        d = clani.get(3);
    }

    private List<Prijava> clani() {
        return prijavaRepozitorij.najdiZaDogodek(dogodek.getId()).stream()
                .filter(p -> p.getIdSkupina() != null)
                .sorted(Comparator.comparing(Prijava::getStNosilca))
                .toList();
    }

    private void uradno(Prijava... poVrsti) {
        List<Prijava> clani = clani();
        for (int i = 0; i < poVrsti.length; i++) {
            Long id = poVrsti[i].getId();
            clani.stream().filter(p -> p.getId().equals(id)).findFirst().orElseThrow().setUradnoMesto(i + 1);
        }
        prijavaRepozitorij.saveAllAndFlush(clani);
    }

    private RazvrstitevStoritev.Razvrstitev razvrsti() {
        return razvrstitevStoritev.razvrsti(clani(), tekmeDogodka(dogodek.getId()));
    }

    private List<Long> red() {
        return razvrsti().vrstice().stream().map(VrsticaLestviceDto::idPrijave).toList();
    }

    private static List<Long> idji(Prijava... prijave) {
        return Arrays.stream(prijave).map(Prijava::getId).toList();
    }

    private Tekma med(Prijava x, Prijava y) {
        return tekmeDogodka(dogodek.getId()).stream()
                .filter(t -> idji(x, y).contains(t.getPrijava1().getId()) && idji(x, y).contains(t.getPrijava2().getId()))
                .findFirst().orElseThrow();
    }

    private void odigraj(Prijava zmagovalec, Prijava porazenec, int nizi, int proti) {
        Tekma t = med(zmagovalec, porazenec);
        tekmaStoritev.vnesiRezultat(t.getId(), izid(t, zmagovalec, nizi, proti, null));
    }

    private void popravi(Prijava zmagovalec, Prijava porazenec, int nizi, int proti, List<NizVnos> tocke) {
        Tekma t = med(zmagovalec, porazenec);
        tekmaStoritev.popraviRezultat(t.getId(), izid(t, zmagovalec, nizi, proti, tocke));
    }

    private void brezBoja(Prijava zmagovalec, Prijava porazenec) {
        Tekma t = med(zmagovalec, porazenec);
        boolean prvi = t.getPrijava1().getId().equals(zmagovalec.getId());
        tekmaStoritev.vnesiRezultat(t.getId(),
                new VnosRezultata(IzidTekme.BREZ_BOJA, null, null, prvi ? 1 : 2, null));
    }

    private static VnosRezultata izid(Tekma t, Prijava zmagovalec, int nizi, int proti, List<NizVnos> tocke) {
        boolean prvi = t.getPrijava1().getId().equals(zmagovalec.getId());
        List<NizVnos> zaTekmo = tocke == null || prvi ? tocke
                : tocke.stream().map(n -> new NizVnos(n.tocke2(), n.tocke1())).toList();
        return new VnosRezultata(null, prvi ? nizi : proti, prvi ? proti : nizi, null, zaTekmo);
    }
}
