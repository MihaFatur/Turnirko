/* "Zadnji izidi" domace strani: po dnevu igranja (ne vnosa), ena liga = eno kolo,
   turnir z zmagovalci kategorij, brez prihodnosti in brez stare zgodovine. Isti
   zmagovalec stoji ob kategoriji na strani turnirja (PovzetkiStoritev). */
package si.turnirko.storitve;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import si.turnirko.dto.EkipaVnos;
import si.turnirko.dto.KaderVnos;
import si.turnirko.dto.LigaVnos;
import si.turnirko.dto.VnosRezultata;
import si.turnirko.dto.ZadnjiIzidiDto;
import si.turnirko.modeli.Dogodek;
import si.turnirko.modeli.FormatSrecanja;
import si.turnirko.modeli.Klub;
import si.turnirko.modeli.Prijava;
import si.turnirko.modeli.RavenTekmovanja;
import si.turnirko.modeli.SpolKategorija;
import si.turnirko.modeli.Srecanje;
import si.turnirko.modeli.StatusSrecanja;
import si.turnirko.modeli.StatusTekme;
import si.turnirko.modeli.Tekma;
import si.turnirko.modeli.Turnir;
import si.turnirko.repozitoriji.SrecanjeRepozitorij;

class ZadnjiIzidiTest extends IntegracijskiTest {

    private static final LocalDate DANES = PotekLige.danes();

    @Autowired private LigaStoritev ligaStoritev;
    @Autowired private SrecanjeRepozitorij srecanjeRepozitorij;
    @Autowired private ZadnjiIzidiStoritev zadnjiIzidi;
    @Autowired private PovzetkiStoritev povzetki;

    /* Liga pokaze samo zadnje kolo, cetudi sta v obdobju odigrani obe. */
    @Test
    void ligaKazeSamoZadnjeOdigranoKolo() {
        Long idLige = liga("Liga A", DANES.minusDays(10));
        koncajKolo(idLige, 1, 6, 4);
        koncajKolo(idLige, 2, 7, 3);

        ZadnjiIzidiDto liga = zaTekmovanje(idLige, ZadnjiIzidiDto.Vrsta.LIGA).orElseThrow();

        assertEquals(2, liga.kolo());
        assertEquals(DANES.minusDays(3), liga.datumDo());
        assertEquals(2, liga.srecanja().size());
        assertEquals(7, liga.srecanja().get(0).dobljeneDomaci());
        assertEquals(3, liga.srecanja().get(0).dobljeneGost());
        assertTrue(liga.zmagovalci().isEmpty());
    }

    /* Neodigrano srecanje ni izid; srecanje, ki caka na svoj dan, tudi ne. */
    @Test
    void neodigranoInPrihodnjeSrecanjeNistaIzid() {
        Long idLige = liga("Liga A", DANES.plusDays(1));
        srecanjeRepozitorij.najdiZaLigo(idLige).stream().filter(s -> s.getKolo() == 1)
                .forEach(s -> s.setStatus(StatusSrecanja.KONCANO));

        assertTrue(zaTekmovanje(idLige, ZadnjiIzidiDto.Vrsta.LIGA).isEmpty());
    }

    /* Ekipi sta kolo odigrali pred terminom: velja dan, ko je bil izid vpisan. */
    @Test
    void srecanjeOdigranoPredTerminomVeljaNaDanVpisa() {
        Long idLige = liga("Liga A", DANES.plusDays(14));
        Srecanje s = srecanjeRepozitorij.najdiZaLigo(idLige).get(0);
        s.setStatus(StatusSrecanja.KONCANO);
        s.setOdigranOb(DANES.minusDays(1).atTime(20, 15));

        ZadnjiIzidiDto liga = zaTekmovanje(idLige, ZadnjiIzidiDto.Vrsta.LIGA).orElseThrow();
        assertEquals(DANES.minusDays(1), liga.datumDo());
        assertEquals(1, liga.srecanja().size());
    }

    /* Uvozena zgodovina ima najvisje id-je, a ni "zadnji izid". */
    @Test
    void staraZgodovinaIzpade() {
        Dogodek star = odigranTurnir("Uvozen turnir", DANES.minusDays(200));
        Dogodek nov = odigranTurnir("Nedeljski turnir", DANES.minusDays(2));

        assertTrue(zaTekmovanje(star.getTurnir().getId(), ZadnjiIzidiDto.Vrsta.TURNIR).isEmpty());
        assertTrue(zaTekmovanje(nov.getTurnir().getId(), ZadnjiIzidiDto.Vrsta.TURNIR).isPresent());
    }

    @Test
    void najnovejseJePrvoInSeznamJeKratek() {
        for (int i = 0; i < ZadnjiIzidiStoritev.TEKMOVANJ + 1; i++) {
            odigranTurnir("Turnir " + i, DANES.minusDays(20 - i));
        }

        List<ZadnjiIzidiDto> izidi = zadnjiIzidi.zadnji();

        assertEquals(ZadnjiIzidiStoritev.TEKMOVANJ, izidi.size());
        List<LocalDate> dnevi = izidi.stream().map(ZadnjiIzidiDto::datumDo).toList();
        assertEquals(dnevi.stream().sorted(java.util.Comparator.reverseOrder()).toList(), dnevi);
    }

