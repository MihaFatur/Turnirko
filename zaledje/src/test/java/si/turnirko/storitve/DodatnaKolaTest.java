/* Dodana kola lige (V86): organizator na konec razporeda doda kolo, ki ga v
   zrebu ni bilo, in vanj prestavi srecanja.

   Testi varujejo, zaradi cesar ima kolo svoj zapis: prazno kolo prezivi
   shranjevanje; isti vnos sme kolo dodati in napolniti; stevilke nadaljujejo
   zreb brez vrzeli; kola s srecanjem ni mogoce odstraniti; vnos brez seznama
   dodanih kol (stara razlicica vmesnika) nicesar ne zbrise. */
package si.turnirko.storitve;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;

import si.turnirko.dto.DodatnoKoloDto;
import si.turnirko.dto.EkipaVnos;
import si.turnirko.dto.LigaVnos;
import si.turnirko.dto.SrecanjeDto;
import si.turnirko.dto.TerminiVnos;
import si.turnirko.dto.TerminiVnos.DodatnoKolo;
import si.turnirko.dto.TerminiVnos.TerminKola;
import si.turnirko.dto.TerminiVnos.TerminSrecanja;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.modeli.FormatSrecanja;
import si.turnirko.modeli.RavenTekmovanja;
import si.turnirko.modeli.SpolKategorija;

class DodatnaKolaTest extends IntegracijskiTest {

    private static final LocalDateTime PRVI_VECER = LocalDateTime.of(2026, 10, 6, 18, 30);
    private static final LocalDateTime SEDMO = LocalDateTime.of(2026, 11, 24, 18, 30);

    @Autowired private LigaStoritev ligaStoritev;
    @Autowired private SrecanjeStoritev srecanjeStoritev;
    @PersistenceContext private EntityManager seja;

    private Long liga;

    /* Stiri ekipe, dvokrozno: zreb ima 6 kol, prvo dodano je zato 7. */
    @BeforeEach
    void ligaSSestimiKoli() {
        LigaVnos v = new LigaVnos("Dodana kola", "2026/27", SpolKategorija.MESANO,
                FormatSrecanja.SAVINJA, 5, null, true, 2, 1, 0, true, false,
                RavenTekmovanja.REKREATIVNO, false, null, PRVI_VECER, 7, null, null, null);
        liga = ligaStoritev.ustvari(v).id();
        for (String ime : List.of("Ek A", "Ek B", "Ek C", "Ek D")) {
            ligaStoritev.dodajEkipo(liga, new EkipaVnos(null, null, ime));
        }
        ligaStoritev.generirajRazpored(liga);
    }

    /* Prazno kolo nima srecanja, ki bi si ga zapomnilo - obstaja samo kot zapis.
       Ura mora preziveti zapis (flush in clear, glej PrestavitevSrecanjaTest). */
    @Test
    void praznoDodanoKoloPreziviShranjevanje() {
        shraniKola(new DodatnoKolo(7, SEDMO), new DodatnoKolo(8, SEDMO.plusDays(7)));

        assertEquals(List.of(new DodatnoKoloDto(7, SEDMO), new DodatnoKoloDto(8, SEDMO.plusDays(7))),
                ligaStoritev.dodatnaKola(liga));
        assertEquals(6, ligaStoritev.najdi(liga).steviloKol(), "prazno kolo gledalcu ni del razporeda");
    }

    @Test
    void istiVnosKoloDodaInVanjPrestaviSrecanje() {
        SrecanjeDto iz3 = srecanjaKola(3).get(0);
        LocalDateTime zacetek = SEDMO.with(LocalTime.of(20, 0));

        shrani(new TerminiVnos(List.of(),
                List.of(new TerminSrecanja(iz3.id(), zacetek, 7, false, "Dvorana zasedena")),
                List.of(new DodatnoKolo(7, SEDMO))));

        SrecanjeDto prestavljeno = srecanje(iz3.id());
        assertEquals(7, prestavljeno.kolo());
        assertEquals(3, prestavljeno.izvirnoKolo());
        assertEquals(zacetek, prestavljeno.predvidenZacetek(), "izrecni zacetek obvelja za terminom kola");
        assertEquals(7, ligaStoritev.najdi(liga).steviloKol(), "kolo s srecanjem je del razporeda");
    }

    /* Najvisje kolo iz zreba bere iz izvirnega kola: srecanje, prestavljeno v
       dodano kolo, meje med zrebom in dodanimi koli ne sme premakniti. */
    @Test
    void dodanoKoloSSrecanjemSeDaPopravitiInPodaljsati() {
        SrecanjeDto iz3 = srecanjaKola(3).get(0);
        shrani(new TerminiVnos(List.of(), List.of(new TerminSrecanja(iz3.id(), SEDMO, 7, false, null)),
                List.of(new DodatnoKolo(7, SEDMO))));

        LocalDateTime noviDan = SEDMO.plusDays(1);
        shraniKola(new DodatnoKolo(7, noviDan), new DodatnoKolo(8, SEDMO.plusDays(7)));

        assertEquals(2, ligaStoritev.dodatnaKola(liga).size());
        assertEquals(noviDan, srecanje(iz3.id()).predvidenZacetek(),
                "nenasteto srecanje dobi termin dodanega kola kot vsako drugo");
    }

    @Test
    void vrzelInKoloIzZrebaStaZavrnjena() {
        assertThrows(NeveljavenVnosIzjema.class, () -> shraniKola(new DodatnoKolo(8, SEDMO)));
        assertThrows(NeveljavenVnosIzjema.class,
                () -> shraniKola(new DodatnoKolo(7, SEDMO), new DodatnoKolo(9, SEDMO)));
        assertThrows(NeveljavenVnosIzjema.class, () -> shraniKola(new DodatnoKolo(6, SEDMO)));
        assertThrows(NeveljavenVnosIzjema.class, () -> shraniKola(new DodatnoKolo(0, SEDMO)));
    }

    @Test
    void kolaNiMogocePovedatiDvakrat() {
        assertThrows(NeveljavenVnosIzjema.class,
                () -> shraniKola(new DodatnoKolo(7, SEDMO), new DodatnoKolo(7, SEDMO)));
        assertThrows(NeveljavenVnosIzjema.class, () -> shrani(new TerminiVnos(
                List.of(new TerminKola(7, SEDMO)), null, List.of(new DodatnoKolo(7, SEDMO)))));
    }

    @Test
    void praznoKoloSeOdstraniZasedenoPaNe() {
        SrecanjeDto iz3 = srecanjaKola(3).get(0);
        LocalDateTime izvirniZacetek = iz3.predvidenZacetek();
        shrani(new TerminiVnos(List.of(), List.of(new TerminSrecanja(iz3.id(), SEDMO, 7, false, null)),
                List.of(new DodatnoKolo(7, SEDMO), new DodatnoKolo(8, SEDMO.plusDays(7)))));

        shraniKola(new DodatnoKolo(7, SEDMO));
        assertEquals(1, ligaStoritev.dodatnaKola(liga).size(), "prazno zadnje kolo gre");

        // isti vnos srecanje vrne v kolo iz zreba in kolo odstrani
        shrani(new TerminiVnos(List.of(), List.of(new TerminSrecanja(iz3.id(), izvirniZacetek, 3, false, null)),
                List.of()));
        assertTrue(ligaStoritev.dodatnaKola(liga).isEmpty());
        assertNull(srecanje(iz3.id()).izvirnoKolo());

        shrani(new TerminiVnos(List.of(), List.of(new TerminSrecanja(iz3.id(), SEDMO, 7, false, null)),
                List.of(new DodatnoKolo(7, SEDMO))));
        NeveljavenVnosIzjema napaka = assertThrows(NeveljavenVnosIzjema.class, this::shraniKola);
        assertTrue(napaka.getMessage().contains("7. kola ni mogoce odstraniti"), napaka.getMessage());
    }

    /* Odprta stran s staro razlicico vmesnika dodanih kol ne pozna in jih v
       vnosu ne nasteje; njena shranitev jih ne sme zbrisati, srecanje pa se
       vanje se vedno lahko prestavi. */
    @Test
    void vnosBrezDodanihKolJihPustiPriMiru() {
        shraniKola(new DodatnoKolo(7, SEDMO));
        SrecanjeDto iz3 = srecanjaKola(3).get(0);
        LocalDateTime zacetek = SEDMO.with(LocalTime.of(21, 0));

        shrani(new TerminiVnos(List.of(new TerminKola(5, PRVI_VECER.plusDays(30))),
                List.of(new TerminSrecanja(iz3.id(), zacetek, 7, false, null))));
        shrani(new TerminiVnos(List.of(new TerminKola(5, PRVI_VECER.plusDays(29)))));

        assertEquals(List.of(new DodatnoKoloDto(7, SEDMO)), ligaStoritev.dodatnaKola(liga));
        assertEquals(zacetek, srecanje(iz3.id()).predvidenZacetek(),
                "vnos brez dodanih kol ure srecanja v njih ne prepise");
    }

    @Test
    void razveljavitevRazporedaZbriseDodanaKola() {
        shraniKola(new DodatnoKolo(7, SEDMO));

        ligaStoritev.razveljaviRazpored(liga);
        seja.flush();
        seja.clear();

        assertTrue(ligaStoritev.dodatnaKola(liga).isEmpty());
    }

    // ---------- pomozne metode ----------

    private void shraniKola(DodatnoKolo... kola) {
        shrani(new TerminiVnos(List.of(), null, List.of(kola)));
    }

    private void shrani(TerminiVnos vnos) {
        ligaStoritev.nastaviTermine(liga, vnos);
        seja.flush();
        seja.clear();
    }

    private List<SrecanjeDto> srecanjaKola(int kolo) {
        return srecanjeStoritev.zaLigo(liga).stream().filter(s -> s.kolo() == kolo).toList();
    }

    private SrecanjeDto srecanje(Long id) {
        return srecanjeStoritev.zaLigo(liga).stream().filter(s -> s.id().equals(id)).findFirst().orElseThrow();
    }
}