    /* Nedeljske lige ne izrinejo sobotnega turnirja; star turnir pa mesta ne dobi. */
    @Test
    void turnirDobiMestoMedLigami() {
        Dogodek star = odigranTurnir("Star turnir", DANES.minusDays(ZadnjiIzidiStoritev.DNI_OBEH_VRST + 1));
        for (int i = 0; i < ZadnjiIzidiStoritev.TEKMOVANJ; i++) {
            koncajKolo(liga("Liga " + i, DANES.minusDays(1)), 1, 6, 4);
        }
        assertTrue(zaTekmovanje(star.getTurnir().getId(), ZadnjiIzidiDto.Vrsta.TURNIR).isEmpty());

        Dogodek sobotni = odigranTurnir("Sobotni turnir", DANES.minusDays(2));
        List<ZadnjiIzidiDto> izidi = zadnjiIzidi.zadnji();
        assertEquals(ZadnjiIzidiStoritev.TEKMOVANJ, izidi.size());
        assertEquals(sobotni.getTurnir().getId(), izidi.get(izidi.size() - 1).idTekmovanja());
    }

    /* Ista kategorija: domaca stran in stran turnirja imenujeta istega zmagovalca,
       kategorija, ki se se igra, ga nima. */
    @Test
    void zmagovalecKategorijeJeIstiNaDomaciInNaStraniTurnirja() {
        Dogodek koncan = odigranTurnir("Turnir", DANES.minusDays(1));
        Dogodek vTeku = new Dogodek();
        vTeku.setTurnir(koncan.getTurnir());
        vTeku.setIme("Clanice");
        vTeku.setSpolKategorija(SpolKategorija.ZENSKE);
        vTeku.setPrivzetoSteviloNizov(5);
        vTeku.setSistemTekmovanja(koncan.getSistemTekmovanja());
        dogodekRepozitorij.save(vTeku);

        Prijava prvi = prijavePoVrsti(koncan.getId()).stream()
                .filter(p -> Integer.valueOf(1).equals(p.getKoncnoMesto())).findFirst().orElseThrow();
        String ime = prvi.getIgralec().getIme() + " " + prvi.getIgralec().getPriimek();

        var poDogodkih = povzetki.zmagovalciDogodkov(koncan.getTurnir().getId());
        assertEquals(ime, poDogodkih.get(koncan.getId()));
        assertNull(poDogodkih.get(vTeku.getId()));

        ZadnjiIzidiDto turnir = zaTekmovanje(koncan.getTurnir().getId(), ZadnjiIzidiDto.Vrsta.TURNIR)
                .orElseThrow();
        assertEquals(List.of(new ZadnjiIzidiDto.Zmagovalec(koncan.getId(), "Clani posamicno", ime)),
                turnir.zmagovalci());
    }

    /* Zmagovalec dvojic je par. */
    @Test
    void zmagovalecDvojicSoObaImena() {
        Dogodek dvojice = pripraviDogodekDvojic(4);
        poveziVsePare(dvojice.getId());
        zrebStoritev.izvediZreb(dvojice.getId());
        odigraj(dvojice.getId());

        String zmagovalec = povzetki.zmagovalciDogodkov(dvojice.getTurnir().getId()).get(dvojice.getId());
        assertTrue(zmagovalec.matches("Igralec\\d Testni\\d / Igralec\\d Testni\\d"), zmagovalec);
    }

    // ---------- priprava ----------

    private Optional<ZadnjiIzidiDto> zaTekmovanje(Long id, ZadnjiIzidiDto.Vrsta vrsta) {
        return zadnjiIzidi.zadnji().stream()
                .filter(i -> i.vrsta() == vrsta && i.idTekmovanja().equals(id)).findFirst();
    }

    private Dogodek odigranTurnir(String ime, LocalDate dan) {
        Dogodek dogodek = pripraviDogodek(4);
        Turnir turnir = dogodek.getTurnir();
        turnir.setIme(ime);
        turnir.setDatumZacetka(dan);
        zrebStoritev.izvediZreb(dogodek.getId());
        odigraj(dogodek.getId());
        return dogodek;
    }

    private void odigraj(Long idDogodka) {
        for (;;) {
            Optional<Tekma> tekma = tekmeDogodka(idDogodka).stream()
                    .filter(t -> t.getStatus() == StatusTekme.PRIPRAVLJENA).findFirst();
            if (tekma.isEmpty()) {
                return;
            }
            tekmaStoritev.vnesiRezultat(tekma.get().getId(), new VnosRezultata(null, 3, 0, null, null));
        }
    }

    private void koncajKolo(Long idLige, int kolo, int domaci, int gost) {
        srecanjeRepozitorij.najdiZaLigo(idLige).stream().filter(s -> s.getKolo() == kolo).forEach(s -> {
            s.setStatus(StatusSrecanja.KONCANO);
            s.setDobljeneDomaci(domaci);
            s.setDobljeneGost(gost);
        });
    }

    /* Stiri ekipe: tri kola po dve srecanji, na sedem dni. */
    private Long liga(String ime, LocalDate prvoKolo) {
        Long idLige = ligaStoritev.ustvari(new LigaVnos(ime, "2026/27", SpolKategorija.MOSKI,
                FormatSrecanja.SNTL, 5, null, false, 2, 1, 0, true, false, RavenTekmovanja.URADNO, false, null,
                prvoKolo.atTime(18, 0), 7)).id();
        for (int i = 1; i <= 4; i++) {
            Klub klub = klubRepozitorij.save(new Klub("Klub K" + i, null));
            var ekipa = ligaStoritev.dodajEkipo(idLige, new EkipaVnos(klub.getId(), null, null));
            for (int j = 1; j <= 3; j++) {
                ligaStoritev.dodajVKader(ekipa.id(),
                        new KaderVnos(noviIgralec("Ime" + i + j, "Priimek" + i + j).getId(), j));
            }
        }
        ligaStoritev.generirajRazpored(idLige);
        return idLige;
    }
}
